import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  gridOutline,
  calendarOutline,
  checkmarkCircleOutline,
  trophyOutline,
  checkboxOutline,
  personOutline,
  logOutOutline,
} from 'ionicons/icons';
import { AccessControlService } from '../../services/access-control.service';
import { StudentAuthService } from '../../services/student-auth.service';
import { ThemeService } from '../../services/theme.service';

export type StudentNavPage = 'dashboard' | 'events' | 'outstanding' | 'voting' | 'profile';

interface StudentNavLink {
  id: StudentNavPage;
  label: string;
  route: string;
  icon: string;
}

@Component({
  selector: 'app-student-top-nav',
  standalone: true,
  imports: [CommonModule, IonIcon],
  templateUrl: './student-top-nav.component.html',
  styleUrls: ['./student-top-nav.component.scss'],
})
export class StudentTopNavComponent {
  @Input({ required: true }) activePage!: StudentNavPage;

  readonly links: StudentNavLink[] = [
    { id: 'dashboard', label: 'Dashboard', route: '/home', icon: 'grid-outline' },
    { id: 'events', label: 'Events', route: '/events/list', icon: 'calendar-outline' },
    { id: 'outstanding', label: 'Outstanding', route: '/ranking', icon: 'trophy-outline' },
    { id: 'voting', label: 'Voting', route: '/vote', icon: 'checkbox-outline' },
    { id: 'profile', label: 'Profile', route: '/profile', icon: 'person-outline' },
  ];

  get visibleLinks(): StudentNavLink[] {
    return this.links.filter(
      (link) => link.id !== 'voting' || this.access.canAccessModule('voting')
    );
  }

  constructor(
    private router: Router,
    private access: AccessControlService,
    private studentAuth: StudentAuthService,
    private themeService: ThemeService
  ) {
    addIcons({
      gridOutline,
      calendarOutline,
      checkmarkCircleOutline,
      trophyOutline,
      checkboxOutline,
      personOutline,
      logOutOutline,
    });
  }

  get displayName(): string {
    return this.access.getDisplayName();
  }

  navigate(route: string): void {
    if (this.router.url.split('?')[0] !== route) {
      void this.router.navigateByUrl(route);
    }
  }

  logout(): void {
    this.access.clearAllSessions();
    this.themeService.applyLoginTheme();
    void this.router.navigate(['/']);
  }
}
