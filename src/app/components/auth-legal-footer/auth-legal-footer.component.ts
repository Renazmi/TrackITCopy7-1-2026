import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';
import {
  AUTH_LEGAL_CONSENT_TEXT,
  AUTH_LEGAL_DOCUMENTS,
  AuthLegalDocument,
  AuthLegalDocumentId,
} from './auth-legal.constants';

@Component({
  selector: 'app-auth-legal-footer',
  standalone: true,
  imports: [CommonModule, IonIcon],
  templateUrl: './auth-legal-footer.component.html',
  styleUrls: ['./auth-legal-footer.component.scss'],
})
export class AuthLegalFooterComponent {
  @Input() variant: 'dark' | 'light' = 'dark';
  @Input() showConsent = false;

  readonly currentYear = new Date().getFullYear();
  readonly consentText = AUTH_LEGAL_CONSENT_TEXT;

  activeDocument: AuthLegalDocument | null = null;

  constructor() {
    addIcons({ closeOutline });
  }

  openDocument(id: AuthLegalDocumentId, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.activeDocument = AUTH_LEGAL_DOCUMENTS[id];
  }

  closeDocument(): void {
    this.activeDocument = null;
  }
}
