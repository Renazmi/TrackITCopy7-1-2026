import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon, ViewWillEnter } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { 
  peopleOutline,
  personOutline,
  createOutline,
  trashOutline,
  closeOutline,
  checkmarkOutline,
  logOutOutline,
  gridOutline,
  calendarOutline,
  checkmarkCircleOutline,
  trophyOutline,
  documentTextOutline,
  settingsOutline,
  addOutline,
  checkmarkDoneOutline,
  chatbubbleOutline,
  imageOutline,
  removeOutline,
  eyeOutline,
  businessOutline,
  chevronDownOutline,
  timeOutline
} from 'ionicons/icons';
import { OrganizationsService, DEFAULT_ORG_POSITIONS, OrgItem } from '../../services/organizations.service';
import { AdminAuthService } from '../../services/admin-auth.service';
import { OfficersService, Officer, PreviousOfficerYearGroup } from '../../services/officers.service';
import { Subscription } from 'rxjs';

interface ActionConfirmConfig {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => void;
}

@Component({
  selector: 'app-officers',
  templateUrl: './officers.page.html',
  styleUrls: ['./officers.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent]
})
export class OfficersPage implements OnInit, OnDestroy, ViewWillEnter {
  @ViewChild('profilePhotoInput') profilePhotoInputRef?: ElementRef<HTMLInputElement>;

  selectedOfficer: Officer | null = null;
  showEditPositionModal = false;
  showDeleteConfirmModal = false;
  showAddOfficerModal = false;
  showAddOrgModal = false;
  showLogoutConfirm = false;
  showProfileModal = false;
  officerToViewProfile: Officer | null = null;
  profileEditMode = false;
  profileEditName = '';
  profileEditStudentId = '';
  profileEditPhone = '';
  profileEditYear = '';
  profileEditSection = '';
  profileEditEmail = '';
  profileEditPosition = '';
  profileEditBio = '';
  profileEditHobby = '';
  profileEditAchievementsText = '';
  profileEditPhotoUrl = '';

  editPositionValue = '';

  newOfficerName = '';
  newOfficerStudentId = '';
  newOfficerPhone = '';
  newOfficerEmail = '';
  newOfficerPosition = '';
  newOfficerCustomPositionName = '';
  newOfficerCustomPositionError = '';
  editPositionCustomPositionError = '';
  newOfficerYear = '';
  newOfficerSection = '';
  newOfficerOrganizationId = 1;

  newOrgName = '';
  newOrgLogoUrl = '';

  orgToRemove: OrgItem | null = null;
  showPreviousOfficersModal = false;
  previousOfficerYearGroups: PreviousOfficerYearGroup[] = [];
  previousOfficersLoading = false;
  expandedHistoryYear: string | null = null;
  removeOrgPassword = '';
  removeOrgError = '';

  openPositionPicker: 'add' | 'edit' | null = null;
  positionEditing: { orgId: number; originalName: string } | null = null;
  positionEditDraft = '';
  orgNameEditingId: number | null = null;
  orgNameEditDraft = '';
  orgNameEditError = '';

  readonly yearLevelOptions = ['1', '2', '3', '4'];
  readonly allowedEmailDomains = [
    'gmail.com',
    'yahoo.com',
    'outlook.com',
    'hotmail.com',
    'icloud.com',
    'ymail.com',
  ];

  private officersByOrgCache = new Map<number, Officer[]>();
  private officersChangedSub?: Subscription;
  private organizationsChangedSub?: Subscription;

  constructor(
    private router: Router,
    public orgService: OrganizationsService,
    public officersService: OfficersService,
    private adminAuth: AdminAuthService
  ) {
    addIcons({
      'people-outline': peopleOutline,
      'person-outline': personOutline,
      'checkmark-done-outline': checkmarkDoneOutline,
      'create-outline': createOutline,
      'trash-outline': trashOutline,
      'close-outline': closeOutline,
      'checkmark-outline': checkmarkOutline,
      'log-out-outline': logOutOutline,
      'grid-outline': gridOutline,
      'calendar-outline': calendarOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'trophy-outline': trophyOutline,
      'document-text-outline': documentTextOutline,
      'settings-outline': settingsOutline,
      'add-outline': addOutline,
      'chatbubble-outline': chatbubbleOutline,
      'image-outline': imageOutline,
      'remove-outline': removeOutline,
      'eye-outline': eyeOutline,
      'business-outline': businessOutline,
      'chevron-down-outline': chevronDownOutline,
      'time-outline': timeOutline
    });
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.openPositionPicker !== null) {
      this.openPositionPicker = null;
    }
  }

  ngOnInit(): void {
    this.refreshOfficersByOrgCache();
    this.officersChangedSub = this.officersService.officersChanged$.subscribe(() => {
      this.refreshOfficersByOrgCache();
    });
    this.organizationsChangedSub = this.orgService.organizationsChanged$.subscribe(() => {
      this.refreshOfficersByOrgCache();
    });
  }

  ionViewWillEnter(): void {
    this.officersService.refreshOfficersFromStorage();
    this.refreshOfficersByOrgCache();
  }

  ngOnDestroy(): void {
    this.officersChangedSub?.unsubscribe();
    this.organizationsChangedSub?.unsubscribe();
  }

  private refreshOfficersByOrgCache(): void {
    const next = new Map<number, Officer[]>();
    for (const officer of this.officersService.officers) {
      const orgId = officer.organizationId;
      const list = next.get(orgId) ?? [];
      list.push(officer);
      next.set(orgId, list);
    }
    for (const [orgId, list] of next.entries()) {
      next.set(orgId, this.orgService.sortByOrgHierarchy(orgId, list));
    }
    this.officersByOrgCache = next;
  }

  trackHistoryYear(_index: number, group: PreviousOfficerYearGroup): string {
    return group.academicYear;
  }

  trackHistoryOrg(_index: number, group: { orgId: number }): number {
    return group.orgId;
  }

  trackHistoryOfficer(_index: number, record: { id: string }): string {
    return record.id;
  }

  trackOfficer(_index: number, officer: Officer): number {
    return officer.id;
  }

  getOfficersByOrgId(orgId: number): Officer[] {
    return this.officersByOrgCache.get(orgId) ?? [];
  }

  getTotalAttendanceForOrg(orgId: number): number {
    return this.getOfficersByOrgId(orgId).reduce((sum, o) => sum + o.attendanceCount, 0);
  }

  getTotalDailyAttendanceForOrg(orgId: number): number {
    return this.getOfficersByOrgId(orgId).reduce((sum, o) => sum + o.dailyAttendanceCount, 0);
  }

  get totalOfficersCount(): number {
    return this.officersService.officers.length;
  }

  get totalOrganizationsCount(): number {
    return this.orgService.organizations.length;
  }

  get totalEventAttendance(): number {
    return this.officersService.officers.reduce((sum, o) => sum + o.attendanceCount, 0);
  }

  get totalDailyAttendance(): number {
    return this.officersService.officers.reduce((sum, o) => sum + o.dailyAttendanceCount, 0);
  }

  getOrgName(orgId: number | undefined): string {
    if (orgId == null) return '';
    const org = this.orgService.organizations.find((o) => o.id === orgId);
    return org?.name ?? '';
  }

  getOrgLogoUrl(orgId: number): string | undefined {
    return this.orgService.getById(orgId)?.logoUrl;
  }

  openProfileModal(officer: Officer) {
    this.officerToViewProfile = officer;
    this.profileEditMode = false;
    this.showProfileModal = true;
  }

  closeProfileModal() {
    this.showProfileModal = false;
    this.officerToViewProfile = null;
    this.profileEditMode = false;
    this.profileEditName = '';
    this.profileEditStudentId = '';
    this.profileEditPhone = '';
    this.profileEditYear = '';
    this.profileEditSection = '';
    this.profileEditEmail = '';
    this.profileEditPosition = '';
    this.profileEditBio = '';
    this.profileEditHobby = '';
    this.profileEditAchievementsText = '';
    this.profileEditPhotoUrl = '';
  }

  startProfileEdit() {
    if (!this.officerToViewProfile) return;
    this.profileEditName = this.officerToViewProfile.name;
    this.profileEditStudentId = this.officerToViewProfile.studentId ?? '';
    this.profileEditPhone = this.officerToViewProfile.phone ?? '';
    this.profileEditYear = this.officerToViewProfile.yearLevel ?? '';
    this.profileEditSection = this.officerToViewProfile.section ?? '';
    this.profileEditEmail = this.officerToViewProfile.email;
    this.profileEditPosition = this.officerToViewProfile.position;
    this.profileEditBio = this.officerToViewProfile.bio ?? '';
    this.profileEditHobby = this.officerToViewProfile.hobby ?? '';
    this.profileEditAchievementsText = (this.officerToViewProfile.achievements ?? []).join('\n');
    this.profileEditPhotoUrl = this.officerToViewProfile.profilePictureUrl ?? '';
    this.profileEditMode = true;
  }

  cancelProfileEdit() {
    this.profileEditMode = false;
    this.profileEditPhotoUrl = '';
  }

  onProfilePhotoSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    input.value = '';
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = (reader.result as string) || '';
      if (!dataUrl) return;
      const officerName = this.officerToViewProfile?.name ?? 'this officer';
      this.openActionConfirm({
        title: 'Use this photo?',
        message: `Use the selected image as the new profile photo for ${officerName}? Click Save changes to keep it.`,
        confirmLabel: 'Use photo',
        run: () => {
          this.profileEditPhotoUrl = dataUrl;
        },
      });
    };
    reader.readAsDataURL(file);
  }

  requestRemoveProfilePhoto() {
    if (!this.officerToViewProfile) return;
    const name = this.officerToViewProfile.name;
    this.openActionConfirm({
      title: 'Remove profile photo',
      message: `Remove the profile photo for ${name}? Click Save changes to apply this update.`,
      confirmLabel: 'Remove photo',
      danger: true,
      run: () => this.removeProfilePhoto(),
    });
  }

  requestChangeProfilePhoto() {
    if (!this.officerToViewProfile) return;
    const name = this.officerToViewProfile.name;
    this.openActionConfirm({
      title: 'Change profile photo',
      message: `Choose a new profile photo for ${name}? Your current photo will be replaced after you save.`,
      confirmLabel: 'Choose photo',
      run: () => {
        setTimeout(() => this.profilePhotoInputRef?.nativeElement?.click(), 0);
      },
    });
  }

  removeProfilePhoto() {
    this.profileEditPhotoUrl = '';
  }

  saveProfile() {
    if (!this.officerToViewProfile) return;
    const achievements = this.profileEditAchievementsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    this.officersService.updateOfficer(this.officerToViewProfile.id, {
      name: this.profileEditName.trim(),
      studentId: this.profileEditStudentId.trim() || undefined,
      phone: this.profileEditPhone.trim() || undefined,
      yearLevel: this.profileEditYear.trim(),
      section: this.profileEditSection.trim().toUpperCase(),
      email: this.profileEditEmail.trim(),
      position: this.profileEditPosition.trim(),
      bio: this.profileEditBio.trim() || undefined,
      hobby: this.profileEditHobby.trim() || undefined,
      achievements: achievements.length ? achievements : undefined,
      profilePictureUrl: this.profileEditPhotoUrl || undefined
    });
    const updated = this.officersService.getOfficerById(this.officerToViewProfile.id);
    if (updated) this.officerToViewProfile = updated;
    this.profileEditMode = false;
  }

  openEditPosition(officer: Officer) {
    this.selectedOfficer = officer;
    this.editPositionValue = officer.position;
    this.editPositionCustomPositionError = '';
    this.showEditPositionModal = true;
  }

  closeEditPosition() {
    this.showEditPositionModal = false;
    this.selectedOfficer = null;
    this.editPositionValue = '';
    this.editPositionCustomPositionError = '';
    this.openPositionPicker = null;
    this.cancelEditOrgPosition();
  }

  savePosition() {
    if (this.selectedOfficer && this.editPositionValue.trim() &&
        this.availablePositionsForEdit.includes(this.editPositionValue)) {
      this.officersService.updateOfficer(this.selectedOfficer.id, { position: this.editPositionValue.trim() });
      this.closeEditPosition();
    }
  }

  actionConfirm: ActionConfirmConfig | null = null;

  /** Add attendance modal */
  officerToAddAttendance: Officer | null = null;
  showAddAttendanceModal = false;
  addAttendanceType: 'event' | 'day' | null = null;
  showAddConfirm = false;

  /** Reduce attendance modal */
  officerToReduceAttendance: Officer | null = null;
  showReduceAttendanceModal = false;
  reduceAttendanceType: 'event' | 'day' | null = null;
  showReduceConfirm = false;

  openActionConfirm(config: ActionConfirmConfig) {
    this.actionConfirm = config;
  }

  closeActionConfirm() {
    this.actionConfirm = null;
  }

  runActionConfirm() {
    const run = this.actionConfirm?.run;
    this.closeActionConfirm();
    run?.();
  }

  requestSaveNewOfficerConfirm() {
    if (!this.canSaveNewOfficer) return;
    const name = this.newOfficerName.trim();
    this.openActionConfirm({
      title: 'Add officer',
      message: `Add ${name} as a new officer account?`,
      confirmLabel: 'Add officer',
      run: () => this.saveNewOfficer()
    });
  }

  openAddOrgModal() {
    this.newOrgName = '';
    this.newOrgLogoUrl = '';
    this.showAddOrgModal = true;
  }

  closeAddOrgModal() {
    this.showAddOrgModal = false;
    this.newOrgName = '';
    this.newOrgLogoUrl = '';
  }

  onNewOrgLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.newOrgLogoUrl = (reader.result as string) || '';
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  openOrgLogoPicker(orgId: number): void {
    const input = document.getElementById(`org-logo-input-${orgId}`) as HTMLInputElement | null;
    input?.click();
  }

  onOrgLogoSelected(event: Event, orgId: number): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = (reader.result as string) || '';
      if (url) this.orgService.setOrgLogo(orgId, url);
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  isEditingOrgName(orgId: number): boolean {
    return this.orgNameEditingId === orgId;
  }

  startEditOrgName(org: OrgItem, event: Event): void {
    event.stopPropagation();
    this.cancelEditOrgPosition();
    this.orgNameEditingId = org.id;
    this.orgNameEditDraft = org.name;
    this.orgNameEditError = '';
  }

  cancelEditOrgName(): void {
    this.orgNameEditingId = null;
    this.orgNameEditDraft = '';
    this.orgNameEditError = '';
  }

  saveEditOrgName(orgId: number, event?: Event): void {
    event?.stopPropagation();
    if (this.orgNameEditingId !== orgId) return;
    const originalName = this.orgService.getById(orgId)?.name ?? '';
    const newName = this.orgNameEditDraft.trim();
    if (!newName) {
      this.orgNameEditError = 'Organization name cannot be empty.';
      return;
    }
    if (newName === originalName) {
      this.cancelEditOrgName();
      return;
    }
    if (!this.orgService.updateOrganization(orgId, newName)) {
      this.orgNameEditError = 'An organization with that name already exists.';
      return;
    }
    this.officersService.renameOrganizationDisplayName(orgId, newName);
    this.cancelEditOrgName();
  }

  requestSaveNewOrgConfirm() {
    const name = this.newOrgName.trim();
    if (!name) return;
    this.openActionConfirm({
      title: 'Add organization',
      message: `Add organization "${name}"?`,
      confirmLabel: 'Add organization',
      run: () => this.saveNewOrg()
    });
  }

  saveNewOrg() {
    const name = this.newOrgName.trim();
    if (!name) return;
    const org = this.orgService.addOrganization(name, this.newOrgLogoUrl || undefined);
    this.newOfficerOrganizationId = org.id;
    this.closeAddOrgModal();
  }

  openPreviousOfficers(): void {
    this.expandedHistoryYear = null;
    this.previousOfficersLoading = true;
    this.showPreviousOfficersModal = true;

    window.setTimeout(() => {
      this.previousOfficerYearGroups = this.officersService.getPreviousOfficersGroupedByYear();
      if (this.previousOfficerYearGroups.length === 1) {
        this.expandedHistoryYear = this.previousOfficerYearGroups[0].academicYear;
      }
      this.previousOfficersLoading = false;
    }, 0);
  }

  closePreviousOfficers(): void {
    this.showPreviousOfficersModal = false;
    this.previousOfficersLoading = false;
    this.previousOfficerYearGroups = [];
    this.expandedHistoryYear = null;
  }

  get previousOfficerTotalCount(): number {
    return this.officersService.getPreviousOfficerTotalCount();
  }

  isHistoryYearExpanded(year: string): boolean {
    return this.expandedHistoryYear === year;
  }

  toggleHistoryYear(year: string): void {
    this.expandedHistoryYear = this.expandedHistoryYear === year ? null : year;
  }

  canRemoveOrganization(_org: OrgItem): boolean {
    return this.orgService.organizations.length > 1;
  }

  openRemoveOrgConfirm(org: OrgItem): void {
    if (!this.canRemoveOrganization(org)) return;
    this.orgToRemove = org;
    this.removeOrgPassword = '';
    this.removeOrgError = '';
  }

  closeRemoveOrgConfirm(): void {
    this.orgToRemove = null;
    this.removeOrgPassword = '';
    this.removeOrgError = '';
  }

  confirmRemoveOrg(): void {
    if (!this.orgToRemove) return;
    if (!this.removeOrgPassword.trim()) {
      this.removeOrgError = 'Enter your admin password.';
      return;
    }
    if (!this.adminAuth.verifyAdminPassword(this.removeOrgPassword)) {
      this.removeOrgError = 'Incorrect admin password.';
      return;
    }
    const orgId = this.orgToRemove.id;
    const orgName = this.orgToRemove.name;
    this.officersService.removeOfficersInOrg(orgId, orgName);
    this.orgService.removeOrganization(orgId);
    if (this.newOfficerOrganizationId === orgId) {
      this.newOfficerOrganizationId = this.orgService.defaultOrganizationId ?? this.orgService.organizations[0]?.id ?? 1;
    }
    this.closeRemoveOrgConfirm();
  }

  requestSavePositionConfirm() {
    if (!this.selectedOfficer || !this.editPositionValue.trim() ||
        !this.availablePositionsForEdit.includes(this.editPositionValue)) {
      return;
    }
    this.openActionConfirm({
      title: 'Update position',
      message: `Change ${this.selectedOfficer.name}'s position to "${this.editPositionValue.trim()}"?`,
      confirmLabel: 'Save changes',
      run: () => this.savePosition()
    });
  }

  requestSaveProfileConfirm() {
    if (!this.officerToViewProfile) return;
    this.openActionConfirm({
      title: 'Save profile',
      message: `Save profile changes for ${this.officerToViewProfile.name}?`,
      confirmLabel: 'Save changes',
      run: () => this.saveProfile()
    });
  }

  openAddAttendance(officer: Officer) {
    this.officerToAddAttendance = officer;
    this.addAttendanceType = null;
    this.showAddConfirm = false;
    this.showAddAttendanceModal = true;
  }

  closeAddAttendance() {
    this.showAddAttendanceModal = false;
    this.officerToAddAttendance = null;
    this.addAttendanceType = null;
    this.showAddConfirm = false;
  }

  selectAddType(type: 'event' | 'day') {
    this.addAttendanceType = type;
    this.showAddConfirm = true;
  }

  confirmAddAttendance() {
    if (!this.officerToAddAttendance || !this.addAttendanceType) return;
    this.officersService.addAttendance(this.officerToAddAttendance.id, this.addAttendanceType);
    this.closeAddAttendance();
  }

  openReduceAttendance(officer: Officer) {
    this.officerToReduceAttendance = officer;
    this.reduceAttendanceType = null;
    this.showReduceConfirm = false;
    this.showReduceAttendanceModal = true;
  }

  closeReduceAttendance() {
    this.showReduceAttendanceModal = false;
    this.officerToReduceAttendance = null;
    this.reduceAttendanceType = null;
    this.showReduceConfirm = false;
  }

  selectReduceType(type: 'event' | 'day') {
    this.reduceAttendanceType = type;
    this.showReduceConfirm = true;
  }

  confirmReduceAttendance() {
    if (!this.officerToReduceAttendance || !this.reduceAttendanceType) return;
    this.officersService.reduceAttendance(this.officerToReduceAttendance.id, this.reduceAttendanceType);
    this.closeReduceAttendance();
  }

  openDeleteConfirm(officer: Officer) {
    this.selectedOfficer = officer;
    this.showDeleteConfirmModal = true;
  }

  closeDeleteConfirm() {
    this.showDeleteConfirmModal = false;
    this.selectedOfficer = null;
  }

  confirmDelete() {
    if (this.selectedOfficer) {
      this.officersService.removeOfficer(
        this.selectedOfficer.id,
        this.getOrgName(this.selectedOfficer.organizationId) || 'Unknown'
      );
      this.closeDeleteConfirm();
    }
  }

  goToDashboard() {
    this.router.navigate(['/dashboard']);
  }

  goToRanking() {
    this.router.navigate(['/ranking']);
  }

  goToEvents() {
    this.router.navigate(['/events/list']);
  }

  goToAttendance() {
    this.router.navigate(['/attendance/records']);
  }

  goToReports() {
    this.router.navigate(['/reports']);
  }

  goToSettings() {
    this.router.navigate(['/settings']);
  }

  goToMessage() {
    this.router.navigate(['/message']);
  }

  openLogoutConfirm() {
    this.showLogoutConfirm = true;
  }

  closeLogoutConfirm() {
    this.showLogoutConfirm = false;
  }

  confirmLogout() {
    this.showLogoutConfirm = false;
    this.adminAuth.clearCurrentUser();
    this.router.navigate(['/']);
  }

  onOrganizationChange(): void {
    if (!this.availablePositionsForNewOfficer.includes(this.newOfficerPosition)) {
      this.newOfficerPosition = '';
    }
    this.newOfficerCustomPositionName = '';
    this.newOfficerCustomPositionError = '';
    this.openPositionPicker = null;
    this.cancelEditOrgPosition();
  }

  togglePositionPicker(context: 'add' | 'edit', event: Event): void {
    event.stopPropagation();
    const willOpen = this.openPositionPicker !== context;
    this.openPositionPicker = willOpen ? context : null;
    if (willOpen) {
      const orgId = context === 'add'
        ? this.newOfficerOrganizationId
        : this.selectedOfficer?.organizationId;
      if (orgId) this.getPositionsForOrg(orgId);
      this.cancelEditOrgPosition();
    }
  }

  isPositionPickerOpen(context: 'add' | 'edit'): boolean {
    return this.openPositionPicker === context;
  }

  selectPosition(context: 'add' | 'edit', position: string): void {
    if (context === 'add') this.newOfficerPosition = position;
    else this.editPositionValue = position;
    this.openPositionPicker = null;
  }

  addCustomPositionForNewOfficer(): void {
    const orgId = this.newOfficerOrganizationId;
    const name = this.newOfficerCustomPositionName.trim();
    if (!name) {
      this.newOfficerCustomPositionError = 'Enter a position name.';
      return;
    }
    if (!this.orgService.addPosition(orgId, name)) {
      this.newOfficerCustomPositionError = 'This position already exists for this organization.';
      return;
    }
    this.newOfficerPosition = name;
    this.newOfficerCustomPositionName = '';
    this.newOfficerCustomPositionError = '';
  }

  getPositionsForOrg(orgId: number): string[] {
    if (!orgId) return [];
    const officerPositions = this.getOfficersByOrgId(orgId).map((o) => o.position);
    return this.orgService.ensurePositionsReady(orgId, officerPositions);
  }

  isEditingOrgPosition(orgId: number, position: string): boolean {
    return this.positionEditing?.orgId === orgId && this.positionEditing.originalName === position;
  }

  startEditOrgPosition(orgId: number, position: string, event: Event): void {
    event.stopPropagation();
    this.cancelEditOrgName();
    this.getPositionsForOrg(orgId);
    this.positionEditing = { orgId, originalName: position };
    this.positionEditDraft = position;
    this.newOfficerCustomPositionError = '';
    this.editPositionCustomPositionError = '';
  }

  cancelEditOrgPosition(): void {
    this.positionEditing = null;
    this.positionEditDraft = '';
  }

  saveEditOrgPosition(event?: Event): void {
    event?.stopPropagation();
    if (!this.positionEditing) return;
    const { orgId, originalName } = this.positionEditing;
    this.getPositionsForOrg(orgId);
    const newName = this.positionEditDraft.trim();
    if (!newName) {
      if (this.openPositionPicker === 'add') this.newOfficerCustomPositionError = 'Position name cannot be empty.';
      else this.editPositionCustomPositionError = 'Position name cannot be empty.';
      return;
    }
    if (newName === originalName) {
      this.cancelEditOrgPosition();
      return;
    }
    if (!this.orgService.renamePosition(orgId, originalName, newName)) {
      const message = 'That position name already exists.';
      if (this.openPositionPicker === 'add') this.newOfficerCustomPositionError = message;
      else this.editPositionCustomPositionError = message;
      return;
    }
    this.officersService.renamePositionInOrg(orgId, originalName, newName);
    if (this.newOfficerPosition === originalName) this.newOfficerPosition = newName;
    if (this.editPositionValue === originalName) this.editPositionValue = newName;
    if (this.profileEditPosition === originalName) this.profileEditPosition = newName;
    this.cancelEditOrgPosition();
  }

  isPositionAssignedToOfficer(orgId: number, position: string): boolean {
    return this.getOfficersByOrgId(orgId).some((o) => o.position === position);
  }

  removePositionForOrg(
    orgId: number,
    position: string,
    context: 'add' | 'edit',
    event: Event
  ): void {
    event.stopPropagation();
    this.clearPositionPickerError(context);
    const positions = this.getPositionsForOrg(orgId);
    if (!positions.includes(position)) return;

    if (this.isPositionAssignedToOfficer(orgId, position)) {
      const remaining = positions.filter((p) => p !== position);
      if (!remaining.length) {
        this.setPositionPickerError(context, 'Cannot remove the only position. Add another position first.');
        return;
      }
      const fallback = remaining.includes('Member') ? 'Member' : remaining[0];
      this.openActionConfirm({
        title: 'Remove position',
        message: `"${position}" is assigned to officer(s). Remove it and reassign them to "${fallback}"?`,
        confirmLabel: 'Remove & reassign',
        danger: true,
        run: () => this.finishRemovePosition(orgId, position, fallback, context),
      });
      return;
    }
    this.finishRemovePosition(orgId, position, null, context);
  }

  private clearPositionPickerError(context: 'add' | 'edit'): void {
    if (context === 'edit') this.editPositionCustomPositionError = '';
    else this.newOfficerCustomPositionError = '';
  }

  private setPositionPickerError(context: 'add' | 'edit', message: string): void {
    if (context === 'edit') this.editPositionCustomPositionError = message;
    else this.newOfficerCustomPositionError = message;
  }

  private finishRemovePosition(
    orgId: number,
    position: string,
    reassignTo: string | null,
    context: 'add' | 'edit'
  ): void {
    if (reassignTo) {
      this.officersService.reassignPositionInOrg(orgId, position, reassignTo);
    }
    this.orgService.removePosition(orgId, position);
    if (this.newOfficerPosition === position) {
      this.newOfficerPosition = reassignTo ?? '';
    }
    if (this.editPositionValue === position) {
      this.editPositionValue = reassignTo ?? this.editPositionValue;
    }
    if (this.positionEditing?.orgId === orgId && this.positionEditing.originalName === position) {
      this.cancelEditOrgPosition();
    }
    this.clearPositionPickerError(context);
  }

  openAddOfficerModal() {
    this.newOfficerName = '';
    this.newOfficerStudentId = '';
    this.newOfficerPhone = '';
    this.newOfficerEmail = '';
    this.newOfficerPosition = '';
    this.newOfficerCustomPositionName = '';
    this.newOfficerCustomPositionError = '';
    this.newOfficerYear = '';
    this.newOfficerSection = '';
    this.newOfficerOrganizationId = this.orgService.defaultOrganizationId ?? this.orgService.organizations[0]?.id ?? 1;
    this.showAddOfficerModal = true;
  }

  closeAddOfficerModal() {
    this.showAddOfficerModal = false;
    this.openPositionPicker = null;
    this.cancelEditOrgPosition();
    this.newOfficerName = '';
    this.newOfficerStudentId = '';
    this.newOfficerPhone = '';
    this.newOfficerEmail = '';
    this.newOfficerPosition = '';
    this.newOfficerCustomPositionName = '';
    this.newOfficerCustomPositionError = '';
    this.newOfficerYear = '';
    this.newOfficerSection = '';
    this.newOfficerOrganizationId = 1;
  }

  onOfficerNameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = input.value.replace(/[^A-Za-zÑñ\s.'-]/g, '');
    this.newOfficerName = cleaned;
    input.value = cleaned;
  }

  onStudentIdInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 12);
    this.newOfficerStudentId = digits;
    input.value = digits;
  }

  onPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 11);
    this.newOfficerPhone = digits;
    input.value = digits;
  }

  onEmailInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = input.value.replace(/\s/g, '').toLowerCase();
    this.newOfficerEmail = cleaned;
    input.value = cleaned;
  }

  onSectionInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const letter = input.value.replace(/[^A-Za-z]/g, '').slice(0, 1).toUpperCase();
    this.newOfficerSection = letter;
    input.value = letter;
  }

  get isOfficerNameValid(): boolean {
    return this.newOfficerName.trim().length >= 2;
  }

  get isStudentIdValid(): boolean {
    const id = this.newOfficerStudentId.trim();
    if (!id) return true;
    return /^\d{4,12}$/.test(id);
  }

  get isPhoneValid(): boolean {
    const phone = this.newOfficerPhone.trim();
    if (!phone) return true;
    return /^\d{11}$/.test(phone);
  }

  get isEmailValid(): boolean {
    const email = this.newOfficerEmail.trim().toLowerCase();
    if (!email) return false;
    const match = email.match(/^[a-z0-9._%+-]+@([a-z0-9.-]+\.[a-z]{2,})$/);
    if (!match) return false;
    return this.allowedEmailDomains.includes(match[1]);
  }

  get isYearValid(): boolean {
    return this.yearLevelOptions.includes(this.newOfficerYear);
  }

  get isSectionValid(): boolean {
    return /^[A-Z]$/.test(this.newOfficerSection.trim());
  }

  get availablePositionsForNewOfficer(): string[] {
    return this.orgService.getPositionsForOrganization(this.newOfficerOrganizationId);
  }

  get availablePositionsForEdit(): string[] {
    if (!this.selectedOfficer) return [...DEFAULT_ORG_POSITIONS];
    const base = this.orgService.getPositionsForOrganization(this.selectedOfficer.organizationId);
    const current = this.selectedOfficer.position;
    if (current && !base.includes(current)) {
      return [current, ...base];
    }
    return base;
  }

  get isPositionValid(): boolean {
    return this.availablePositionsForNewOfficer.includes(this.newOfficerPosition);
  }

  get canSaveNewOfficer(): boolean {
    return this.isOfficerNameValid &&
      this.isStudentIdValid &&
      this.isPhoneValid &&
      this.isEmailValid &&
      this.isPositionValid &&
      this.isYearValid &&
      this.isSectionValid;
  }

  saveNewOfficer() {
    if (!this.canSaveNewOfficer) return;

    const newOfficer: Officer = {
      id: Math.max(...this.officersService.officers.map(o => o.id), 0) + 1,
      name: this.newOfficerName.trim(),
      email: this.newOfficerEmail.trim().toLowerCase(),
      position: this.newOfficerPosition.trim(),
      yearLevel: this.newOfficerYear,
      section: this.newOfficerSection.trim().toUpperCase(),
      attendanceCount: 0,
      dailyAttendanceCount: 0,
      organizationId: this.newOfficerOrganizationId,
      studentId: this.newOfficerStudentId.trim() || undefined,
      phone: this.newOfficerPhone.trim() || undefined
    };

    this.officersService.addOfficer(newOfficer);
    this.closeAddOfficerModal();
  }
}
