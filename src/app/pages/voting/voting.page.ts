/// <reference path="../../../qrcode.d.ts" />
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  checkboxOutline,
  addOutline,
  closeOutline,
  createOutline,
  trashOutline,
  eyeOutline,
  peopleOutline,
  trophyOutline,
  timeOutline,
  checkmarkCircleOutline,
  cameraOutline,
  alertCircleOutline,
  barChartOutline,
  documentTextOutline,
  cloudUploadOutline,
  personAddOutline,
  chevronDownOutline,
  chevronUpOutline,
  chevronForwardOutline,
  informationCircleOutline,
  businessOutline,
  imageOutline,
  settingsOutline,
  listOutline,
  gridOutline,
  peopleCircleOutline,
  qrCodeOutline,
  downloadOutline,
  shareOutline,
  idCardOutline,
  shieldCheckmarkOutline,
  logInOutline,
  searchOutline,
  funnelOutline,
  warningOutline,
  documentAttachOutline,
} from 'ionicons/icons';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { ModuleUnderDevelopmentComponent } from '../../components/module-under-development/module-under-development.component';
import {
  isVotingModuleEnabled,
  VOTING_MODULE_DISABLED_MESSAGE,
} from '../../config/module-flags';
import {
  ElectionHistoryRecord,
  AdminElectionStatus,
  PositionResult,
  VoteBallot,
  VotingEvent,
  VotingEventStatus,
  VotingService,
} from '../../services/voting.service';
import {
  VOTING_EXCEL_OPTIONAL_COLUMNS,
  VOTING_EXCEL_REQUIRED_COLUMNS,
} from '../../utils/party-list-import';
import { OrganizationsService } from '../../services/organizations.service';
import { SectionsService } from '../../services/sections.service';
import { StudentAuthService } from '../../services/student-auth.service';
import { ThemeService } from '../../services/theme.service';
import { Subscription } from 'rxjs';

type PageMode = 'manage' | 'history';
type ElectionDetailTab = 'overview' | 'slate' | 'settings' | 'votes';
type StudentVoteStep = 'welcome' | 'selfie' | 'vote' | 'review' | 'success' | 'already-voted' | 'unavailable';

interface CandidateFormData {
  name: string;
  studentId: string;
  partyName: string;
  bio: string;
}

interface ActionConfirmConfig {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => void;
}

@Component({
  selector: 'app-voting',
  templateUrl: './voting.page.html',
  styleUrls: ['./voting.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent, ModuleUnderDevelopmentComponent],
})
export class VotingPage implements OnInit, OnDestroy {
  readonly votingModuleEnabled = isVotingModuleEnabled();
  readonly votingDisabledMessage = VOTING_MODULE_DISABLED_MESSAGE;
  @ViewChild('partyListInput') partyListInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('quickSlateInput') quickSlateInputRef?: ElementRef<HTMLInputElement>;
  @ViewChild('studentSelfieInput') studentSelfieInputRef?: ElementRef<HTMLInputElement>;

  /** Student portal opened from election QR (?eventId=&token=). */
  isStudentPortal = false;
  studentPortalEventId: number | null = null;
  studentPortalToken = '';
  studentPortalError: string | null = null;
  studentStep: StudentVoteStep = 'welcome';
  studentId = '';
  studentName = '';
  studentSubmitError: string | null = null;
  studentSelections: Record<number, number> = {};
  studentSelfiePreview = '';
  studentExistingBallot: VoteBallot | null = null;
  studentPortalEvent: VotingEvent | undefined;

  qrModalEvent: { id: number; title: string } | null = null;
  qrCodeDataUrl = '';


  pageMode: PageMode = 'manage';
  adminStatusFilter: 'all' | AdminElectionStatus = 'all';
  orgFilter: number | '' = '';
  electionSearch = '';

  showCreateModal = false;
  createTitle = '';
  createDescription = '';
  createOrgId = 1;
  createStartsAt = '';
  createEndsAt = '';
  createError: string | null = null;

  selectedEventId: number | null = null;
  selectedEventOrgId: number | null = null;
  electionDetailTab: ElectionDetailTab = 'overview';
  editTitle = '';
  editDescription = '';
  editStartsAt = '';
  editEndsAt = '';
  settingsError: string | null = null;
  settingsSuccess: string | null = null;
  manageError: string | null = null;
  manageSuccess: string | null = null;

  newPositionTitle = '';
  candidateForms: Record<number, CandidateFormData> = {};
  candidateFormErrors: Record<number, string | null> = {};
  candidateFormSuccess: Record<number, string | null> = {};
  candidateStudentIdHints: Record<number, string | null> = {};
  openCandidateForms: Record<number, boolean> = {};

  showResultsFor: VotingEvent | null = null;
  resultsData: PositionResult[] = [];

  actionConfirm: ActionConfirmConfig | null = null;

  historyDetail: ElectionHistoryRecord | null = null;

  partyListUploading = false;
  partyListImportError: string | null = null;
  partyListImportWarnings: string[] = [];
  partyListImportSummary: string | null = null;

  quickSlateUploading = false;
  quickSlateError: string | null = null;
  quickSlateWarnings: string[] = [];
  quickSlateSummary: string | null = null;
  quickSlateValidationStatus: 'idle' | 'validating' | 'valid' | 'invalid' = 'idle';
  quickSlateValidationErrors: string[] = [];
  sidebarExcelExpanded = false;

  partyListValidationStatus: 'idle' | 'validating' | 'valid' | 'invalid' = 'idle';
  partyListValidationErrors: string[] = [];
  partyListValidationMeta: { candidates: number; organizations: number; voters: number } | null = null;

  /** Pre-upload modal: 'quick' = header import, 'event' = per-election import */
  excelImportMode: 'quick' | 'event' | null = null;
  excelImportFailure: { fileName: string; errors: string[] } | null = null;

  addCandidateModalPositionId: number | null = null;

  showAddOrgModal = false;
  newOrgName = '';
  newOrgLogoUrl = '';
  newOrgError: string | null = null;

  private sub?: Subscription;
  private orgSub?: Subscription;

  constructor(
    public votingService: VotingService,
    public organizationsService: OrganizationsService,
    private sectionsService: SectionsService,
    public studentAuth: StudentAuthService,
    private themeService: ThemeService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    addIcons({
      checkboxOutline,
      addOutline,
      closeOutline,
      createOutline,
      trashOutline,
      eyeOutline,
      peopleOutline,
      trophyOutline,
      timeOutline,
      checkmarkCircleOutline,
      cameraOutline,
      alertCircleOutline,
      barChartOutline,
      documentTextOutline,
      cloudUploadOutline,
      personAddOutline,
      chevronDownOutline,
      chevronUpOutline,
      chevronForwardOutline,
      informationCircleOutline,
      businessOutline,
      imageOutline,
      settingsOutline,
      listOutline,
      gridOutline,
      peopleCircleOutline,
      qrCodeOutline,
      downloadOutline,
      shareOutline,
      idCardOutline,
      shieldCheckmarkOutline,
      logInOutline,
      searchOutline,
      funnelOutline,
      warningOutline,
      documentAttachOutline,
    });
  }

  ngOnInit(): void {
    const eventId = Number(this.route.snapshot.queryParamMap.get('eventId'));
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';

    if (eventId && !isNaN(eventId)) {
      this.initStudentPortal(eventId, token);
      return;
    }

    this.resetCreateDates();
    this.sub = this.votingService.votingChanged$.subscribe(() => {
      if (this.showResultsFor) {
        this.resultsData = this.votingService.getResults(this.showResultsFor.id);
      }
    });
    this.orgSub = this.organizationsService.organizationsChanged$.subscribe(() => {
      this.syncOrgSelections();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.orgSub?.unsubscribe();
  }

  get organizations() {
    return this.organizationsService.organizations;
  }

  get filteredEvents(): VotingEvent[] {
    let list = [...this.votingService.events];

    if (this.adminStatusFilter !== 'all') {
      list = list.filter(
        (e) => this.votingService.getAdminElectionStatus(e) === this.adminStatusFilter
      );
    }

    if (this.orgFilter !== '') {
      const orgId = Number(this.orgFilter);
      if (!isNaN(orgId)) {
        list = list.filter((e) => e.organizationId === orgId);
      }
    }

    const query = this.electionSearch.trim().toLowerCase();
    if (query) {
      list = list.filter(
        (e) =>
          e.title.toLowerCase().includes(query) ||
          this.getOrgName(e.organizationId).toLowerCase().includes(query)
      );
    }

    return list;
  }

  get canCreateElection(): boolean {
    return this.organizations.length > 0;
  }

  get canEditSelectedEventOrg(): boolean {
    const event = this.selectedEvent;
    return !!event && event.status !== 'completed' && !event.published;
  }

  get selectedEvent(): VotingEvent | undefined {
    return this.selectedEventId != null ? this.votingService.getById(this.selectedEventId) : undefined;
  }

  setPageMode(mode: PageMode): void {
    this.pageMode = mode;
    this.manageError = null;
    this.manageSuccess = null;
  }

  setAdminStatusFilter(status: 'all' | AdminElectionStatus): void {
    this.adminStatusFilter = status;
  }

  setOrgFilter(orgId: number | ''): void {
    this.orgFilter = orgId;
  }

  getElectionCountForOrg(orgId: number): number {
    return this.votingService.events.filter((e) => e.organizationId === orgId).length;
  }

  getPositionCountForOrg(orgId: number): number {
    return this.organizationsService.getPositionsForOrganization(orgId).length;
  }

  openCreateModal(): void {
    if (!this.canCreateElection) {
      this.manageError = 'Add at least one organization before creating an election.';
      this.openAddOrgModal();
      return;
    }
    this.createTitle = '';
    this.createDescription = '';
    this.createOrgId = this.organizationsService.defaultOrganizationId ?? this.organizations[0].id;
    this.resetCreateDates();
    this.createError = null;
    this.showCreateModal = true;
  }

  closeCreateModal(): void {
    this.showCreateModal = false;
  }

  resetCreateDates(): void {
    const today = new Date();
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    this.createStartsAt = this.toDateInput(today);
    this.createEndsAt = this.toDateInput(nextWeek);
  }

  submitCreateEvent(): void {
    this.createError = null;
    if (!this.createTitle.trim()) {
      this.createError = 'Election title is required.';
      return;
    }
    if (!this.createStartsAt || !this.createEndsAt) {
      this.createError = 'Start and end dates are required.';
      return;
    }
    if (!this.organizationsService.getById(Number(this.createOrgId))) {
      this.createError = 'Select a valid organization.';
      return;
    }
    if (this.createEndsAt < this.createStartsAt) {
      this.createError = 'End date must be on or after start date.';
      return;
    }

    const event = this.votingService.createEvent({
      title: this.createTitle,
      description: this.createDescription,
      organizationId: Number(this.createOrgId),
      startsAt: this.createStartsAt,
      endsAt: this.createEndsAt,
    });
    this.showCreateModal = false;
    this.selectEvent(event.id);
    this.manageSuccess = `Created "${event.title}". Add positions and candidates, then publish.`;
  }

  selectEvent(id: number): void {
    this.selectedEventId = id;
    this.electionDetailTab = 'overview';
    this.manageError = null;
    this.manageSuccess = null;
    this.settingsError = null;
    this.settingsSuccess = null;
    this.partyListImportError = null;
    this.partyListImportWarnings = [];
    this.partyListImportSummary = null;
    this.partyListValidationStatus = 'idle';
    this.partyListValidationErrors = [];
    this.partyListValidationMeta = null;
    this.newPositionTitle = '';
    this.candidateForms = {};
    this.candidateFormErrors = {};
    this.candidateFormSuccess = {};
    this.openCandidateForms = {};
    const event = this.votingService.getById(id);
    if (event) {
      this.selectedEventOrgId = event.organizationId;
      this.loadEventSettingsForm(event);
      for (const pos of event.positions) {
        this.initCandidateFormState(pos.id, pos.candidates.length === 0);
      }
    } else {
      this.selectedEventOrgId = null;
    }
  }

  setElectionDetailTab(tab: ElectionDetailTab): void {
    this.electionDetailTab = tab;
    this.settingsError = null;
    this.settingsSuccess = null;
  }

  loadEventSettingsForm(event: VotingEvent): void {
    this.editTitle = event.title;
    this.editDescription = event.description;
    this.editStartsAt = event.startsAt;
    this.editEndsAt = event.endsAt;
  }

  saveEventSettings(): void {
    if (!this.selectedEventId) return;
    this.settingsError = null;
    this.settingsSuccess = null;

    if (!this.editTitle.trim()) {
      this.settingsError = 'Election title is required.';
      return;
    }
    if (!this.editStartsAt || !this.editEndsAt) {
      this.settingsError = 'Start and end dates are required.';
      return;
    }
    if (this.editEndsAt < this.editStartsAt) {
      this.settingsError = 'End date must be on or after start date.';
      return;
    }

    this.votingService.updateEvent(this.selectedEventId, {
      title: this.editTitle.trim(),
      description: this.editDescription.trim(),
      startsAt: this.editStartsAt,
      endsAt: this.editEndsAt,
    });
    this.settingsSuccess = 'Election settings saved.';
    this.manageSuccess = null;
  }

  get publishRequirements() {
    if (!this.selectedEventId) return [];
    return this.votingService.getPublishRequirements(this.selectedEventId);
  }

  get excelColumnRequirements(): readonly string[] {
    return this.votingService.getPartyListColumnRequirements();
  }

  get excelRequiredColumns(): readonly string[] {
    return VOTING_EXCEL_REQUIRED_COLUMNS;
  }

  get excelOptionalColumns(): readonly string[] {
    return VOTING_EXCEL_OPTIONAL_COLUMNS;
  }

  get isReadyToPublish(): boolean {
    if (!this.selectedEventId) return false;
    return this.votingService.isReadyToPublish(this.selectedEventId);
  }

  get selectedEventBallots(): VoteBallot[] {
    if (!this.selectedEventId) return [];
    return this.votingService.getBallotsForEvent(this.selectedEventId);
  }

  get canEditEventSettings(): boolean {
    if (!this.selectedEventId) return false;
    return this.votingService.canEditEvent(this.selectedEventId);
  }

  toggleSidebarExcel(): void {
    this.sidebarExcelExpanded = !this.sidebarExcelExpanded;
  }

  closeManagePanel(): void {
    this.selectedEventId = null;
    this.selectedEventOrgId = null;
  }

  onSelectedEventOrgChange(): void {
    if (!this.selectedEventId || this.selectedEventOrgId == null) return;
    const orgId = Number(this.selectedEventOrgId);
    if (!this.organizationsService.getById(orgId)) {
      this.manageError = 'Selected organization no longer exists.';
      return;
    }
    this.votingService.updateEvent(this.selectedEventId, { organizationId: orgId });
    this.manageSuccess = `Election organization set to ${this.getOrgName(orgId)}. Position presets updated below.`;
    this.manageError = null;
  }

  openAddOrgModal(): void {
    this.newOrgName = '';
    this.newOrgLogoUrl = '';
    this.newOrgError = null;
    this.showAddOrgModal = true;
  }

  closeAddOrgModal(): void {
    this.showAddOrgModal = false;
    this.newOrgName = '';
    this.newOrgLogoUrl = '';
    this.newOrgError = null;
  }

  openNewOrgLogoPicker(): void {
    const input = document.getElementById('voting-new-org-logo') as HTMLInputElement | null;
    input?.click();
  }

  onNewOrgLogoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.newOrgLogoUrl = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  saveNewOrganization(): void {
    this.newOrgError = null;
    const name = this.newOrgName.trim();
    if (!name) {
      this.newOrgError = 'Enter an organization name.';
      return;
    }
    if (this.organizations.some((o) => o.name.toLowerCase() === name.toLowerCase())) {
      this.newOrgError = 'An organization with this name already exists.';
      return;
    }

    const org = this.organizationsService.addOrganization(name, this.newOrgLogoUrl || undefined);
    this.createOrgId = org.id;
    if (this.selectedEventId && this.canEditSelectedEventOrg) {
      this.selectedEventOrgId = org.id;
      this.onSelectedEventOrgChange();
    }
    this.closeAddOrgModal();
    this.manageSuccess = `Added organization "${org.name}". It is now available for elections.`;
    this.manageError = null;
    if (this.showCreateModal) {
      this.createOrgId = org.id;
    }
  }

  private syncOrgSelections(): void {
    const orgs = this.organizations;
    if (!orgs.length) {
      this.orgFilter = '';
      this.createOrgId = 1;
      this.selectedEventOrgId = null;
      return;
    }

    if (!orgs.some((o) => o.id === this.createOrgId)) {
      this.createOrgId = this.organizationsService.defaultOrganizationId ?? orgs[0].id;
    }

    if (this.orgFilter !== '' && !orgs.some((o) => o.id === Number(this.orgFilter))) {
      this.orgFilter = '';
    }

    if (this.selectedEventOrgId != null && !orgs.some((o) => o.id === this.selectedEventOrgId)) {
      const event = this.selectedEvent;
      this.selectedEventOrgId = event?.organizationId ?? orgs[0].id;
    }
  }

  getOrgName(orgId: number): string {
    return this.organizationsService.getById(orgId)?.name ?? `Org #${orgId}`;
  }

  getPositionsForOrg(orgId: number): string[] {
    return this.organizationsService.getPositionsForOrganization(orgId);
  }

  addPositionFromPreset(title: string): void {
    if (!this.selectedEventId) return;
    const result = this.votingService.addPosition(this.selectedEventId, title);
    if (!result.success) {
      this.manageError = result.error ?? 'Could not add position.';
      return;
    }
    if (result.position) {
      this.initCandidateFormState(result.position.id, true);
    }
    this.manageSuccess = `Added position "${title}". Now add at least one candidate below.`;
    this.newPositionTitle = '';
  }

  addCustomPosition(): void {
    if (!this.selectedEventId) return;
    if (!this.newPositionTitle.trim()) {
      this.manageError = 'Enter a position title, or pick one of the common roles above.';
      return;
    }
    const result = this.votingService.addPosition(this.selectedEventId, this.newPositionTitle);
    if (!result.success) {
      this.manageError = result.error ?? 'Could not add position.';
      return;
    }
    if (result.position) {
      this.initCandidateFormState(result.position.id, true);
    }
    this.manageSuccess = `Added position "${this.newPositionTitle.trim()}". Now add at least one candidate below.`;
    this.newPositionTitle = '';
  }

  removePosition(positionId: number, title: string): void {
    if (!this.selectedEventId) return;
    this.actionConfirm = {
      title: 'Remove position',
      message: `Remove "${title}" and all its candidates?`,
      confirmLabel: 'Remove',
      danger: true,
      run: () => {
        this.votingService.removePosition(this.selectedEventId!, positionId);
        delete this.candidateForms[positionId];
        delete this.candidateFormErrors[positionId];
        delete this.candidateFormSuccess[positionId];
        delete this.openCandidateForms[positionId];
        this.manageSuccess = `Removed position "${title}".`;
        this.actionConfirm = null;
      },
    };
  }

  addCandidate(positionId: number): boolean {
    if (!this.selectedEventId) return false;
    this.candidateFormErrors[positionId] = null;
    this.candidateFormSuccess[positionId] = null;
    this.candidateStudentIdHints[positionId] = null;

    const form = this.getCandidateForm(positionId);
    if (!form.name.trim()) {
      this.candidateFormErrors[positionId] = 'Enter the candidate’s full name.';
      return false;
    }

    const result = this.votingService.addCandidate(this.selectedEventId, positionId, form);
    if (!result.success) {
      this.candidateFormErrors[positionId] = result.error ?? 'Could not add candidate.';
      return false;
    }

    this.resetCandidateForm(positionId);
    this.manageSuccess = `Added ${form.name.trim()} to the ballot.`;
    this.manageError = null;
    return true;
  }

  clearCandidateForm(positionId: number): void {
    this.resetCandidateForm(positionId);
    this.candidateFormErrors[positionId] = null;
    this.candidateFormSuccess[positionId] = null;
    this.candidateStudentIdHints[positionId] = null;
  }

  toggleCandidateForm(positionId: number): void {
    this.openCandidateForms[positionId] = !this.isCandidateFormOpen(positionId);
  }

  isCandidateFormOpen(positionId: number): boolean {
    return this.openCandidateForms[positionId] !== false;
  }

  onCandidateStudentIdBlur(positionId: number): void {
    const form = this.getCandidateForm(positionId);
    const id = form.studentId.trim();
    if (!id) {
      this.candidateStudentIdHints[positionId] = null;
      return;
    }

    const account = this.studentAuth.getStudentById(id);
    if (account) {
      if (!form.name.trim()) {
        form.name = this.studentAuth.getFullName(account);
      }
      this.candidateStudentIdHints[positionId] = 'Found in student accounts — name filled in for you.';
      this.candidateFormErrors[positionId] = null;
      return;
    }

    const roster = this.sectionsService.findStudentById(id);
    if (roster) {
      if (!form.name.trim()) {
        form.name = roster.name;
      }
      this.candidateStudentIdHints[positionId] = 'Found in class roster — name filled in for you.';
      this.candidateFormErrors[positionId] = null;
      return;
    }

    this.candidateStudentIdHints[positionId] =
      'This ID is not in the roster yet. You can still add the candidate by typing their name.';
  }

  getCandidateCountLabel(count: number): string {
    if (count === 0) return 'No candidates yet';
    if (count === 1) return '1 candidate';
    return `${count} candidates`;
  }

  get addCandidateModalPositionTitle(): string {
    if (this.addCandidateModalPositionId === null || !this.selectedEvent) return '';
    const position = this.selectedEvent.positions.find((p) => p.id === this.addCandidateModalPositionId);
    return position?.title ?? '';
  }

  openAddCandidateModal(positionId: number): void {
    this.initCandidateFormState(positionId, true);
    this.candidateFormErrors[positionId] = null;
    this.candidateFormSuccess[positionId] = null;
    this.candidateStudentIdHints[positionId] = null;
    this.addCandidateModalPositionId = positionId;
  }

  closeAddCandidateModal(): void {
    if (this.addCandidateModalPositionId !== null) {
      this.clearCandidateForm(this.addCandidateModalPositionId);
    }
    this.addCandidateModalPositionId = null;
  }

  submitAddCandidateModal(): void {
    if (this.addCandidateModalPositionId === null) return;
    const positionId = this.addCandidateModalPositionId;
    if (this.addCandidate(positionId)) {
      this.addCandidateModalPositionId = null;
    }
  }

  private initCandidateFormState(positionId: number, openForm: boolean): void {
    this.candidateForms[positionId] = { name: '', studentId: '', partyName: '', bio: '' };
    this.candidateFormErrors[positionId] = null;
    this.candidateFormSuccess[positionId] = null;
    this.candidateStudentIdHints[positionId] = null;
    this.openCandidateForms[positionId] = openForm;
  }

  private resetCandidateForm(positionId: number): void {
    this.candidateForms[positionId] = { name: '', studentId: '', partyName: '', bio: '' };
    this.candidateStudentIdHints[positionId] = null;
    this.openCandidateForms[positionId] = true;
  }

  removeCandidate(positionId: number, candidateId: number, name: string): void {
    if (!this.selectedEventId) return;
    this.actionConfirm = {
      title: 'Remove candidate',
      message: `Remove candidate "${name}"?`,
      confirmLabel: 'Remove',
      danger: true,
      run: () => {
        this.votingService.removeCandidate(this.selectedEventId!, positionId, candidateId);
        this.manageSuccess = `Removed candidate "${name}".`;
        this.actionConfirm = null;
      },
    };
  }

  unpublishSelectedEvent(): void {
    if (!this.selectedEventId) return;
    this.actionConfirm = {
      title: 'Unpublish election',
      message: 'Students will no longer see this election or vote via QR until you publish again.',
      confirmLabel: 'Unpublish',
      danger: true,
      run: () => {
        const result = this.votingService.unpublishEvent(this.selectedEventId!);
        if (!result.success) {
          this.manageError = result.error ?? 'Could not unpublish.';
        } else {
          this.manageSuccess = 'Election unpublished. It is hidden from students.';
        }
        this.actionConfirm = null;
      },
    };
  }

  publishSelectedEvent(): void {
    if (!this.selectedEventId) return;
    if (!this.isReadyToPublish) {
      this.manageError = 'Complete all checklist items before publishing.';
      this.electionDetailTab = 'overview';
      return;
    }
    const result = this.votingService.publishEvent(this.selectedEventId);
    if (!result.success) {
      this.manageError = result.error ?? 'Could not publish.';
      return;
    }
    this.manageSuccess = 'Election published. A unique QR code is ready for students to scan and vote.';
    this.openQrModal(this.selectedEventId);
  }

  closeSelectedEvent(): void {
    if (!this.selectedEventId) return;
    const result = this.votingService.closeEvent(this.selectedEventId);
    if (!result.success) {
      this.manageError = result.error ?? 'Could not close election.';
      return;
    }
    this.manageSuccess = 'Election closed. Review results and finalize when ready.';
  }

  openResults(event: VotingEvent): void {
    this.showResultsFor = event;
    this.resultsData = this.votingService.getResults(event.id);
  }

  closeResults(): void {
    this.showResultsFor = null;
    this.resultsData = [];
  }

  finalizeEvent(event: VotingEvent): void {
    this.actionConfirm = {
      title: 'Finalize election',
      message: `Finalize "${event.title}"? Winning candidates will be synced to the Officers module and this election will be marked completed.`,
      confirmLabel: 'Finalize & sync officers',
      run: () => {
        const result = this.votingService.finalizeElection(event.id);
        if (!result.success) {
          this.manageError = result.error ?? 'Could not finalize.';
        } else {
          this.manageSuccess = 'Election finalized. Officers module updated with winners.';
          this.closeResults();
        }
        this.actionConfirm = null;
      },
    };
  }

  deleteEvent(event: VotingEvent): void {
    this.actionConfirm = {
      title: 'Delete election',
      message: `Permanently delete "${event.title}" and all associated ballots?`,
      confirmLabel: 'Delete',
      danger: true,
      run: () => {
        this.votingService.deleteEvent(event.id);
        if (this.selectedEventId === event.id) this.selectedEventId = null;
        this.manageSuccess = 'Election deleted.';
        this.actionConfirm = null;
      },
    };
  }

  getTotalCandidates(event: VotingEvent): number {
    return event.positions.reduce((sum, p) => sum + p.candidates.length, 0);
  }

  getFlatCandidateRows(event: VotingEvent): {
    organization: string;
    name: string;
    position: string;
    platform?: string;
    studentId?: string;
  }[] {
    const orgName = this.getOrgName(event.organizationId);
    const rows: {
      organization: string;
      name: string;
      position: string;
      platform?: string;
      studentId?: string;
    }[] = [];

    for (const position of event.positions) {
      for (const candidate of position.candidates) {
        rows.push({
          organization: orgName,
          name: candidate.name,
          position: position.title,
          platform: candidate.platform ?? candidate.bio,
          studentId: candidate.studentId,
        });
      }
    }

    return rows.sort(
      (a, b) =>
        a.position.localeCompare(b.position) ||
        a.name.localeCompare(b.name)
    );
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '—';
    return new Date(`${dateStr}T12:00:00`).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  formatDateTime(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  statusClass(status: VotingEventStatus): string {
    return `voting-status voting-status--${status}`;
  }

  adminStatusClass(event: VotingEvent): string {
    const adminStatus = this.votingService.getAdminElectionStatus(event);
    return `voting-admin-status voting-admin-status--${adminStatus.toLowerCase()}`;
  }

  ballotCount(eventId: number): number {
    return this.votingService.getTotalBallots(eventId);
  }

  closeActionConfirm(): void {
    this.actionConfirm = null;
  }

  runActionConfirm(): void {
    this.actionConfirm?.run();
  }

  getCandidateForm(positionId: number): CandidateFormData {
    if (!this.candidateForms[positionId]) {
      this.initCandidateFormState(positionId, true);
    }
    return this.candidateForms[positionId];
  }

  openQuickSlatePicker(): void {
    this.excelImportMode = 'quick';
  }

  openPartyListPicker(): void {
    this.excelImportMode = 'event';
  }

  closeExcelImportModal(): void {
    this.excelImportMode = null;
  }

  confirmExcelImport(): void {
    const mode = this.excelImportMode;
    this.excelImportMode = null;
    if (mode === 'quick') {
      this.quickSlateInputRef?.nativeElement?.click();
    } else if (mode === 'event') {
      this.partyListInputRef?.nativeElement?.click();
    }
  }

  closeExcelImportFailure(): void {
    this.excelImportFailure = null;
  }

  private showExcelImportFailure(fileName: string, errors: string[]): void {
    this.excelImportFailure = {
      fileName,
      errors: errors.length ? errors : ['Invalid Excel file format.'],
    };
  }

  async onQuickSlateSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    this.quickSlateError = null;
    this.quickSlateWarnings = [];
    this.quickSlateSummary = null;
    this.quickSlateValidationStatus = 'idle';
    this.quickSlateValidationErrors = [];
    this.manageError = null;

    if (!file) return;

    this.quickSlateUploading = true;
    this.quickSlateValidationStatus = 'validating';
    try {
      const validation = await this.votingService.validateVotingExcelFile(file);
      if (!validation.valid) {
        this.quickSlateValidationStatus = 'invalid';
        this.quickSlateValidationErrors = validation.errors;
        this.quickSlateError = validation.errors.join(' ') || 'Invalid Excel file format.';
        this.showExcelImportFailure(file.name, validation.errors);
        return;
      }

      this.quickSlateValidationStatus = 'valid';
      const result = await this.votingService.importFullSlateFromExcel(file);
      this.quickSlateWarnings = result.warnings;

      if (!result.success) {
        this.quickSlateValidationStatus = 'invalid';
        this.quickSlateError = result.errors.join(' ') || 'Could not import Excel file.';
        this.showExcelImportFailure(file.name, result.errors);
        return;
      }

      const parts = [
        `Created ${result.electionsCreated} election(s)`,
        `${result.candidatesAdded} candidate(s)`,
      ];
      if (result.orgsCreated > 0) {
        parts.push(`${result.orgsCreated} new organization(s)`);
      }
      if (result.rowsSkipped > 0) {
        parts.push(`${result.rowsSkipped} row(s) skipped`);
      }

      this.quickSlateSummary = parts.join(' · ') + '. Review dates, then publish.';
      this.manageSuccess = this.quickSlateSummary;

      if (result.createdEventIds.length === 1) {
        this.selectEvent(result.createdEventIds[0]);
      } else if (result.createdEventIds.length > 1) {
        this.orgFilter = '';
        this.adminStatusFilter = 'all';
      }
    } finally {
      this.quickSlateUploading = false;
    }
  }

  async onPartyListSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    this.partyListImportError = null;
    this.partyListImportWarnings = [];
    this.partyListImportSummary = null;
    this.partyListValidationStatus = 'idle';
    this.partyListValidationErrors = [];
    this.partyListValidationMeta = null;

    if (!file || !this.selectedEventId) return;

    this.partyListUploading = true;
    this.partyListValidationStatus = 'validating';
    try {
      const validation = await this.votingService.validateVotingExcelFile(file);
      this.partyListValidationMeta = {
        candidates: validation.candidateCount,
        organizations: validation.organizationCount,
        voters: validation.eligibleVoterCount,
      };

      if (!validation.valid) {
        this.partyListValidationStatus = 'invalid';
        this.partyListValidationErrors = validation.errors;
        this.partyListImportError = validation.errors.join(' ') || 'Invalid Excel file format.';
        this.showExcelImportFailure(file.name, validation.errors);
        return;
      }

      this.partyListValidationStatus = 'valid';
      const result = await this.votingService.importPartyListFromExcel(this.selectedEventId, file);
      this.partyListImportWarnings = result.warnings;

      if (!result.success) {
        this.partyListValidationStatus = 'invalid';
        this.partyListImportError = result.errors.join(' ') || 'Excel import failed.';
        this.showExcelImportFailure(file.name, result.errors);
        return;
      }

      this.selectEvent(this.selectedEventId);
      this.partyListImportSummary = `Imported ${result.candidatesAdded} candidate(s) across ${result.positionsCreated} position(s).`;
      if (result.rowsSkipped > 0) {
        this.partyListImportSummary += ` ${result.rowsSkipped} row(s) skipped.`;
      }
      this.manageSuccess = this.partyListImportSummary;
    } finally {
      this.partyListUploading = false;
    }
  }

  openHistoryDetail(record: ElectionHistoryRecord): void {
    this.historyDetail = record;
  }

  closeHistoryDetail(): void {
    this.historyDetail = null;
  }

  openQrModal(eventId: number): void {
    const event = this.votingService.getById(eventId);
    if (!event?.published) return;
    this.qrModalEvent = { id: eventId, title: event.title };
    this.qrCodeDataUrl = '';
    this.generateQrCode(eventId);
  }

  closeQrModal(): void {
    this.qrModalEvent = null;
    this.qrCodeDataUrl = '';
  }

  downloadQr(): void {
    if (!this.qrCodeDataUrl || !this.qrModalEvent) return;
    const link = document.createElement('a');
    link.href = this.qrCodeDataUrl;
    const title = this.qrModalEvent.title.replace(/[^\w\s-]/g, '').trim() || 'election';
    link.download = `trackit-vote-${title}.png`;
    link.click();
  }

  async shareQr(): Promise<void> {
    if (!this.qrCodeDataUrl || !this.qrModalEvent) return;
    try {
      const response = await fetch(this.qrCodeDataUrl);
      const blob = await response.blob();
      const file = new File([blob], `trackit-vote-${this.qrModalEvent.id}.png`, { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: this.qrModalEvent.title,
          text: 'Scan to vote in this election.',
          files: [file],
        });
        return;
      }
    } catch {
      // fall through to download
    }
    this.downloadQr();
  }

  get studentPortalAvailability() {
    if (!this.studentPortalEvent) {
      return { canVote: false, label: 'Closed' as const, message: 'Election unavailable.' };
    }
    return this.votingService.getStudentVotingAvailability(this.studentPortalEvent);
  }

  readonly studentWizardSteps: { step: StudentVoteStep; label: string; number: number }[] = [
    { step: 'welcome', label: 'Start', number: 1 },
    { step: 'selfie', label: 'Verify', number: 2 },
    { step: 'vote', label: 'Ballot', number: 3 },
    { step: 'review', label: 'Confirm', number: 4 },
  ];

  get studentShowWizard(): boolean {
    return !['welcome', 'success', 'already-voted', 'unavailable'].includes(this.studentStep);
  }

  get studentProgressPercent(): number {
    if (this.studentStep === 'success' || this.studentStep === 'already-voted') return 100;
    const order = this.studentWizardSteps.map((s) => s.step);
    const index = order.indexOf(this.studentStep);
    if (index < 0) return 0;
    return Math.round(((index + 1) / order.length) * 100);
  }

  get studentBallotProgress(): { filled: number; total: number } {
    if (!this.studentPortalEvent) return { filled: 0, total: 0 };
    const total = this.studentPortalEvent.positions.length;
    const filled = this.studentPortalEvent.positions.filter((p) => this.studentSelections[p.id]).length;
    return { filled, total };
  }

  get studentAllPositionsSelected(): boolean {
    const { filled, total } = this.studentBallotProgress;
    return total > 0 && filled === total;
  }

  get publishChecklistProgress(): number {
    const reqs = this.publishRequirements;
    if (!reqs.length) return 0;
    return Math.round((reqs.filter((r) => r.met).length / reqs.length) * 100);
  }

  studentWizardStepState(step: StudentVoteStep): 'upcoming' | 'active' | 'done' {
    const order = this.studentWizardSteps.map((s) => s.step);
    const currentIndex = order.indexOf(this.studentStep);
    const stepIndex = order.indexOf(step);
    if (stepIndex < 0) return 'upcoming';
    if (this.studentStep === step) return 'active';
    if (currentIndex > stepIndex) return 'done';
    return 'upcoming';
  }

  goToStudentLogin(): void {
    if (!this.studentPortalEventId) return;
    const returnUrl = this.votingService.buildStudentPortalUrl(this.studentPortalEventId) ||
      `/voting?eventId=${this.studentPortalEventId}&token=${encodeURIComponent(this.studentPortalToken)}`;
    this.router.navigate(['/login'], { queryParams: { returnUrl } });
  }

  studentLogout(): void {
    this.studentAuth.clearCurrentStudent();
    this.goToStudentLogin();
  }

  beginStudentVoting(): void {
    this.studentSubmitError = null;
    if (!this.studentPortalEvent) return;

    const verification = this.votingService.verifyVoterStudentId(
      this.studentId,
      this.studentPortalEvent.id
    );
    if (!verification.valid) {
      this.studentPortalError = verification.error ?? 'You are not eligible to vote in this election.';
      this.studentStep = 'unavailable';
      return;
    }

    const availability = this.studentPortalAvailability;
    if (!availability.canVote) {
      this.studentStep = 'unavailable';
      return;
    }

    if (this.votingService.hasStudentVoted(this.studentPortalEvent.id, this.studentId)) {
      this.studentExistingBallot =
        this.votingService.getBallotForStudent(this.studentPortalEvent.id, this.studentId) ?? null;
      this.studentStep = 'already-voted';
      return;
    }

    this.studentSelections = {};
    this.studentSelfiePreview = '';
    this.studentStep = 'selfie';
  }

  openStudentSelfieCapture(): void {
    this.studentSelfieInputRef?.nativeElement?.click();
  }

  onStudentSelfieSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.studentSubmitError = 'Please select an image file.';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.studentSelfiePreview = String(reader.result ?? '');
      this.studentSubmitError = null;
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  proceedStudentToBallot(): void {
    this.studentSubmitError = null;
    if (!this.studentSelfiePreview) {
      this.studentSubmitError = 'Take a verification selfie before accessing the ballot.';
      return;
    }
    this.studentStep = 'vote';
  }

  proceedStudentToReview(): void {
    this.studentSubmitError = null;
    const event = this.studentPortalEvent;
    if (!event) return;

    for (const position of event.positions) {
      if (!this.studentSelections[position.id]) {
        this.studentSubmitError = `Please select one candidate for ${position.title}.`;
        return;
      }
    }
    this.studentStep = 'review';
  }

  studentCandidateName(positionId: number, candidateId: number): string {
    const position = this.studentPortalEvent?.positions.find((p) => p.id === positionId);
    return position?.candidates.find((c) => c.id === candidateId)?.name ?? '—';
  }

  studentCandidateParty(positionId: number, candidateId: number): string | undefined {
    const position = this.studentPortalEvent?.positions.find((p) => p.id === positionId);
    return position?.candidates.find((c) => c.id === candidateId)?.partyName;
  }

  submitStudentVote(): void {
    this.studentSubmitError = null;
    if (!this.studentPortalEventId || !this.studentSelfiePreview) return;

    const result = this.votingService.castVote({
      votingEventId: this.studentPortalEventId,
      studentId: this.studentId,
      studentName: this.studentName,
      selections: this.studentSelections,
      selfieDataUrl: this.studentSelfiePreview,
    });

    if (!result.success) {
      this.studentSubmitError = result.error ?? 'Could not submit your vote.';
      if (result.error?.toLowerCase().includes('already voted')) {
        this.studentExistingBallot =
          this.votingService.getBallotForStudent(this.studentPortalEventId, this.studentId) ?? null;
        this.studentStep = 'already-voted';
      }
      return;
    }

    this.studentStep = 'success';
  }

  studentBackToSelfie(): void {
    this.studentStep = 'selfie';
  }

  studentBackToBallot(): void {
    this.studentStep = 'vote';
  }

  private initStudentPortal(eventId: number, token: string): void {
    this.isStudentPortal = true;
    this.studentPortalEventId = eventId;
    this.studentPortalToken = token;
    this.themeService.applyStudentLoginTheme();

    const resolved = this.votingService.resolveStudentPortalEvent(eventId, token);
    if (!resolved.valid || !resolved.event) {
      this.studentPortalError = resolved.error ?? 'Invalid voting link.';
      this.studentStep = 'unavailable';
      return;
    }

    this.studentPortalEvent = resolved.event;
    this.sub = this.votingService.votingChanged$.subscribe(() => this.refreshStudentPortalState());

    if (!this.studentAuth.getCurrentStudentId()) {
      this.goToStudentLogin();
      return;
    }

    this.loadStudentSession();
    this.refreshStudentPortalState();
  }

  private loadStudentSession(): void {
    this.studentId = this.studentAuth.getCurrentStudentId() ?? '';
    this.studentName = this.studentAuth.getCurrentStudentDisplayName() || this.studentId;
  }

  private refreshStudentPortalState(): void {
    if (!this.studentPortalEventId) return;

    const event = this.votingService.getById(this.studentPortalEventId);
    if (!event) {
      this.studentPortalError = 'Voting event not found.';
      this.studentStep = 'unavailable';
      return;
    }

    this.studentPortalEvent = event;
    const eligibility = this.votingService.verifyVoterStudentId(this.studentId, event.id);
    if (!eligibility.valid) {
      this.studentPortalError = eligibility.error ?? 'You are not eligible to vote in this election.';
      this.studentStep = 'unavailable';
      return;
    }

    const availability = this.votingService.getStudentVotingAvailability(event);

    if (!availability.canVote) {
      this.studentStep = 'unavailable';
      return;
    }

    if (this.votingService.hasStudentVoted(event.id, this.studentId)) {
      this.studentExistingBallot =
        this.votingService.getBallotForStudent(event.id, this.studentId) ?? null;
      if (this.studentStep !== 'success') {
        this.studentStep = 'already-voted';
      }
      return;
    }

    if (this.studentStep === 'unavailable' || this.studentStep === 'already-voted') {
      this.studentStep = 'welcome';
    }
  }

  private generateQrCode(eventId: number): void {
    const payload = this.votingService.buildStudentPortalUrl(eventId);
    if (!payload) {
      this.qrCodeDataUrl = '';
      return;
    }

    import('qrcode')
      .then((mod) => {
        const QRCode = mod.default ?? mod;
        return QRCode.toDataURL(payload, { width: 280, margin: 2 });
      })
      .then((url: string) => {
        this.qrCodeDataUrl = url;
      })
      .catch(() => {
        this.qrCodeDataUrl = '';
      });
  }

  private toDateInput(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}
