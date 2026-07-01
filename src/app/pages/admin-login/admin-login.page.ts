import { Component, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminAuthService } from '../../services/admin-auth.service';
import { OfficersService } from '../../services/officers.service';
import { ThemeService } from '../../services/theme.service';
import { SectionsService } from '../../services/sections.service';
import { StudentAccount, StudentAuthService } from '../../services/student-auth.service';
import { AuthLegalFooterComponent } from '../../components/auth-legal-footer/auth-legal-footer.component';
import { addIcons } from 'ionicons';
import {
  personOutline,
  personAddOutline,
  lockClosedOutline,
  closeOutline,
  callOutline,
} from 'ionicons/icons';

type RegisterStep = 'enter-id' | 'confirm-id' | 'complete-registration';
type AdminLoginStep = 'identifier' | 'password';
type RecoveryStep = 'identify' | 'verify' | 'reset' | 'done';
type LoginAccountKind = 'staff' | 'student';
type RecoveryAudience = 'staff' | 'student';

@Component({
  selector: 'app-admin-login',
  templateUrl: './admin-login.page.html',
  styleUrls: ['./admin-login.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule, ReactiveFormsModule, AuthLegalFooterComponent]
})
export class AdminLoginPage implements OnInit {
  adminLoginForm!: FormGroup;
  adminRegisterForm!: FormGroup;
  isRegisterMode = false;
  loginPanelAnimate = true;
  registerPanelAnimate = false;
  showPassword = false;
  showRegisterPassword = false;
  loginStep: AdminLoginStep = 'identifier';
  verifiedLoginId = '';
  loginAccountKind: LoginAccountKind = 'staff';
  emailChecking = false;
  loginError: string | null = null;
  registerError: string | null = null;
  registerSuccess: string | null = null;

  showStudentProfileCompletion = false;
  pendingStudent: StudentAccount | null = null;
  completeGmail = '';
  completePhone = '';
  completeError: string | null = null;
  returnUrl: string | null = null;

  registerStep: RegisterStep = 'enter-id';
  resolvedStudentName = '';
  studentIdLookupError = '';

  showForgotPassword = false;
  recoveryAudience: RecoveryAudience = 'staff';
  recoveryStep: RecoveryStep = 'identify';
  recoveryStudentId = '';
  recoveryMaskedGmail = '';
  recoveryEmailOrUserOrPhone = '';
  recoveryContact = '';
  recoveryNewPassword = '';
  recoveryConfirmPassword = '';
  recoveryShowNewPassword = false;
  recoveryShowConfirmPassword = false;
  recoveryAccountEmail = '';
  recoveryDisplayName = '';
  recoveryMaskedPhone = '';
  recoveryMaskedSecondaryPhone = '';
  recoveryError: string | null = null;
  recoverySuccess: string | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    public adminAuth: AdminAuthService,
    private officersService: OfficersService,
    private sectionsService: SectionsService,
    private studentAuth: StudentAuthService,
    private themeService: ThemeService
  ) {
    addIcons({
      personOutline,
      personAddOutline,
      lockClosedOutline,
      closeOutline,
      callOutline,
    });
  }

  ngOnInit() {
    this.themeService.applyLoginTheme();
    this.adminLoginForm = this.fb.group({
      loginId: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      rememberMe: [true],
    });

    const gmailOnly = (control: AbstractControl): ValidationErrors | null => {
      const v = String(control.value ?? '').trim();
      if (!v) return null;
      const ok = /^[^\s@]+@gmail\.com$/i.test(v);
      return ok ? null : { gmailOnly: true };
    };

    this.adminRegisterForm = this.fb.group(
      {
        studentId: ['', [Validators.required]],
        fullName: [{ value: '', disabled: true }, [Validators.required, Validators.minLength(2)]],
        password: [{ value: '', disabled: true }, [Validators.required, Validators.minLength(8)]],
        confirmPassword: [{ value: '', disabled: true }, [Validators.required, Validators.minLength(8)]],
        phone: [{ value: '', disabled: true }, [Validators.required, Validators.pattern(/^(\+63|0)?9\d{9}$/)]],
        gmail: [{ value: '', disabled: true }, [Validators.required, Validators.email, gmailOnly]],
      },
      { validators: this.passwordsMatchValidator }
    );

    const pending = this.studentAuth.getPendingProfileStudent();
    if (pending) {
      this.isRegisterMode = false;
      this.openStudentProfileCompletion(pending);
    }

    this.route.queryParamMap.subscribe((params) => {
      const returnUrl = params.get('returnUrl');
      if (returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')) {
        this.returnUrl = returnUrl;
      }
    });
  }

  get needsGmail(): boolean {
    return !this.pendingStudent?.gmail?.trim();
  }

  get needsPhone(): boolean {
    return !this.pendingStudent?.phone?.trim();
  }

  private passwordsMatchValidator(group: AbstractControl): ValidationErrors | null {
    const password = String(group.get('password')?.value ?? '');
    const confirm = String(group.get('confirmPassword')?.value ?? '');
    if (!password || !confirm) return null;
    return password === confirm ? null : { passwordMismatch: true };
  }

  get loginIdControl() {
    return this.adminLoginForm.get('loginId')!;
  }

  get passwordControl() {
    return this.adminLoginForm.get('password')!;
  }

  get logoPath(): string {
    return this.themeService.logoPath;
  }

  get studentIdControl() {
    return this.adminRegisterForm.get('studentId')!;
  }

  get fullNameControl() {
    return this.adminRegisterForm.get('fullName')!;
  }

  get registerPasswordControl() {
    return this.adminRegisterForm.get('password')!;
  }

  get registerConfirmPasswordControl() {
    return this.adminRegisterForm.get('confirmPassword')!;
  }

  get phoneControl() {
    return this.adminRegisterForm.get('phone')!;
  }

  get registerEmailControl() {
    return this.adminRegisterForm.get('gmail')!;
  }

  get passwordsMismatch(): boolean {
    return (
      this.adminRegisterForm.hasError('passwordMismatch') &&
      (this.registerConfirmPasswordControl.touched || this.registerPasswordControl.touched)
    );
  }

  showLogin() {
    this.isRegisterMode = false;
    this.registerError = null;
    this.registerSuccess = null;
    this.resetAdminLoginFlow();
    this.resetStudentSignupFlow();
    this.replayPanelAnimation('login');
  }

  showRegister() {
    this.isRegisterMode = true;
    this.loginError = null;
    this.resetStudentSignupFlow();
    this.replayPanelAnimation('register');
  }

  private replayPanelAnimation(panel: 'login' | 'register') {
    if (panel === 'login') {
      this.loginPanelAnimate = false;
      requestAnimationFrame(() => {
        this.loginPanelAnimate = true;
      });
      return;
    }
    this.registerPanelAnimate = false;
    requestAnimationFrame(() => {
      this.registerPanelAnimate = true;
    });
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  toggleRegisterPassword() {
    this.showRegisterPassword = !this.showRegisterPassword;
  }

  private setRegistrationFieldsEnabled(enabled: boolean): void {
    const ctrls = ['fullName', 'password', 'confirmPassword', 'phone', 'gmail'] as const;
    for (const key of ctrls) {
      const control = this.adminRegisterForm.get(key);
      if (!control) continue;
      if (enabled) {
        control.enable({ emitEvent: false });
      } else {
        control.disable({ emitEvent: false });
      }
    }
  }

  private resetStudentSignupFlow(): void {
    this.registerStep = 'enter-id';
    this.resolvedStudentName = '';
    this.studentIdLookupError = '';
    this.registerError = null;
    this.registerSuccess = null;

    this.adminRegisterForm.reset({
      studentId: '',
      fullName: '',
      password: '',
      confirmPassword: '',
      phone: '',
      gmail: '',
    });

    this.studentIdControl.enable({ emitEvent: false });
    this.setRegistrationFieldsEnabled(false);
  }

  verifyStudentId(): void {
    this.registerError = null;
    this.registerSuccess = null;
    this.studentIdLookupError = '';

    const studentId = String(this.studentIdControl.value ?? '').trim();
    if (!studentId) {
      this.studentIdControl.markAsTouched();
      this.studentIdLookupError = 'Enter your Student ID.';
      return;
    }

    if (this.studentAuth.hasRegisteredAccount(studentId)) {
      this.registerStep = 'enter-id';
      this.resolvedStudentName = '';
      this.studentIdLookupError = 'This Student ID already has a TrackIT account. Please log in instead.';
      this.setRegistrationFieldsEnabled(false);
      return;
    }

    const enrolledStudent = this.sectionsService.findStudentById(studentId);
    if (!enrolledStudent) {
      this.registerStep = 'enter-id';
      this.resolvedStudentName = '';
      this.studentIdLookupError = 'Student ID not found in the system.';
      this.setRegistrationFieldsEnabled(false);
      return;
    }

    this.resolvedStudentName = enrolledStudent.name;
    this.registerStep = 'confirm-id';
    this.studentIdLookupError = '';
    this.setRegistrationFieldsEnabled(false);
  }

  continueStudentIdConfirmation(): void {
    this.registerStep = 'complete-registration';
    this.registerError = null;
    this.studentIdControl.disable({ emitEvent: false });
    this.setRegistrationFieldsEnabled(true);
    this.fullNameControl.setValue(this.resolvedStudentName, { emitEvent: false });
  }

  cancelStudentIdConfirmation(): void {
    this.registerStep = 'enter-id';
    this.resolvedStudentName = '';
    this.studentIdLookupError = '';
    this.studentIdControl.enable({ emitEvent: false });
    this.setRegistrationFieldsEnabled(false);
    this.adminRegisterForm.patchValue({
      fullName: '',
      password: '',
      confirmPassword: '',
      phone: '',
      gmail: '',
    });
  }

  private resetAdminLoginFlow(): void {
    this.loginStep = 'identifier';
    this.verifiedLoginId = '';
    this.loginAccountKind = 'staff';
    this.emailChecking = false;
    this.loginError = null;
    this.showPassword = false;
    this.showStudentProfileCompletion = false;
    this.pendingStudent = null;
    this.completeError = null;
    this.adminLoginForm.patchValue({ loginId: '', password: '' });
    this.loginIdControl.markAsUntouched();
    this.passwordControl.markAsUntouched();
  }

  async onVerifyLoginIdentifier(): Promise<void> {
    this.loginError = null;

    if (this.loginIdControl.invalid) {
      this.loginIdControl.markAsTouched();
      return;
    }

    const raw = String(this.loginIdControl.value ?? '').trim();
    this.emailChecking = true;

    try {
      if (!raw.includes('@')) {
        const studentId = this.studentAuth.normalizeStudentId(raw);
        if (this.studentAuth.hasRegisteredAccount(studentId)) {
          this.verifiedLoginId = studentId;
          this.loginAccountKind = 'student';
          this.loginStep = 'password';
          this.passwordControl.setValue('');
          this.passwordControl.markAsUntouched();
          return;
        }
        this.loginError = 'No account found for this Student ID.';
        return;
      }

      const emailStr = raw.toLowerCase();
      const student = this.studentAuth.findRegisteredStudentByGmail(emailStr);
      if (student) {
        this.verifiedLoginId = emailStr;
        this.loginAccountKind = 'student';
        this.loginStep = 'password';
        this.passwordControl.setValue('');
        this.passwordControl.markAsUntouched();
        return;
      }

      const result = await this.adminAuth.verifyAdminEmailExists(emailStr);
      const officerAccount = this.officersService.isRegisteredOfficerEmail(emailStr);
      if (!result.exists && !officerAccount) {
        this.loginError = result.error ?? 'No account found for this email.';
        return;
      }

      this.verifiedLoginId = emailStr;
      this.loginAccountKind = 'staff';
      this.loginStep = 'password';
      this.passwordControl.setValue('');
      this.passwordControl.markAsUntouched();
    } finally {
      this.emailChecking = false;
    }
  }

  backToLoginIdentifier(): void {
    const previousId = this.verifiedLoginId || String(this.loginIdControl.value ?? '').trim();
    this.loginStep = 'identifier';
    this.verifiedLoginId = '';
    this.loginAccountKind = 'staff';
    this.loginError = null;
    this.showPassword = false;
    this.passwordControl.setValue('');
    this.passwordControl.markAsUntouched();
    if (previousId) {
      this.loginIdControl.setValue(previousId);
    }
  }

  onLoginFormSubmit(): void {
    if (this.showStudentProfileCompletion) {
      this.onCompleteStudentProfile();
      return;
    }

    if (this.loginStep === 'identifier') {
      void this.onVerifyLoginIdentifier();
      return;
    }
    this.onSubmit();
  }

  onSubmit() {
    if (this.loginStep !== 'password') {
      return;
    }

    if (this.passwordControl.invalid) {
      this.passwordControl.markAsTouched();
      return;
    }

    const password = String(this.passwordControl.value ?? '');

    if (this.loginAccountKind === 'student') {
      const student = this.studentAuth.verifyStudentLogin(this.verifiedLoginId, password);
      if (!student) {
        this.loginError = 'Invalid username or password.';
        return;
      }
      if (this.studentAuth.needsProfileCompletion(student)) {
        this.openStudentProfileCompletion(student);
        return;
      }
      this.finishStudentLogin(student);
      return;
    }

    const emailStr = this.verifiedLoginId;

    if (emailStr === this.adminAuth.getLoginUsername().toLowerCase() && this.adminAuth.verifyAdminPassword(password)) {
      this.officersService.clearCurrentOfficer();
      this.studentAuth.clearCurrentStudent();
      this.adminAuth.setCurrentUser('main');
      this.themeService.applyForCurrentUser();
      this.loginError = null;
      this.router.navigate(['/dashboard']);
      return;
    }
    const coAdmin = this.adminAuth.verifyCoAdmin(emailStr, password);
    if (coAdmin) {
      this.officersService.clearCurrentOfficer();
      this.studentAuth.clearCurrentStudent();
      this.adminAuth.setCurrentUser({ email: coAdmin.email, displayName: coAdmin.displayName });
      this.themeService.applyForCurrentUser();
      this.loginError = null;
      this.router.navigate(['/dashboard']);
      return;
    }
    const officer = this.officersService.verifyOfficerLogin(emailStr, password);
    if (officer) {
      this.adminAuth.clearCurrentUser();
      this.studentAuth.clearCurrentStudent();
      this.officersService.setCurrentOfficer(officer.id);
      this.themeService.applyForCurrentUser();
      this.loginError = null;
      this.router.navigate(['/dashboard']);
      return;
    }
    this.loginError = 'Invalid credentials.';
  }

  onCompleteStudentProfile(): void {
    this.completeError = null;

    if (!this.pendingStudent) {
      return;
    }

    const result = this.studentAuth.completeStudentProfile(this.pendingStudent.studentId, {
      gmail: this.completeGmail,
      phone: this.completePhone,
    });

    if (!result.success) {
      this.completeError = result.error ?? 'Could not save your profile.';
      return;
    }

    const updated = this.studentAuth.getStudentById(this.pendingStudent.studentId);
    if (!updated) {
      this.completeError = 'Could not load your updated account.';
      return;
    }

    if (this.studentAuth.needsProfileCompletion(updated)) {
      this.completeError = 'Please provide both a valid Gmail address and phone number.';
      this.pendingStudent = updated;
      this.completeGmail = updated.gmail ?? '';
      this.completePhone = updated.phone ?? '';
      return;
    }

    this.finishStudentLogin(updated);
  }

  private openStudentProfileCompletion(student: StudentAccount): void {
    this.studentAuth.setPendingProfileCompletion(student.studentId);
    this.pendingStudent = student;
    this.showStudentProfileCompletion = true;
    this.completeGmail = student.gmail ?? '';
    this.completePhone = student.phone ?? '';
    this.completeError = null;
    this.loginError = null;
  }

  private finishStudentLogin(student: StudentAccount): void {
    this.adminAuth.clearCurrentUser();
    this.officersService.clearCurrentOfficer();
    this.studentAuth.setCurrentStudent(student);
    this.themeService.applyForCurrentUser();
    this.showStudentProfileCompletion = false;
    this.pendingStudent = null;
    this.passwordControl.setValue('');
    this.loginError = null;

    const target =
      this.returnUrl && this.returnUrl.startsWith('/') && !this.returnUrl.startsWith('//')
        ? this.returnUrl
        : '/home';
    this.router.navigateByUrl(target);
  }

  onRegisterSubmit() {
    this.registerError = null;
    this.registerSuccess = null;

    if (this.registerStep !== 'complete-registration') {
      this.registerError = 'Complete Student ID verification first.';
      return;
    }

    if (this.adminRegisterForm.invalid || this.passwordsMismatch) {
      this.adminRegisterForm.markAllAsTouched();
      if (this.passwordsMismatch) {
        this.registerError = 'Passwords do not match.';
      }
      return;
    }

    const raw = this.adminRegisterForm.getRawValue();
    const studentId = String(raw.studentId ?? '').trim();
    const fullName = String(raw.fullName ?? '').trim();
    const password = String(raw.password ?? '');
    const confirmPassword = String(raw.confirmPassword ?? '');
    const phone = String(raw.phone ?? '').trim();
    const gmail = String(raw.gmail ?? '').trim();

    if (password !== confirmPassword) {
      this.registerError = 'Passwords do not match.';
      return;
    }

    const created = this.studentAuth.createStudentAccount({
      studentId,
      fullName,
      phone,
      gmail,
      password,
    });

    if (!created.success) {
      this.registerError = created.error ?? 'Could not create account. Check your details (ID or Gmail may already exist).';
      return;
    }

    this.registerSuccess = 'Student account created! Sign in with your Student ID or Gmail.';
    this.resetStudentSignupFlow();

    setTimeout(() => {
      this.showLogin();
      this.loginIdControl.setValue(studentId);
    }, 650);
  }

  onForgotPassword() {
    this.showForgotPassword = true;
    this.recoveryStep = 'identify';
    this.recoveryContact = '';
    this.recoveryNewPassword = '';
    this.recoveryConfirmPassword = '';
    this.recoveryShowNewPassword = false;
    this.recoveryShowConfirmPassword = false;
    this.recoveryError = null;
    this.recoverySuccess = null;

    const raw =
      this.verifiedLoginId.trim() ||
      String(this.loginIdControl.value ?? '').trim();

    const isStudent =
      this.loginAccountKind === 'student' ||
      this.studentAuth.hasRegisteredLogin(raw);

    if (isStudent) {
      this.recoveryAudience = 'student';
      this.recoveryStudentId = raw.includes('@')
        ? this.studentAuth.findRegisteredStudentByGmail(raw)?.studentId ?? ''
        : this.studentAuth.normalizeStudentId(raw);
      this.recoveryDisplayName = '';
      this.recoveryMaskedGmail = '';
      this.recoveryMaskedPhone = '';
      return;
    }

    this.recoveryAudience = 'staff';
    this.recoveryEmailOrUserOrPhone = raw;
    this.recoveryAccountEmail = '';
    this.recoveryDisplayName = '';
    this.recoveryMaskedPhone = '';
    this.recoveryMaskedSecondaryPhone = '';
  }

  closeForgotPassword() {
    this.showForgotPassword = false;
    this.recoveryAudience = 'staff';
    this.recoveryError = null;
    this.recoverySuccess = null;
  }

  submitStudentRecoveryIdentify(): void {
    this.recoveryError = null;
    this.recoverySuccess = null;

    const result = this.studentAuth.lookupStudentForPasswordReset(this.recoveryStudentId);
    if (!result.success) {
      this.recoveryError = result.error ?? 'Could not find your account.';
      return;
    }

    this.recoveryDisplayName = result.studentName ?? '';
    this.recoveryMaskedGmail = result.maskedGmail ?? '';
    this.recoveryMaskedPhone = result.maskedPhone ?? '';

    if (!result.hasRecoveryContact) {
      this.recoveryError = result.error ?? 'Contact your administrator to reset your password.';
      return;
    }

    this.recoveryStep = 'verify';
  }

  submitStudentRecoveryVerify(): void {
    this.recoveryError = null;

    const verification = this.studentAuth.verifyRecoveryContact(this.recoveryStudentId, this.recoveryContact);
    if (!verification.valid) {
      this.recoveryError = verification.error ?? 'Verification failed.';
      return;
    }

    this.recoveryStep = 'reset';
  }

  submitStudentRecoveryReset(): void {
    this.recoveryError = null;

    const result = this.studentAuth.resetStudentPassword(
      this.recoveryStudentId,
      this.recoveryContact,
      this.recoveryNewPassword,
      this.recoveryConfirmPassword
    );

    if (!result.success) {
      this.recoveryError = result.error ?? 'Could not reset your password.';
      return;
    }

    this.recoveryStep = 'done';
    this.recoverySuccess = 'Your password has been reset. You can now sign in with your new password.';
    this.loginIdControl.setValue(this.recoveryStudentId.trim());
    this.verifiedLoginId = '';
    this.loginStep = 'identifier';
    this.loginAccountKind = 'student';
  }

  submitRecoveryIdentify() {
    this.recoveryError = null;
    this.recoverySuccess = null;

    const result = this.adminAuth.lookupAdminForPasswordReset(this.recoveryEmailOrUserOrPhone);
    if (!result.success) {
      this.recoveryError = result.error ?? 'Could not find your account.';
      return;
    }

    this.recoveryAccountEmail = result.accountEmail ?? '';
    this.recoveryDisplayName = result.displayName ?? '';
    this.recoveryMaskedPhone = result.maskedPhone ?? '';
    this.recoveryMaskedSecondaryPhone = result.maskedSecondaryPhone ?? '';

    if (!result.hasRecoveryContact) {
      this.recoveryError = result.error ?? 'Contact your super administrator to recover this account.';
      return;
    }

    this.recoveryStep = 'verify';
  }

  submitRecoveryVerify() {
    this.recoveryError = null;

    const verification = this.adminAuth.verifyAdminRecoveryContact(
      this.recoveryAccountEmail,
      this.recoveryContact
    );
    if (!verification.valid) {
      this.recoveryError = verification.error ?? 'Verification failed.';
      return;
    }

    this.recoveryStep = 'reset';
  }

  submitRecoveryReset() {
    this.recoveryError = null;

    const result = this.adminAuth.resetAdminPasswordAfterRecovery(
      this.recoveryAccountEmail,
      this.recoveryContact,
      this.recoveryNewPassword,
      this.recoveryConfirmPassword
    );

    if (!result.success) {
      this.recoveryError = result.error ?? 'Could not reset your password.';
      return;
    }

    this.recoveryStep = 'done';
    this.recoverySuccess = `Password updated for ${this.recoveryDisplayName || this.recoveryAccountEmail}. You can sign in with your new password.`;
    this.loginIdControl.setValue(this.recoveryAccountEmail);
    this.verifiedLoginId = this.recoveryAccountEmail;
    this.loginAccountKind = 'staff';
    this.loginStep = 'password';
    this.passwordControl.setValue('');
  }

  finishRecoveryAndLogin() {
    this.closeForgotPassword();
    this.loginError = null;
  }
}
