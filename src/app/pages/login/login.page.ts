import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonIcon, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';
import { StudentAccount, StudentAuthService } from '../../services/student-auth.service';
import { AdminAuthService } from '../../services/admin-auth.service';
import { OfficersService } from '../../services/officers.service';
import { ThemeService } from '../../services/theme.service';
import { AuthLegalFooterComponent } from '../../components/auth-legal-footer/auth-legal-footer.component';

type ForgotPasswordStep = 'identify' | 'verify' | 'reset' | 'done';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonIcon, CommonModule, FormsModule, AuthLegalFooterComponent]
})
export class LoginPage implements OnInit {

  studentId = '';
  password = '';
  showPassword = false;
  loginError: string | null = null;

  showProfileCompletion = false;
  pendingStudent: StudentAccount | null = null;
  completeGmail = '';
  completePhone = '';
  completeError: string | null = null;

  showForgotPassword = false;
  forgotStep: ForgotPasswordStep = 'identify';
  forgotStudentId = '';
  forgotContact = '';
  forgotNewPassword = '';
  forgotConfirmPassword = '';
  forgotShowPassword = false;
  forgotShowConfirmPassword = false;
  forgotError: string | null = null;
  forgotSuccess: string | null = null;
  forgotStudentName = '';
  forgotMaskedGmail = '';
  forgotMaskedPhone = '';
  forgotHasRecoveryContact = true;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private studentAuth: StudentAuthService,
    private adminAuth: AdminAuthService,
    private officersService: OfficersService,
    private themeService: ThemeService
  ) {
    addIcons({ closeOutline });
  }

  ngOnInit(): void {
    this.themeService.applyLoginTheme();

    const pending = this.studentAuth.getPendingProfileStudent();
    if (pending) {
      this.openProfileCompletion(pending);
    }
  }

  get needsGmail(): boolean {
    return !this.pendingStudent?.gmail?.trim();
  }

  get needsPhone(): boolean {
    return !this.pendingStudent?.phone?.trim();
  }

  onSubmit(): void {
    this.loginError = null;

    const id = (this.studentId ?? '').trim();
    const pw = this.password ?? '';

    if (!id) {
      this.loginError = 'Enter your Student ID.';
      return;
    }

    if (id.includes('@')) {
      this.loginError = 'Sign in with your Student ID only, not your email address.';
      return;
    }

    if (!pw || pw.length < 8) {
      this.loginError = 'Password must be at least 8 characters.';
      return;
    }

    const student = this.studentAuth.verifyStudentLogin(id, pw);
    if (!student) {
      this.loginError = 'Invalid Student ID or password.';
      return;
    }

    if (this.studentAuth.needsProfileCompletion(student)) {
      this.openProfileCompletion(student);
      return;
    }

    this.finishLogin(student);
  }

  onCompleteProfile(): void {
    this.completeError = null;

    if (!this.pendingStudent) return;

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

    this.finishLogin(updated);
  }

  openForgotPassword(): void {
    this.showForgotPassword = true;
    this.forgotStep = 'identify';
    this.forgotStudentId = this.studentId.trim();
    this.forgotContact = '';
    this.forgotNewPassword = '';
    this.forgotConfirmPassword = '';
    this.forgotShowPassword = false;
    this.forgotShowConfirmPassword = false;
    this.forgotError = null;
    this.forgotSuccess = null;
    this.forgotStudentName = '';
    this.forgotMaskedGmail = '';
    this.forgotMaskedPhone = '';
    this.forgotHasRecoveryContact = true;
  }

  closeForgotPassword(): void {
    this.showForgotPassword = false;
    this.forgotError = null;
    this.forgotSuccess = null;
  }

  submitForgotIdentify(): void {
    this.forgotError = null;
    this.forgotSuccess = null;

    const result = this.studentAuth.lookupStudentForPasswordReset(this.forgotStudentId);
    if (!result.success) {
      this.forgotError = result.error ?? 'Could not find your account.';
      return;
    }

    this.forgotStudentName = result.studentName ?? '';
    this.forgotMaskedGmail = result.maskedGmail ?? '';
    this.forgotMaskedPhone = result.maskedPhone ?? '';
    this.forgotHasRecoveryContact = result.hasRecoveryContact === true;

    if (!result.hasRecoveryContact) {
      this.forgotError = result.error ?? 'Contact your administrator to reset your password.';
      return;
    }

    this.forgotStep = 'verify';
  }

  submitForgotVerify(): void {
    this.forgotError = null;

    const verification = this.studentAuth.verifyRecoveryContact(this.forgotStudentId, this.forgotContact);
    if (!verification.valid) {
      this.forgotError = verification.error ?? 'Verification failed.';
      return;
    }

    this.forgotStep = 'reset';
  }

  submitForgotReset(): void {
    this.forgotError = null;

    const result = this.studentAuth.resetStudentPassword(
      this.forgotStudentId,
      this.forgotContact,
      this.forgotNewPassword,
      this.forgotConfirmPassword
    );

    if (!result.success) {
      this.forgotError = result.error ?? 'Could not reset your password.';
      return;
    }

    this.forgotStep = 'done';
    this.forgotSuccess = 'Your password has been reset. You can now sign in with your new password.';
    this.studentId = this.forgotStudentId.trim();
    this.password = '';
  }

  finishForgotAndLogin(): void {
    this.closeForgotPassword();
    this.loginError = null;
  }

  private openProfileCompletion(student: StudentAccount): void {
    this.studentAuth.setPendingProfileCompletion(student.studentId);
    this.pendingStudent = student;
    this.showProfileCompletion = true;
    this.completeGmail = student.gmail ?? '';
    this.completePhone = student.phone ?? '';
    this.completeError = null;
    this.loginError = null;
  }

  private finishLogin(student: StudentAccount): void {
    if (this.studentAuth.needsProfileCompletion(student)) {
      this.openProfileCompletion(student);
      return;
    }

    this.adminAuth.clearCurrentUser();
    this.officersService.clearCurrentOfficer();
    this.studentAuth.setCurrentStudent(student);
    this.showProfileCompletion = false;
    this.pendingStudent = null;
    this.password = '';
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const target = returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/home';
    this.router.navigateByUrl(target);
  }

}
