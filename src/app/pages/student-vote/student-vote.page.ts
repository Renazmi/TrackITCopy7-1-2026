import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline,
  cameraOutline,
  checkmarkCircleOutline,
  checkboxOutline,
  chevronForwardOutline,
  closeCircleOutline,
  idCardOutline,
  informationCircleOutline,
  logOutOutline,
  shieldCheckmarkOutline,
  timeOutline,
} from 'ionicons/icons';
import { Subscription } from 'rxjs';
import { StudentAuthService } from '../../services/student-auth.service';
import { OrganizationsService } from '../../services/organizations.service';
import { ThemeService } from '../../services/theme.service';
import {
  VoteBallot,
  VotingEvent,
  VotingService,
} from '../../services/voting.service';
import { StudentTopNavComponent } from '../../components/student-top-nav/student-top-nav.component';
import { ModuleUnderDevelopmentComponent } from '../../components/module-under-development/module-under-development.component';
import {
  isVotingModuleEnabled,
  VOTING_MODULE_DISABLED_MESSAGE,
} from '../../config/module-flags';

type VoteStep = 'elections' | 'verify' | 'vote' | 'selfie' | 'review' | 'success' | 'already-voted';

interface VoteWizardStep {
  id: VoteStep;
  label: string;
  number: number;
}

@Component({
  selector: 'app-student-vote',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonContent,
    IonIcon,
    RouterLink,
    StudentTopNavComponent,
    ModuleUnderDevelopmentComponent,
  ],
  templateUrl: './student-vote.page.html',
  styleUrls: ['./student-vote.page.scss'],
})
export class StudentVotePage implements OnInit, OnDestroy {
  readonly votingModuleEnabled = isVotingModuleEnabled();
  readonly votingDisabledMessage = VOTING_MODULE_DISABLED_MESSAGE;

  readonly wizardSteps: VoteWizardStep[] = [
    { id: 'verify', label: 'Verify ID', number: 1 },
    { id: 'vote', label: 'Ballot', number: 2 },
    { id: 'selfie', label: 'Selfie', number: 3 },
    { id: 'review', label: 'Confirm', number: 4 },
  ];

  @ViewChild('selfieInput') selfieInputRef?: ElementRef<HTMLInputElement>;

  step: VoteStep = 'elections';
  selectedEventId: number | null = null;
  studentId = '';
  studentName = '';
  verifyError: string | null = null;
  submitError: string | null = null;
  selections: Record<number, number> = {};
  selfiePreview = '';
  existingBallot: VoteBallot | null = null;

  private sub?: Subscription;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    public votingService: VotingService,
    public organizationsService: OrganizationsService,
    private studentAuth: StudentAuthService,
    private themeService: ThemeService
  ) {
    addIcons({
      arrowBackOutline,
      cameraOutline,
      checkmarkCircleOutline,
      checkboxOutline,
      chevronForwardOutline,
      closeCircleOutline,
      idCardOutline,
      informationCircleOutline,
      logOutOutline,
      shieldCheckmarkOutline,
      timeOutline,
    });
  }

  ngOnInit(): void {
    this.themeService.applyForCurrentUser();

    if (!this.studentAuth.getCurrentStudentId()) {
      this.router.navigate(['/'], { queryParams: { returnUrl: '/vote' } });
      return;
    }

    this.studentId = this.studentAuth.getCurrentStudentId() ?? '';
    this.studentName = this.studentAuth.getCurrentStudentDisplayName() || this.studentId;

    this.sub = this.votingService.votingChanged$.subscribe(() => this.refreshElectionState());

    const eventId = Number(this.route.snapshot.queryParamMap.get('eventId'));
    if (eventId && this.votingService.getById(eventId)?.status === 'active') {
      this.openElection(eventId);
    }
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  get activeElections(): VotingEvent[] {
    return this.votingService.getActivePublishedEvents();
  }

  get selectedEvent(): VotingEvent | undefined {
    return this.selectedEventId != null ? this.votingService.getById(this.selectedEventId) : undefined;
  }

  get showWizard(): boolean {
    return !['elections', 'success', 'already-voted'].includes(this.step);
  }

  get progressPercent(): number {
    if (this.step === 'success' || this.step === 'already-voted') return 100;
    const index = this.wizardSteps.findIndex((s) => s.id === this.step);
    if (index < 0) return 0;
    return Math.round(((index + 1) / this.wizardSteps.length) * 100);
  }

  get ballotProgress(): { filled: number; total: number } {
    const event = this.selectedEvent;
    if (!event) return { filled: 0, total: 0 };
    const total = event.positions.length;
    const filled = event.positions.filter((p) => this.selections[p.id]).length;
    return { filled, total };
  }

  get allPositionsSelected(): boolean {
    const { filled, total } = this.ballotProgress;
    return total > 0 && filled === total;
  }

  wizardStepState(stepId: VoteStep): 'upcoming' | 'active' | 'done' {
    const order = this.wizardSteps.map((s) => s.id);
    const currentIndex = order.indexOf(this.step);
    const stepIndex = order.indexOf(stepId);
    if (stepIndex < 0) return 'upcoming';
    if (this.step === stepId) return 'active';
    if (currentIndex > stepIndex) return 'done';
    return 'upcoming';
  }

  getOrgName(orgId: number): string {
    return this.organizationsService.getById(orgId)?.name ?? 'Organization';
  }

  hasVoted(eventId: number): boolean {
    return this.votingService.hasStudentVoted(eventId, this.studentId);
  }

  getBallotFor(eventId: number): VoteBallot | undefined {
    return this.votingService.getBallotForStudent(eventId, this.studentId);
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  formatRange(startsAt: string, endsAt: string): string {
    const opts = { year: 'numeric', month: 'short', day: 'numeric' } as const;
    const start = new Date(`${startsAt}T00:00:00`).toLocaleDateString(undefined, opts);
    const end = new Date(`${endsAt}T23:59:59`).toLocaleDateString(undefined, opts);
    return `${start} – ${end}`;
  }

  openElection(eventId: number): void {
    this.selectedEventId = eventId;
    this.verifyError = null;
    this.submitError = null;
    this.selections = {};
    this.selfiePreview = '';
    this.existingBallot = this.getBallotFor(eventId) ?? null;

    if (this.hasVoted(eventId)) {
      this.step = 'already-voted';
      return;
    }

    this.step = 'verify';
  }

  backToElections(): void {
    this.selectedEventId = null;
    this.step = 'elections';
    this.verifyError = null;
    this.submitError = null;
    this.existingBallot = null;
  }

  verifyStudent(): void {
    this.verifyError = null;
    const event = this.selectedEvent;
    if (!event) {
      this.verifyError = 'Select an active election.';
      return;
    }

    const entered = this.studentAuth.normalizeStudentId(this.studentId);
    const sessionId = this.studentAuth.normalizeStudentId(
      this.studentAuth.getCurrentStudentId() ?? ''
    );

    if (entered !== sessionId) {
      this.verifyError = 'Student ID must match your logged-in account.';
      return;
    }

    const verification = this.votingService.verifyVoterStudentId(entered, event.id);
    if (!verification.valid) {
      this.verifyError = verification.error ?? 'Invalid Student ID.';
      return;
    }

    if (this.votingService.hasStudentVoted(event.id, entered)) {
      this.existingBallot = this.getBallotFor(event.id) ?? null;
      this.step = 'already-voted';
      return;
    }

    this.studentName = verification.name ?? this.studentId;
    this.selections = {};
    this.step = 'vote';
  }

  proceedToSelfie(): void {
    this.submitError = null;
    const event = this.selectedEvent;
    if (!event) return;

    for (const position of event.positions) {
      if (!this.selections[position.id]) {
        this.submitError = `Please select one candidate for ${position.title}.`;
        return;
      }
    }
    this.step = 'selfie';
  }

  openSelfieCapture(): void {
    this.selfieInputRef?.nativeElement?.click();
  }

  onSelfieSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.submitError = 'Please select an image file.';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.selfiePreview = String(reader.result ?? '');
      this.submitError = null;
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  proceedToReview(): void {
    this.submitError = null;
    if (!this.selfiePreview) {
      this.submitError = 'Take a verification selfie before continuing.';
      return;
    }
    this.step = 'review';
  }

  goBackFromReview(): void {
    this.step = 'selfie';
  }

  goBackFromSelfie(): void {
    this.step = 'vote';
  }

  goBackFromVote(): void {
    this.step = 'verify';
  }

  candidateName(positionId: number, candidateId: number): string {
    const position = this.selectedEvent?.positions.find((p) => p.id === positionId);
    return position?.candidates.find((c) => c.id === candidateId)?.name ?? '—';
  }

  candidateParty(positionId: number, candidateId: number): string | undefined {
    const position = this.selectedEvent?.positions.find((p) => p.id === positionId);
    return position?.candidates.find((c) => c.id === candidateId)?.partyName;
  }

  submitVote(): void {
    this.submitError = null;
    if (!this.selectedEventId || !this.selfiePreview) return;

    const result = this.votingService.castVote({
      votingEventId: this.selectedEventId,
      studentId: this.studentId,
      studentName: this.studentName,
      selections: this.selections,
      selfieDataUrl: this.selfiePreview,
    });

    if (!result.success) {
      this.submitError = result.error ?? 'Could not submit your vote.';
      return;
    }

    this.step = 'success';
  }

  voteAnother(): void {
    this.backToElections();
  }

  private refreshElectionState(): void {
    if (this.selectedEventId && this.hasVoted(this.selectedEventId) && this.step !== 'success') {
      this.existingBallot = this.getBallotFor(this.selectedEventId) ?? null;
      if (this.step !== 'already-voted') {
        this.step = 'already-voted';
      }
    }
  }
}
