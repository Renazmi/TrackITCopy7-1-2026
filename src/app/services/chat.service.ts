import { Injectable } from '@angular/core';
import { AdminAuthService } from './admin-auth.service';
import { Officer } from './officers.service';

export interface ChatParticipant {
  id: number;
  name: string;
  role: 'admin' | 'officer';
  position?: string;
  yearLevel?: string;
  section?: string;
  mentionKey?: string;
}

export interface SharedEventAttachment {
  eventId: number;
  title: string;
  whenDate: string;
  whenTime: string;
  where: string;
  status: string;
}

export interface ChatMessage {
  id: number;
  senderId: number;
  senderName: string;
  senderRole: 'admin' | 'officer';
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  sharedEvent?: SharedEventAttachment;
  qrCodeDataUrl?: string;
  qrEventId?: number;
  qrEventTitle?: string;
  mentionedIds: number[];
  timestamp: number;
}

const ADMIN_ID = 0;
const STORAGE_KEY = 'trackit_chat_messages';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private nextId = 1;
  private _messages: ChatMessage[] = [];
  private _officers: ChatParticipant[] = [];

  constructor(private adminAuth: AdminAuthService) {
    this.loadMessages();
    if (this._messages.length === 0) {
      this._messages = [
        {
          id: 0,
          senderId: ADMIN_ID,
          senderName: 'Admin',
          senderRole: 'admin',
          text: 'Welcome to the officer channel. Mention officers with @, and share events or QR codes from the attach menu.',
          mentionedIds: [],
          timestamp: Date.now() - 60000,
        },
      ];
      this.nextId = 1;
      this.persistMessages();
    }
  }

  get messages(): ChatMessage[] {
    return this._messages;
  }

  get officers(): ChatParticipant[] {
    return this._officers;
  }

  get adminParticipant(): ChatParticipant {
    return { id: ADMIN_ID, name: this.adminAuth.getCurrentDisplayName() || 'Admin', role: 'admin' };
  }

  syncOfficersFromRoster(officers: Officer[]): void {
    this._officers = officers.map((o) => ({
      id: o.id,
      name: o.name,
      role: 'officer' as const,
      position: o.position,
      yearLevel: o.yearLevel,
      section: o.section,
      mentionKey: this.buildMentionKey(o),
    }));
  }

  addMessage(msg: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    const full: ChatMessage = {
      ...msg,
      id: this.nextId++,
      timestamp: Date.now(),
    };
    this._messages = [...this._messages, full];
    this.persistMessages();
    return full;
  }

  removeMessage(id: number): boolean {
    const before = this._messages.length;
    this._messages = this._messages.filter((m) => m.id !== id);
    if (this._messages.length === before) return false;
    this.persistMessages();
    return true;
  }

  getMessageById(id: number): ChatMessage | undefined {
    return this._messages.find((m) => m.id === id);
  }

  getParticipantById(id: number): ChatParticipant | undefined {
    if (id === ADMIN_ID) return this.adminParticipant;
    return this._officers.find((o) => o.id === id);
  }

  private buildMentionKey(officer: Officer): string {
    const section = `${officer.yearLevel || ''}${officer.section || ''}`.trim();
    return section ? `${officer.name} - ${section}` : officer.name;
  }

  private loadMessages(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { messages: ChatMessage[]; nextId: number };
      if (Array.isArray(parsed?.messages) && parsed.messages.length > 0) {
        this._messages = parsed.messages;
        this.nextId = typeof parsed.nextId === 'number' ? parsed.nextId : parsed.messages.length;
      }
    } catch {
      this._messages = [];
    }
  }

  private persistMessages(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ messages: this._messages, nextId: this.nextId }));
    } catch {
      // ignore quota errors
    }
  }
}
