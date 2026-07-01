import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewChecked } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { NavigationEnd, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  logOutOutline,
  chatbubbleOutline,
  sendOutline,
  atOutline,
  personOutline,
  closeCircleOutline,
  cameraOutline,
  videocamOutline,
  folderOpenOutline,
  calendarOutline,
  qrCodeOutline,
  attachOutline,
  trashOutline,
} from 'ionicons/icons';
import {
  ChatService,
  ChatMessage,
  ChatParticipant,
  SharedEventAttachment,
} from '../../services/chat.service';
import { AdminAuthService } from '../../services/admin-auth.service';
import { OfficersService } from '../../services/officers.service';
import { EventItem, EventsService } from '../../services/events.service';
import { OrganizationsService } from '../../services/organizations.service';
import { filter } from 'rxjs';

export interface MessageSegment {
  type: 'text' | 'mention';
  value: string;
  id?: number;
}

@Component({
  selector: 'app-message',
  templateUrl: './message.page.html',
  styleUrls: ['./message.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class MessagePage implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('messageInput') messageInputRef?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('messagesContainer') messagesContainerRef?: ElementRef<HTMLDivElement>;
  @ViewChild('capturePhotoInput') capturePhotoInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('captureVideoInput') captureVideoInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('filePickerInput') filePickerInputRef?: ElementRef<HTMLInputElement>;

  showLogoutConfirm = false;
  newMessageText = '';
  newMessageImageUrl = '';
  newMessageVideoUrl = '';
  pendingSharedEvent: SharedEventAttachment | null = null;
  pendingQrCodeDataUrl = '';
  pendingQrEventTitle = '';
  pendingQrEventId: number | null = null;

  showMentionPicker = false;
  showAttachmentMenu = false;
  showEventPicker = false;
  showQrPicker = false;
  mentionFilter = '';
  eventPickerFilter = '';
  qrPickerFilter = '';

  messageToRemove: ChatMessage | null = null;

  private shouldScrollToBottom = false;
  private routerSub?: { unsubscribe(): void };

  readonly ADMIN_ID = 0;

  constructor(
    private router: Router,
    public chatService: ChatService,
    private adminAuth: AdminAuthService,
    private officersService: OfficersService,
    private eventsService: EventsService,
    private orgService: OrganizationsService
  ) {
    addIcons({
      'log-out-outline': logOutOutline,
      'chatbubble-outline': chatbubbleOutline,
      'send-outline': sendOutline,
      'at-outline': atOutline,
      'person-outline': personOutline,
      'close-circle-outline': closeCircleOutline,
      'camera-outline': cameraOutline,
      'videocam-outline': videocamOutline,
      'folder-open-outline': folderOpenOutline,
      'calendar-outline': calendarOutline,
      'qr-code-outline': qrCodeOutline,
      'attach-outline': attachOutline,
      'trash-outline': trashOutline,
    });
  }

  ngOnInit(): void {
    this.refreshOfficers();
    this.shouldScrollToBottom = true;
    this.routerSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        if (this.router.url.startsWith('/message')) {
          this.refreshOfficers();
        }
      });
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
  }

  get messages(): ChatMessage[] {
    return this.chatService.messages;
  }

  get officers(): ChatParticipant[] {
    return this.chatService.officers;
  }

  get admin(): ChatParticipant {
    return this.chatService.adminParticipant;
  }

  get shareableEvents(): EventItem[] {
    return [...this.eventsService.events].sort((a, b) => {
      const order = { current: 0, upcoming: 1, previous: 2 };
      const diff = order[a.status] - order[b.status];
      if (diff !== 0) return diff;
      return b.createdAt - a.createdAt;
    });
  }

  get filteredEventsForShare(): EventItem[] {
    const q = this.eventPickerFilter.trim().toLowerCase();
    if (!q) return this.shareableEvents;
    return this.shareableEvents.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.where.toLowerCase().includes(q) ||
        e.whenDate.includes(q)
    );
  }

  get filteredEventsForQr(): EventItem[] {
    const q = this.qrPickerFilter.trim().toLowerCase();
    const active = this.shareableEvents.filter((e) => e.status !== 'previous' || e.expireQrWhenEventDone === false);
    if (!q) return active;
    return active.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.where.toLowerCase().includes(q) ||
        e.whenDate.includes(q)
    );
  }

  get filteredOfficersForMention(): ChatParticipant[] {
    const q = this.mentionFilter.trim().toLowerCase();
    const list = this.officers;
    if (!q) return list.slice(0, 12);
    return list
      .filter((o) => {
        const name = o.name.toLowerCase();
        const key = (o.mentionKey || o.name).toLowerCase();
        const position = (o.position || '').toLowerCase();
        return name.includes(q) || key.includes(q) || position.includes(q);
      })
      .slice(0, 12);
  }

  get canSend(): boolean {
    return !!(
      this.newMessageText?.trim() ||
      this.newMessageImageUrl ||
      this.newMessageVideoUrl ||
      this.pendingSharedEvent ||
      this.pendingQrCodeDataUrl
    );
  }

  isOwnMessage(msg: ChatMessage): boolean {
    return msg.senderId === this.ADMIN_ID;
  }

  getRemoveActionLabel(msg: ChatMessage): string {
    return this.isOwnMessage(msg) ? 'Unsend' : 'Remove';
  }

  openRemoveMessageConfirm(msg: ChatMessage): void {
    this.messageToRemove = msg;
  }

  closeRemoveMessageConfirm(): void {
    this.messageToRemove = null;
  }

  confirmRemoveMessage(): void {
    if (!this.messageToRemove) return;
    const removed = this.chatService.removeMessage(this.messageToRemove.id);
    if (removed) {
      this.shouldScrollToBottom = false;
    }
    this.closeRemoveMessageConfirm();
  }

  getMentionedLabel(id: number): string {
    const p = this.chatService.getParticipantById(id);
    return p?.mentionKey || p?.name || 'Officer';
  }

  getMessageSegments(msg: ChatMessage): MessageSegment[] {
    const segments: MessageSegment[] = [];
    const text = msg.text || '';
    const keys = this.officers.map((o) => o.mentionKey || o.name).sort((a, b) => b.length - a.length);
    let remaining = text;
    while (remaining.length > 0) {
      let found = false;
      for (const key of keys) {
        const atKey = '@' + key;
        const idx = remaining.indexOf(atKey);
        if (idx !== -1) {
          if (idx > 0) segments.push({ type: 'text', value: remaining.slice(0, idx) });
          const officer = this.officers.find((o) => (o.mentionKey || o.name) === key);
          segments.push({ type: 'mention', value: atKey, id: officer?.id });
          remaining = remaining.slice(idx + atKey.length);
          found = true;
          break;
        }
      }
      if (!found) {
        segments.push({ type: 'text', value: remaining });
        break;
      }
    }
    return segments.length ? segments : [{ type: 'text', value: text }];
  }

  formatTime(timestamp: number): string {
    const d = new Date(timestamp);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    if (isToday) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return (
      d.toLocaleDateString([], { month: 'short', day: 'numeric' }) +
      ' ' +
      d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    );
  }

  formatEventWhen(event: SharedEventAttachment): string {
    const date = event.whenDate
      ? new Date(event.whenDate + 'T12:00:00').toLocaleDateString([], {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })
      : '';
    const time = event.whenTime
      ? new Date(`1970-01-01T${event.whenTime}`).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        })
      : '';
    return [date, time].filter(Boolean).join(' · ');
  }

  getOrgNameForOfficer(officerId: number): string {
    const officer = this.officersService.getOfficerById(officerId);
    if (!officer) return '';
    return this.orgService.getById(officer.organizationId)?.name ?? '';
  }

  onMessageInput(): void {
    const value = this.newMessageText || '';
    const lastAt = value.lastIndexOf('@');
    if (lastAt === -1) {
      if (this.showMentionPicker && !this.mentionFilter) this.closeMentionPicker();
      return;
    }
    const afterAt = value.slice(lastAt + 1);
    if (afterAt.includes(' ') || afterAt.includes('\n')) {
      this.closeMentionPicker();
      return;
    }
    this.mentionFilter = afterAt;
    this.showMentionPicker = true;
    this.showEventPicker = false;
    this.showQrPicker = false;
  }

  openMentionPicker(): void {
    this.mentionFilter = '';
    this.showMentionPicker = true;
    this.showEventPicker = false;
    this.showQrPicker = false;
    this.closeAttachmentMenu();
  }

  closeMentionPicker(): void {
    this.showMentionPicker = false;
    this.mentionFilter = '';
  }

  insertMention(officer: ChatParticipant): void {
    const key = officer.mentionKey || officer.name;
    const value = this.newMessageText || '';
    const lastAt = value.lastIndexOf('@');
    const prefix = lastAt >= 0 ? value.slice(0, lastAt) : value;
    this.newMessageText = `${prefix}@${key} `;
    this.closeMentionPicker();
    this.messageInputRef?.nativeElement?.focus();
  }

  openEventPicker(): void {
    this.eventPickerFilter = '';
    this.showEventPicker = true;
    this.showQrPicker = false;
    this.showMentionPicker = false;
    this.closeAttachmentMenu();
  }

  closeEventPicker(): void {
    this.showEventPicker = false;
  }

  openQrPicker(): void {
    this.qrPickerFilter = '';
    this.showQrPicker = true;
    this.showEventPicker = false;
    this.showMentionPicker = false;
    this.closeAttachmentMenu();
  }

  closeQrPicker(): void {
    this.showQrPicker = false;
  }

  attachEvent(event: EventItem): void {
    this.pendingSharedEvent = {
      eventId: event.id,
      title: event.title,
      whenDate: event.whenDate,
      whenTime: event.whenTime,
      where: event.where,
      status: event.status,
    };
    this.pendingQrCodeDataUrl = '';
    this.pendingQrEventTitle = '';
    this.pendingQrEventId = null;
    this.closeEventPicker();
    if (!this.newMessageText.trim()) {
      this.newMessageText = 'Please review the event details below.';
    }
  }

  attachEventQr(event: EventItem): void {
    this.pendingSharedEvent = null;
    this.pendingQrEventId = event.id;
    this.pendingQrEventTitle = event.title;
    this.pendingQrCodeDataUrl = '';
    this.closeQrPicker();
    this.generateQrCode(event.id);
    if (!this.newMessageText.trim()) {
      this.newMessageText = `Scan this QR code to time in/out for "${event.title}".`;
    }
  }

  removePendingEvent(): void {
    this.pendingSharedEvent = null;
  }

  removePendingQr(): void {
    this.pendingQrCodeDataUrl = '';
    this.pendingQrEventTitle = '';
    this.pendingQrEventId = null;
  }

  sendMessage(): void {
    const text = this.newMessageText?.trim() || '';
    const imageUrl = this.newMessageImageUrl || undefined;
    const videoUrl = this.newMessageVideoUrl || undefined;
    const sharedEvent = this.pendingSharedEvent || undefined;
    const qrCodeDataUrl = this.pendingQrCodeDataUrl || undefined;
    if (!text && !imageUrl && !videoUrl && !sharedEvent && !qrCodeDataUrl) return;

    const mentionedIds = this.extractMentionedIds(text);
    let messageText = text;
    if (!messageText) {
      if (sharedEvent) messageText = `Shared event: ${sharedEvent.title}`;
      else if (qrCodeDataUrl) messageText = `Shared QR: ${this.pendingQrEventTitle || 'Event'}`;
      else if (imageUrl) messageText = '(image)';
      else if (videoUrl) messageText = '(video)';
    }

    this.chatService.addMessage({
      senderId: this.admin.id,
      senderName: this.admin.name,
      senderRole: 'admin',
      text: messageText,
      imageUrl,
      videoUrl,
      sharedEvent,
      qrCodeDataUrl,
      qrEventId: this.pendingQrEventId ?? undefined,
      qrEventTitle: this.pendingQrEventTitle || undefined,
      mentionedIds,
    });

    this.newMessageText = '';
    this.newMessageImageUrl = '';
    this.newMessageVideoUrl = '';
    this.pendingSharedEvent = null;
    this.pendingQrCodeDataUrl = '';
    this.pendingQrEventTitle = '';
    this.pendingQrEventId = null;
    this.shouldScrollToBottom = true;
  }

  private extractMentionedIds(text: string): number[] {
    const ids: number[] = [];
    for (const o of this.officers) {
      const key = o.mentionKey || o.name;
      if (text.includes('@' + key)) ids.push(o.id);
    }
    return ids;
  }

  private refreshOfficers(): void {
    this.chatService.syncOfficersFromRoster(this.officersService.officers);
  }

  private scrollToBottom(): void {
    const el = this.messagesContainerRef?.nativeElement;
    if (el) el.scrollTop = el.scrollHeight;
  }

  private getQrPayload(eventId: number): string {
    return `TRACKIT-EVENT-${eventId}`;
  }

  private generateQrCode(eventId: number): void {
    import('qrcode')
      .then((mod) => {
        const QRCode = mod.default ?? mod;
        QRCode.toDataURL(this.getQrPayload(eventId), { width: 220, margin: 2 })
          .then((url: string) => {
            this.pendingQrCodeDataUrl = url;
          })
          .catch(() => {
            this.pendingQrCodeDataUrl = '';
          });
      })
      .catch(() => {
        this.pendingQrCodeDataUrl = '';
      });
  }

  openAttachmentMenu(): void {
    this.showAttachmentMenu = !this.showAttachmentMenu;
    this.showMentionPicker = false;
  }

  closeAttachmentMenu(): void {
    this.showAttachmentMenu = false;
  }

  takePhoto(): void {
    this.closeAttachmentMenu();
    this.capturePhotoInputRef?.nativeElement?.click();
  }

  takeVideo(): void {
    this.closeAttachmentMenu();
    this.captureVideoInputRef?.nativeElement?.click();
  }

  chooseFromFiles(): void {
    this.closeAttachmentMenu();
    this.filePickerInputRef?.nativeElement?.click();
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file?.type.startsWith('image/')) return;
    this.newMessageVideoUrl = '';
    const reader = new FileReader();
    reader.onload = () => {
      this.newMessageImageUrl = (reader.result as string) || '';
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  onVideoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file?.type.startsWith('video/')) return;
    this.newMessageImageUrl = '';
    const reader = new FileReader();
    reader.onload = () => {
      this.newMessageVideoUrl = (reader.result as string) || '';
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  onFilePicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;
    if (file.type.startsWith('image/')) this.onImageSelected(event);
    else if (file.type.startsWith('video/')) this.onVideoSelected(event);
  }

  removeMediaPreview(): void {
    this.newMessageImageUrl = '';
    this.newMessageVideoUrl = '';
  }

  openLogoutConfirm(): void {
    this.showLogoutConfirm = true;
  }

  closeLogoutConfirm(): void {
    this.showLogoutConfirm = false;
  }

  confirmLogout(): void {
    this.showLogoutConfirm = false;
    this.adminAuth.clearCurrentUser();
    this.router.navigate(['/']);
  }
}
