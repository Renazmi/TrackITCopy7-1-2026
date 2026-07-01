import { Component, OnInit } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  settingsOutline,
  lockClosedOutline,
  keyOutline,
  personCircleOutline,
  checkmarkCircleOutline,
  closeOutline,
  mailOutline,
  callOutline,
  linkOutline,
  unlinkOutline,
  warningOutline,
  personOutline,
} from 'ionicons/icons';
import {
  AdminAuthService,
  CurrentUser,
  MIN_PASSWORD_LENGTH,
  validateStrongPassword,
  isValidEmailFormat,
  isValidPhoneFormat,
} from '../../services/admin-auth.service';
import { AccessControlService } from '../../services/access-control.service';
import { StudentAuthService } from '../../services/student-auth.service';
import { OfficersService, OFFICER_DEFAULT_PROFILE_PICTURE } from '../../services/officers.service';
import { OrganizationsService } from '../../services/organizations.service';
import { AuditTrailService } from '../../services/audit-trail.service';

interface ActionConfirmConfig {
  title: string;
  message: string;
  confirmLabel: string;
  requirePassword?: boolean;
  danger?: boolean;
  run: () => void;
}

@Component({
  selector: 'app-settings',
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class SettingsPage implements OnInit {
  profileDisplayName = '';
  profileContactEmail = '';
  profileContactPhone = '';
  profileSuccessMessage = '';
  profileErrorMessage = '';
  showVerificationCode = false;
  pendingVerificationEmail = '';
  verificationCode = '';
  pendingVerificationSentCode = '';

  showPhoneVerification = false;
  pendingVerificationPhone = '';
  phoneVerificationCode = '';
  pendingPhoneSentCode = '';

  pendingProfilePhotoUrl: string | null = null;
  showPhotoConfirm = false;

  secondaryGmailInput = '';
  secondaryPhoneInput = '';
  linkedMessage = '';
  linkedError = '';
  showSecondaryGmailVerification = false;
  pendingSecondaryGmail = '';
  secondaryGmailCode = '';
  secondaryGmailSentCode = '';
  secondaryGmailLinkPassword = '';
  showSecondaryGmailUnlink = false;
  secondaryGmailUnlinkPassword = '';
  secondaryGmailUnlinkCode = '';
  secondaryGmailUnlinkSentCode = '';
  showSecondaryPhoneVerification = false;
  pendingSecondaryPhone = '';
  secondaryPhoneCode = '';
  secondaryPhoneSentCode = '';
  secondaryPhoneLinkPassword = '';

  showChangePassword = false;
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  passwordError = '';
  passwordSuccess = '';

  studentFullName = '';
  studentGmail = '';
  studentPhone = '';
  studentProfileSuccess = '';
  studentProfileError = '';
  studentPasswordError = '';
  studentPasswordSuccess = '';
  showStudentPhotoRemoveConfirm = false;
  studentShowPassword = false;
  studentShowConfirmPassword = false;

  officerFullName = '';
  officerPhone = '';
  officerProfileSuccess = '';
  officerProfileError = '';
  officerPasswordError = '';
  officerPasswordSuccess = '';
  showOfficerPhotoRemoveConfirm = false;

  showChangeUsername = false;
  newUsername = '';
  usernameChangePassword = '';
  usernameError = '';
  usernameSuccess = '';

  private currentUser: CurrentUser | null = null;
  private savedDisplayName = '';
  private savedContactEmail = '';
  private savedContactPhone = '';

  actionConfirm: ActionConfirmConfig | null = null;
  actionConfirmPassword = '';
  actionConfirmError = '';

  readonly minPasswordLength = MIN_PASSWORD_LENGTH;

  get passwordRuleChecks(): { id: string; label: string; met: boolean }[] {
    const pwd = this.newPassword;
    return [
      {
        id: 'length',
        label: `At least ${MIN_PASSWORD_LENGTH} characters`,
        met: pwd.length >= MIN_PASSWORD_LENGTH,
      },
      {
        id: 'upper',
        label: 'One uppercase letter (A–Z)',
        met: /[A-Z]/.test(pwd),
      },
      {
        id: 'lower',
        label: 'One lowercase letter (a–z)',
        met: /[a-z]/.test(pwd),
      },
      {
        id: 'number',
        label: 'One number (0–9)',
        met: /[0-9]/.test(pwd),
      },
      {
        id: 'symbol',
        label: 'One symbol (! @ # $ …)',
        met: /[^A-Za-z0-9]/.test(pwd),
      },
    ];
  }

  constructor(
    public adminAuth: AdminAuthService,
    public access: AccessControlService,
    private studentAuth: StudentAuthService,
    private officersService: OfficersService,
    private organizationsService: OrganizationsService,
    private audit: AuditTrailService
  ) {
    addIcons({
      'settings-outline': settingsOutline,
      'lock-closed-outline': lockClosedOutline,
      'key-outline': keyOutline,
      'person-circle-outline': personCircleOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'close-outline': closeOutline,
      'mail-outline': mailOutline,
      'call-outline': callOutline,
      'link-outline': linkOutline,
      'unlink-outline': unlinkOutline,
      'warning-outline': warningOutline,
      'person-outline': personOutline,
    });
  }

  ngOnInit(): void {
    if (this.isStudentView) {
      this.reloadStudentProfileForm();
      return;
    }
    if (this.isOfficerView) {
      this.reloadOfficerProfileForm();
      return;
    }
    this.reloadProfileForm();
  }

  get isStudentView(): boolean {
    return this.access.isStudent();
  }

  get isOfficerView(): boolean {
    return this.access.isOfficer();
  }

  get isAdminSettingsView(): boolean {
    return !this.isStudentView && !this.isOfficerView;
  }

  get studentLoginId(): string {
    return this.studentAuth.getCurrentStudentId() ?? '';
  }

  get studentRoleLabel(): string {
    return this.access.getRoleLabel();
  }

  get studentProfilePictureUrl(): string | null {
    return this.studentAuth.getCurrentStudentProfilePictureUrl();
  }

  get studentProfileInitial(): string {
    const name = this.studentFullName.trim() || this.access.getDisplayName();
    return (name.charAt(0) || 'S').toUpperCase();
  }

  reloadStudentProfileForm(): void {
    const student = this.studentAuth.getCurrentStudentAccount();
    if (!student) return;
    this.studentFullName = student.fullName?.trim() ?? this.studentAuth.getFullName(student);
    this.studentGmail = student.gmail?.trim() ?? '';
    this.studentPhone = student.phone?.trim() ?? '';
  }

  saveStudentProfile(): void {
    this.studentProfileError = '';
    this.studentProfileSuccess = '';

    const fullName = this.studentFullName.trim();
    const gmail = this.studentGmail.trim().toLowerCase();
    const phone = this.studentPhone.trim();

    if (!fullName) {
      this.studentProfileError = 'Enter your full name.';
      return;
    }
    if (!gmail || !gmail.endsWith('@gmail.com')) {
      this.studentProfileError = 'Enter a valid Gmail address (@gmail.com).';
      return;
    }
    if (!phone) {
      this.studentProfileError = 'Enter your phone number.';
      return;
    }

    const result = this.studentAuth.updateCurrentStudentProfile({ fullName, gmail, phone });
    if (!result.success) {
      this.studentProfileError = result.error ?? 'Could not save your profile.';
      return;
    }

    this.reloadStudentProfileForm();
    this.studentProfileSuccess = 'Profile updated.';
  }

  toggleStudentChangePassword(): void {
    const opening = !this.showChangePassword;
    this.showChangePassword = opening;
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.studentPasswordError = '';
    this.studentPasswordSuccess = '';
  }

  saveStudentPassword(): void {
    this.studentPasswordError = '';
    this.studentPasswordSuccess = '';

    const studentId = this.studentLoginId;
    if (!studentId) {
      this.studentPasswordError = 'You are not signed in.';
      return;
    }
    if (!this.currentPassword.trim()) {
      this.studentPasswordError = 'Enter your current password.';
      return;
    }
    if (!this.newPassword.trim()) {
      this.studentPasswordError = 'Enter a new password.';
      return;
    }
    if (this.newPassword.length < 8) {
      this.studentPasswordError = 'Password must be at least 8 characters.';
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.studentPasswordError = 'New password and confirmation do not match.';
      return;
    }

    const result = this.studentAuth.changeStudentPassword(
      studentId,
      this.currentPassword,
      this.newPassword,
      this.confirmPassword
    );
    if (!result.success) {
      this.studentPasswordError = result.error ?? 'Could not update password.';
      return;
    }

    this.studentPasswordSuccess = 'Password updated. Use it the next time you sign in.';
    this.showChangePassword = false;
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
  }

  onStudentProfilePhotoSelected(event: Event): void {
    this.onProfilePhotoSelected(event);
  }

  requestRemoveStudentProfilePhoto(): void {
    this.studentProfileError = '';
    this.showStudentPhotoRemoveConfirm = true;
  }

  confirmRemoveStudentProfilePhoto(): void {
    const result = this.studentAuth.clearCurrentStudentProfilePicture();
    this.showStudentPhotoRemoveConfirm = false;
    if (!result.success) {
      this.studentProfileError = result.error ?? 'Could not remove profile photo.';
      return;
    }
    this.studentProfileSuccess = 'Profile photo removed.';
  }

  cancelRemoveStudentProfilePhoto(): void {
    this.showStudentPhotoRemoveConfirm = false;
  }

  reloadOfficerProfileForm(): void {
    const officer = this.officersService.getCurrentOfficer();
    if (!officer) return;
    this.officerFullName = officer.name?.trim() ?? '';
    this.officerPhone = officer.phone?.trim() ?? '';
  }

  get officerLoginEmail(): string {
    return this.officersService.getCurrentOfficer()?.email ?? '';
  }

  get officerProfilePictureUrl(): string | null {
    const officer = this.officersService.getCurrentOfficer();
    if (!officer) return null;
    const url = this.officersService.getProfilePictureUrl(officer);
    return url === OFFICER_DEFAULT_PROFILE_PICTURE ? null : url;
  }

  get officerAvatarDisplayUrl(): string | null {
    const officer = this.officersService.getCurrentOfficer();
    if (!officer) return null;
    return this.officersService.getProfilePictureUrl(officer);
  }

  get officerProfileInitial(): string {
    const name = this.officerFullName.trim() || this.access.getDisplayName();
    return (name.charAt(0) || 'O').toUpperCase();
  }

  get officerRoleLabel(): string {
    return this.access.getRoleLabel();
  }

  get officerPositionLabel(): string {
    return this.officersService.getCurrentOfficer()?.position ?? '—';
  }

  get officerOrganizationName(): string {
    const officer = this.officersService.getCurrentOfficer();
    if (!officer) return '—';
    return this.organizationsService.getById(officer.organizationId)?.name ?? '—';
  }

  saveOfficerProfile(): void {
    this.officerProfileError = '';
    this.officerProfileSuccess = '';

    const officer = this.officersService.getCurrentOfficer();
    if (!officer) {
      this.officerProfileError = 'You are not signed in.';
      return;
    }

    const name = this.officerFullName.trim();
    const phone = this.officerPhone.trim();
    if (!name) {
      this.officerProfileError = 'Enter your full name.';
      return;
    }

    const result = this.officersService.updateOfficerAccount(officer.id, { name, phone: phone || undefined });
    if (!result.success) {
      this.officerProfileError = result.error ?? 'Could not save your profile.';
      return;
    }

    this.reloadOfficerProfileForm();
    this.officerProfileSuccess = 'Profile updated.';
  }

  toggleOfficerChangePassword(): void {
    const opening = !this.showChangePassword;
    this.showChangePassword = opening;
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.officerPasswordError = '';
    this.officerPasswordSuccess = '';
  }

  saveOfficerPassword(): void {
    this.officerPasswordError = '';
    this.officerPasswordSuccess = '';

    const officer = this.officersService.getCurrentOfficer();
    if (!officer) {
      this.officerPasswordError = 'You are not signed in.';
      return;
    }
    if (!this.currentPassword.trim()) {
      this.officerPasswordError = 'Enter your current password.';
      return;
    }
    if (!this.newPassword.trim()) {
      this.officerPasswordError = 'Enter a new password.';
      return;
    }
    if (this.newPassword.length < 8) {
      this.officerPasswordError = 'Password must be at least 8 characters.';
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.officerPasswordError = 'New password and confirmation do not match.';
      return;
    }

    if (!this.officersService.verifyOfficerLogin(officer.email, this.currentPassword)) {
      this.officerPasswordError = 'Current password is incorrect.';
      return;
    }

    const result = this.officersService.updateOfficerAccount(officer.id, { password: this.newPassword });
    if (!result.success) {
      this.officerPasswordError = result.error ?? 'Could not update password.';
      return;
    }

    this.officerPasswordSuccess = 'Password updated. Use it the next time you sign in.';
    this.showChangePassword = false;
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
  }

  onOfficerProfilePhotoSelected(event: Event): void {
    this.onProfilePhotoSelected(event);
  }

  requestRemoveOfficerProfilePhoto(): void {
    this.officerProfileError = '';
    this.showOfficerPhotoRemoveConfirm = true;
  }

  confirmRemoveOfficerProfilePhoto(): void {
    const officer = this.officersService.getCurrentOfficer();
    this.showOfficerPhotoRemoveConfirm = false;
    if (!officer) {
      this.officerProfileError = 'You are not signed in.';
      return;
    }
    this.officersService.updateOfficer(officer.id, { profilePictureUrl: OFFICER_DEFAULT_PROFILE_PICTURE });
    this.officerProfileSuccess = 'Profile photo removed.';
  }

  cancelRemoveOfficerProfilePhoto(): void {
    this.showOfficerPhotoRemoveConfirm = false;
  }

  private reloadProfileForm(): void {
    this.currentUser = this.adminAuth.getCurrentUser();
    this.profileDisplayName = this.adminAuth.getCurrentDisplayName();
    const contact = this.adminAuth.getContactInfo();
    this.profileContactEmail = contact.email;
    this.profileContactPhone = contact.phone;
    this.savedDisplayName = this.profileDisplayName;
    this.savedContactEmail = contact.email;
    this.savedContactPhone = contact.phone;
  }

  get profilePictureUrl(): string | null {
    return this.adminAuth.getProfilePictureUrl();
  }

  get profileInitial(): string {
    return (this.profileDisplayName || this.adminAuth.adminName).charAt(0).toUpperCase();
  }

  get loginUsername(): string {
    if (this.currentUser === 'main' || this.currentUser === null) {
      return this.adminAuth.getLoginUsername();
    }
    return this.currentUser.email;
  }

  get canChangeUsername(): boolean {
    return this.currentUser === 'main' || this.currentUser === null;
  }

  get roleLabel(): string {
    return this.adminAuth.getCurrentUserRoleLabel();
  }

  get linkedSecondaryGmail(): string {
    return this.adminAuth.getContactInfo().secondaryEmail ?? '';
  }

  get linkedSecondaryPhone(): string {
    return this.adminAuth.getContactInfo().secondaryPhone ?? '';
  }

  get hasLinkedSecondaryGmail(): boolean {
    return !!this.linkedSecondaryGmail;
  }

  get hasLinkedSecondaryPhone(): boolean {
    return !!this.linkedSecondaryPhone;
  }

  get passwordStrengthMet(): boolean {
    return this.passwordRuleChecks.every((rule) => rule.met);
  }

  clearLinkedMessages(): void {
    this.linkedMessage = '';
    this.linkedError = '';
  }

  private verifyCurrentAdminPassword(password: string): boolean {
    if (!password.trim()) return false;
    if (this.currentUser === 'main' || this.currentUser === null) {
      return this.adminAuth.verifyAdminPassword(password);
    }
    return !!this.adminAuth.verifyCoAdmin(this.currentUser.email, password);
  }

  private generateVerificationCode(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  onProfilePhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = (reader.result as string) || '';
      if (url) {
        this.pendingProfilePhotoUrl = url;
        this.showPhotoConfirm = true;
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  confirmProfilePhoto(): void {
    if (!this.pendingProfilePhotoUrl) return;

    if (this.isStudentView) {
      const result = this.studentAuth.setCurrentStudentProfilePicture(this.pendingProfilePhotoUrl);
      this.pendingProfilePhotoUrl = null;
      this.showPhotoConfirm = false;
      if (!result.success) {
        this.studentProfileError = result.error ?? 'Could not update profile photo.';
        return;
      }
      this.studentProfileSuccess = 'Profile photo updated.';
      return;
    }

    if (this.isOfficerView) {
      const officer = this.officersService.getCurrentOfficer();
      const photoUrl = this.pendingProfilePhotoUrl;
      this.pendingProfilePhotoUrl = null;
      this.showPhotoConfirm = false;
      if (!officer || !photoUrl) {
        this.officerProfileError = 'You are not signed in.';
        return;
      }
      this.officersService.updateOfficer(officer.id, { profilePictureUrl: photoUrl });
      this.officerProfileSuccess = 'Profile photo updated.';
      return;
    }

    this.adminAuth.setProfilePictureUrl(this.pendingProfilePhotoUrl);
    this.audit.addEntry('Changed profile picture', '');
    this.pendingProfilePhotoUrl = null;
    this.showPhotoConfirm = false;
    this.profileSuccessMessage = 'Profile photo updated.';
  }

  cancelProfilePhoto(): void {
    this.pendingProfilePhotoUrl = null;
    this.showPhotoConfirm = false;
  }

  requestRemoveProfilePhoto(): void {
    this.openActionConfirm({
      title: 'Remove profile photo',
      message: 'Are you sure you want to remove your profile photo?',
      confirmLabel: 'Remove photo',
      danger: true,
      run: () => {
        this.adminAuth.clearProfilePicture();
        this.audit.addEntry('Removed profile picture', '');
        this.profileSuccessMessage = 'Profile photo removed.';
      },
    });
  }

  requestLinkSecondaryGmail(): void {
    this.clearLinkedMessages();
    const gmail = this.secondaryGmailInput.trim().toLowerCase();
    if (!gmail) {
      this.linkedError = 'Enter a Gmail address to link.';
      return;
    }
    if (!this.adminAuth.isGmailAddress(gmail)) {
      this.linkedError = 'Secondary email must be a valid @gmail.com address.';
      return;
    }
    if (this.adminAuth.isContactEmailTaken(gmail)) {
      this.linkedError = 'This email is already in use on your account.';
      return;
    }
    this.pendingSecondaryGmail = gmail;
    this.secondaryGmailSentCode = this.generateVerificationCode();
    this.secondaryGmailCode = '';
    this.secondaryGmailLinkPassword = '';
    this.showSecondaryGmailVerification = true;
    this.linkedMessage =
      'Enter your admin password and the verification code sent to ' +
      gmail +
      '. For demo, your code is: ' +
      this.secondaryGmailSentCode +
      '.';
  }

  confirmLinkSecondaryGmail(): void {
    this.linkedError = '';
    if (!this.secondaryGmailLinkPassword.trim()) {
      this.linkedError = 'Enter your admin password.';
      return;
    }
    if (!this.verifyCurrentAdminPassword(this.secondaryGmailLinkPassword)) {
      this.linkedError = 'Admin password is incorrect.';
      return;
    }
    const code = this.secondaryGmailCode.trim();
    if (!code) {
      this.linkedError = 'Enter the verification code.';
      return;
    }
    if (code !== this.secondaryGmailSentCode) {
      this.linkedError = 'Incorrect verification code.';
      return;
    }
    const ok = this.adminAuth.linkSecondaryEmail(this.pendingSecondaryGmail);
    if (!ok) {
      this.linkedError = 'Could not link this Gmail. Check the address and try again.';
      return;
    }
    this.showSecondaryGmailVerification = false;
    this.pendingSecondaryGmail = '';
    this.secondaryGmailSentCode = '';
    this.secondaryGmailCode = '';
    this.secondaryGmailLinkPassword = '';
    this.secondaryGmailInput = '';
    this.linkedMessage = 'Secondary Gmail linked.';
    this.audit.addEntry('Linked secondary Gmail', this.linkedSecondaryGmail);
  }

  cancelLinkSecondaryGmail(): void {
    this.showSecondaryGmailVerification = false;
    this.pendingSecondaryGmail = '';
    this.secondaryGmailSentCode = '';
    this.secondaryGmailCode = '';
    this.secondaryGmailLinkPassword = '';
    this.clearLinkedMessages();
  }

  requestUnlinkSecondaryGmail(): void {
    if (!this.hasLinkedSecondaryGmail) return;
    this.clearLinkedMessages();
    this.secondaryGmailUnlinkSentCode = this.generateVerificationCode();
    this.secondaryGmailUnlinkCode = '';
    this.secondaryGmailUnlinkPassword = '';
    this.showSecondaryGmailUnlink = true;
    this.linkedMessage =
      'Enter your admin password and verification code to unlink ' +
      this.linkedSecondaryGmail +
      '. For demo, your code is: ' +
      this.secondaryGmailUnlinkSentCode +
      '.';
  }

  confirmUnlinkSecondaryGmail(): void {
    this.linkedError = '';
    if (!this.secondaryGmailUnlinkPassword.trim()) {
      this.linkedError = 'Enter your admin password.';
      return;
    }
    if (!this.verifyCurrentAdminPassword(this.secondaryGmailUnlinkPassword)) {
      this.linkedError = 'Admin password is incorrect.';
      return;
    }
    const code = this.secondaryGmailUnlinkCode.trim();
    if (!code) {
      this.linkedError = 'Enter the verification code.';
      return;
    }
    if (code !== this.secondaryGmailUnlinkSentCode) {
      this.linkedError = 'Incorrect verification code.';
      return;
    }
    this.unlinkSecondaryGmail();
    this.showSecondaryGmailUnlink = false;
    this.secondaryGmailUnlinkPassword = '';
    this.secondaryGmailUnlinkCode = '';
    this.secondaryGmailUnlinkSentCode = '';
  }

  cancelUnlinkSecondaryGmail(): void {
    this.showSecondaryGmailUnlink = false;
    this.secondaryGmailUnlinkPassword = '';
    this.secondaryGmailUnlinkCode = '';
    this.secondaryGmailUnlinkSentCode = '';
    this.clearLinkedMessages();
  }

  unlinkSecondaryGmail(): void {
    const email = this.linkedSecondaryGmail;
    this.adminAuth.unlinkSecondaryEmail();
    this.secondaryGmailInput = '';
    this.linkedMessage = 'Secondary Gmail unlinked.';
    this.audit.addEntry('Unlinked secondary Gmail', email);
  }

  requestLinkSecondaryPhone(): void {
    this.clearLinkedMessages();
    const phone = this.secondaryPhoneInput.trim();
    if (!phone) {
      this.linkedError = 'Enter a phone number to link.';
      return;
    }
    if (!isValidPhoneFormat(phone)) {
      this.linkedError = 'Enter a valid phone number (10–15 digits).';
      return;
    }
    if (this.adminAuth.isContactPhoneTaken(phone)) {
      this.linkedError = 'This phone number is already in use on your account.';
      return;
    }
    this.pendingSecondaryPhone = phone;
    this.secondaryPhoneSentCode = this.generateVerificationCode();
    this.secondaryPhoneCode = '';
    this.secondaryPhoneLinkPassword = '';
    this.showSecondaryPhoneVerification = true;
    this.linkedMessage =
      'Enter your admin password and the OTP sent to ' +
      phone +
      '. For demo, your code is: ' +
      this.secondaryPhoneSentCode +
      '.';
  }

  confirmLinkSecondaryPhone(): void {
    this.linkedError = '';
    if (!this.secondaryPhoneLinkPassword.trim()) {
      this.linkedError = 'Enter your admin password.';
      return;
    }
    if (!this.verifyCurrentAdminPassword(this.secondaryPhoneLinkPassword)) {
      this.linkedError = 'Admin password is incorrect.';
      return;
    }
    const code = this.secondaryPhoneCode.trim();
    if (!code) {
      this.linkedError = 'Enter the verification code.';
      return;
    }
    if (code !== this.secondaryPhoneSentCode) {
      this.linkedError = 'Incorrect verification code.';
      return;
    }
    const ok = this.adminAuth.linkSecondaryPhone(this.pendingSecondaryPhone);
    if (!ok) {
      this.linkedError = 'Could not link this phone number.';
      return;
    }
    this.showSecondaryPhoneVerification = false;
    this.pendingSecondaryPhone = '';
    this.secondaryPhoneSentCode = '';
    this.secondaryPhoneCode = '';
    this.secondaryPhoneLinkPassword = '';
    this.secondaryPhoneInput = '';
    this.linkedMessage = 'Secondary phone linked.';
    this.audit.addEntry('Linked secondary phone', this.linkedSecondaryPhone);
  }

  cancelLinkSecondaryPhone(): void {
    this.showSecondaryPhoneVerification = false;
    this.pendingSecondaryPhone = '';
    this.secondaryPhoneSentCode = '';
    this.secondaryPhoneCode = '';
    this.secondaryPhoneLinkPassword = '';
    this.clearLinkedMessages();
  }

  requestUnlinkSecondaryPhone(): void {
    if (!this.hasLinkedSecondaryPhone) return;
    this.openActionConfirm({
      title: 'Unlink phone',
      message: `Unlink ${this.linkedSecondaryPhone} from your admin account? Enter your password to confirm.`,
      confirmLabel: 'Unlink',
      requirePassword: true,
      danger: true,
      run: () => this.unlinkSecondaryPhone(),
    });
  }

  unlinkSecondaryPhone(): void {
    const phone = this.linkedSecondaryPhone;
    this.adminAuth.unlinkSecondaryPhone();
    this.secondaryPhoneInput = '';
    this.linkedMessage = 'Secondary phone unlinked.';
    this.audit.addEntry('Unlinked secondary phone', phone);
  }

  openActionConfirm(config: ActionConfirmConfig): void {
    this.actionConfirm = config;
    this.actionConfirmPassword = '';
    this.actionConfirmError = '';
  }

  closeActionConfirm(): void {
    this.actionConfirm = null;
    this.actionConfirmPassword = '';
    this.actionConfirmError = '';
  }

  runActionConfirm(): void {
    if (!this.actionConfirm) return;
    if (this.actionConfirm.requirePassword) {
      if (!this.actionConfirmPassword.trim()) {
        this.actionConfirmError = 'Enter your admin password to confirm.';
        return;
      }
      if (!this.verifyCurrentAdminPassword(this.actionConfirmPassword)) {
        this.actionConfirmError = 'Admin password is incorrect.';
        return;
      }
    }
    const run = this.actionConfirm.run;
    this.closeActionConfirm();
    run();
  }

  requestSaveProfileConfirm(): void {
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    const displayName = this.profileDisplayName.trim();
    if (!displayName) {
      this.profileErrorMessage = 'Enter a display name.';
      return;
    }

    this.openActionConfirm({
      title: 'Save profile',
      message: 'Are you sure you want to apply these profile changes?',
      confirmLabel: 'Save changes',
      run: () => this.saveDisplayName(),
    });
  }

  requestSaveContactConfirm(): void {
    this.profileErrorMessage = '';
    this.profileSuccessMessage = '';

    const newEmail = this.profileContactEmail.trim();
    const newPhone = this.profileContactPhone.trim();
    const current = this.adminAuth.getContactInfo();

    if (!newEmail) {
      this.profileErrorMessage = 'Enter a contact email.';
      return;
    }
    if (!isValidEmailFormat(newEmail)) {
      this.profileErrorMessage = 'Enter a valid email address.';
      return;
    }
    if (this.adminAuth.isContactEmailTaken(newEmail, current.email)) {
      this.profileErrorMessage = 'This email is already linked to another account entry.';
      return;
    }
    if (newPhone && !isValidPhoneFormat(newPhone)) {
      this.profileErrorMessage = 'Enter a valid phone number (10–15 digits).';
      return;
    }
    if (newPhone && this.adminAuth.isContactPhoneTaken(newPhone, current.phone)) {
      this.profileErrorMessage = 'This phone number is already linked to another account entry.';
      return;
    }

    if (newEmail !== current.email) {
      this.openActionConfirm({
        title: 'Update contact email',
        message:
          'Changing your contact email requires verification. A code will be sent before the change is saved.',
        confirmLabel: 'Send verification',
        requirePassword: true,
        run: () => this.startEmailVerification(newEmail, newPhone),
      });
      return;
    }

    if (newPhone !== current.phone) {
      this.openActionConfirm({
        title: 'Update contact phone',
        message:
          'Changing your contact phone requires OTP verification before the change is saved.',
        confirmLabel: 'Send verification',
        requirePassword: true,
        run: () => this.startPhoneVerification(newPhone, newEmail),
      });
      return;
    }

    this.profileSuccessMessage = 'No contact changes to save.';
  }

  private saveDisplayName(): void {
    const displayName = this.profileDisplayName.trim();
    if (this.currentUser === 'main' || this.currentUser === null) {
      this.adminAuth.setDisplayName(displayName || this.adminAuth.getDisplayName());
    } else if (displayName && displayName !== this.currentUser.displayName) {
      this.adminAuth.updateCoAdmin(this.currentUser.email, { displayName });
      this.currentUser = { ...this.currentUser, displayName };
      this.adminAuth.setCurrentUser(this.currentUser);
    }
    this.savedDisplayName = displayName;
    this.profileSuccessMessage = 'Display name saved.';
    this.audit.addEntry('Updated display name', displayName);
  }

  private startEmailVerification(newEmail: string, newPhone: string): void {
    this.pendingVerificationEmail = newEmail;
    this.profileContactPhone = newPhone;
    this.pendingVerificationSentCode = this.generateVerificationCode();
    this.showVerificationCode = true;
    this.verificationCode = '';
    this.profileSuccessMessage =
      'Verification email sent to ' +
      newEmail +
      '. For demo, your code is: ' +
      this.pendingVerificationSentCode +
      '. Enter it below to confirm.';
  }

  private startPhoneVerification(newPhone: string, newEmail: string): void {
    this.pendingVerificationPhone = newPhone;
    this.profileContactEmail = newEmail;
    this.pendingPhoneSentCode = this.generateVerificationCode();
    this.showPhoneVerification = true;
    this.phoneVerificationCode = '';
    this.profileSuccessMessage =
      'OTP sent to ' + newPhone + '. For demo, your code is: ' + this.pendingPhoneSentCode + '.';
  }

  confirmEmailVerification(): void {
    this.profileErrorMessage = '';
    const code = this.verificationCode.trim();
    if (!code) {
      this.profileErrorMessage = 'Enter the verification code from your email.';
      return;
    }
    if (code !== this.pendingVerificationSentCode) {
      this.profileErrorMessage = 'Incorrect verification code. Please try again.';
      return;
    }
    const email = this.pendingVerificationEmail;
    this.adminAuth.setContactInfo({
      email,
      phone: this.profileContactPhone.trim(),
    });
    this.showVerificationCode = false;
    this.pendingVerificationEmail = '';
    this.pendingVerificationSentCode = '';
    this.verificationCode = '';
    this.savedContactEmail = email;
    this.savedContactPhone = this.profileContactPhone.trim();
    this.profileSuccessMessage = 'Email verified and contact info saved.';
    this.audit.addEntry('Verified and updated contact email', email);
  }

  cancelEmailVerification(): void {
    this.showVerificationCode = false;
    this.pendingVerificationEmail = '';
    this.pendingVerificationSentCode = '';
    this.verificationCode = '';
    this.profileContactEmail = this.savedContactEmail;
    this.profileSuccessMessage = '';
    this.profileErrorMessage = '';
  }

  confirmPhoneVerification(): void {
    this.profileErrorMessage = '';
    const code = this.phoneVerificationCode.trim();
    if (!code) {
      this.profileErrorMessage = 'Enter the OTP from your phone.';
      return;
    }
    if (code !== this.pendingPhoneSentCode) {
      this.profileErrorMessage = 'Incorrect verification code. Please try again.';
      return;
    }
    const phone = this.pendingVerificationPhone;
    this.adminAuth.setContactInfo({
      email: this.profileContactEmail.trim(),
      phone,
    });
    this.showPhoneVerification = false;
    this.pendingVerificationPhone = '';
    this.pendingPhoneSentCode = '';
    this.phoneVerificationCode = '';
    this.savedContactPhone = phone;
    this.profileSuccessMessage = 'Phone verified and contact info saved.';
    this.audit.addEntry('Verified and updated contact phone', phone);
  }

  cancelPhoneVerification(): void {
    this.showPhoneVerification = false;
    this.pendingVerificationPhone = '';
    this.pendingPhoneSentCode = '';
    this.phoneVerificationCode = '';
    this.profileContactPhone = this.savedContactPhone;
    this.profileSuccessMessage = '';
    this.profileErrorMessage = '';
  }

  toggleChangePassword(): void {
    const opening = !this.showChangePassword;
    if (opening) {
      this.closeChangeUsername();
    }
    this.showChangePassword = opening;
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.passwordError = '';
    this.passwordSuccess = '';
  }

  toggleChangeUsername(): void {
    const opening = !this.showChangeUsername;
    if (opening) {
      this.closeChangePassword();
    }
    this.showChangeUsername = opening;
    this.newUsername = '';
    this.usernameChangePassword = '';
    this.usernameError = '';
    this.usernameSuccess = '';
  }

  private closeChangePassword(): void {
    this.showChangePassword = false;
    this.currentPassword = '';
    this.newPassword = '';
    this.confirmPassword = '';
    this.passwordError = '';
    this.passwordSuccess = '';
  }

  private closeChangeUsername(): void {
    this.showChangeUsername = false;
    this.newUsername = '';
    this.usernameChangePassword = '';
    this.usernameError = '';
    this.usernameSuccess = '';
  }

  requestSaveNewPasswordConfirm(): void {
    this.passwordError = '';
    this.passwordSuccess = '';

    if (!this.currentPassword.trim()) {
      this.passwordError = 'Enter your current password.';
      return;
    }
    if (!this.newPassword.trim()) {
      this.passwordError = 'Enter a new password.';
      return;
    }
    const strengthError = validateStrongPassword(this.newPassword);
    if (strengthError) {
      this.passwordError = strengthError;
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.passwordError = 'New password and confirmation do not match.';
      return;
    }
    if (this.newPassword === this.currentPassword) {
      this.passwordError = 'New password must be different from your current password.';
      return;
    }

    this.openActionConfirm({
      title: 'Update password',
      message:
        'Are you sure you want to update your login password? You will need the new password the next time you sign in.',
      confirmLabel: 'Update password',
      requirePassword: true,
      run: () => this.saveNewPassword(),
    });
  }

  saveNewPassword(): void {
    this.passwordError = '';
    this.passwordSuccess = '';

    if (!this.verifyCurrentAdminPassword(this.currentPassword)) {
      this.passwordError = 'Current password is incorrect.';
      return;
    }

    if (!this.adminAuth.adminLoginChangeEnabled) {
      this.clearPasswordChangeForm();
      return;
    }

    if (this.currentUser === 'main' || this.currentUser === null) {
      const updated = this.adminAuth.setStoredPassword(this.newPassword);
      if (!updated) {
        this.clearPasswordChangeForm();
        return;
      }
    } else {
      const ok = this.adminAuth.updateCoAdmin(this.currentUser.email, { password: this.newPassword });
      if (!ok) {
        this.passwordError = 'Could not update password. Check that it meets all strength requirements.';
        return;
      }
    }

    this.audit.addEntry('Changed password', '');
    this.passwordSuccess = 'Password updated. Use it the next time you sign in.';
    this.clearPasswordChangeForm();
  }

  private clearPasswordChangeForm(): void {
    this.closeChangePassword();
  }

  requestSaveUsernameConfirm(): void {
    this.usernameError = '';
    this.usernameSuccess = '';

    const username = this.newUsername.trim().toLowerCase();
    if (!username) {
      this.usernameError = 'Enter a new username.';
      return;
    }
    if (username.length < 4) {
      this.usernameError = 'Username must be at least 4 characters.';
      return;
    }
    if (!/^[a-z0-9._-]+$/i.test(username)) {
      this.usernameError = 'Username may only contain letters, numbers, dots, hyphens, and underscores.';
      return;
    }
    if (this.adminAuth.isUsernameTaken(username, this.adminAuth.getLoginUsername())) {
      this.usernameError = 'This username is already in use.';
      return;
    }
    if (!this.usernameChangePassword.trim()) {
      this.usernameError = 'Enter your current admin password.';
      return;
    }
    if (!this.verifyCurrentAdminPassword(this.usernameChangePassword)) {
      this.usernameError = 'Current admin password is incorrect.';
      return;
    }

    this.openActionConfirm({
      title: 'Change username',
      message:
        'Are you sure you want to change your login username? You must use the new username the next time you sign in.',
      confirmLabel: 'Change username',
      requirePassword: true,
      run: () => this.saveUsername(username),
    });
  }

  private saveUsername(username: string): void {
    if (!this.adminAuth.adminLoginChangeEnabled) {
      this.closeChangeUsername();
      return;
    }

    const previous = this.adminAuth.getLoginUsername();
    const updated = this.adminAuth.setLoginUsername(username);
    if (!updated) {
      this.closeChangeUsername();
      return;
    }

    this.usernameSuccess = 'Username updated. Use it the next time you sign in.';
    this.usernameError = '';
    this.closeChangeUsername();
    this.audit.addEntry('Changed login username', `${previous} → ${username}`);
  }
}
