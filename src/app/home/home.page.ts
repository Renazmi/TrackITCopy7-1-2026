import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowForwardOutline,
  calendarOutline,
  gridOutline,
  locationOutline,
  timeOutline,
} from 'ionicons/icons';
import { StudentAuthService } from '../services/student-auth.service';
import { AdminTopNavComponent } from '../components/admin-top-nav/admin-top-nav.component';
import { ThemeService } from '../services/theme.service';
import { EventItem, EventStatus, EventsService } from '../services/events.service';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [CommonModule, IonContent, IonIcon, AdminTopNavComponent],
})
export class HomePage implements OnInit {
  studentId = '';
  studentName = '';

  constructor(
    private router: Router,
    private studentAuth: StudentAuthService,
    public eventsService: EventsService,
    private themeService: ThemeService
  ) {
    addIcons({
      arrowForwardOutline,
      calendarOutline,
      gridOutline,
      locationOutline,
      timeOutline,
    });
  }

  ngOnInit(): void {
    this.themeService.applyForCurrentUser();

    if (this.studentAuth.getPendingProfileStudent()) {
      this.router.navigate(['/']);
      return;
    }

    const current = this.studentAuth.getCurrentStudentAccount();
    if (!current) {
      this.router.navigate(['/']);
      return;
    }

    if (this.studentAuth.needsProfileCompletion(current)) {
      this.studentAuth.setPendingProfileCompletion(current.studentId);
      this.studentAuth.clearCurrentStudent();
      this.router.navigate(['/']);
      return;
    }

    this.studentId = current.studentId;
    this.studentName = this.studentAuth.getCurrentStudentDisplayName() || this.studentAuth.getFullName(current);
  }

  get todayLabel(): string {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  get ongoingEvents(): EventItem[] {
    return this.eventsForStatus('current');
  }

  get upcomingEvents(): EventItem[] {
    return this.eventsForStatus('upcoming');
  }

  get doneEvents(): EventItem[] {
    return this.eventsForStatus('previous');
  }

  private eventsForStatus(status: EventStatus): EventItem[] {
    const list = this.eventsService.events.filter((event) => !event.cancelled && event.status === status);

    if (status === 'previous') {
      return list.sort(
        (a, b) =>
          b.whenDate.localeCompare(a.whenDate) || (b.whenTime || '').localeCompare(a.whenTime || '')
      );
    }

    return list.sort(
      (a, b) =>
        a.whenDate.localeCompare(b.whenDate) || (a.whenTime || '').localeCompare(b.whenTime || '')
    );
  }

  formatEventShortDate(dateStr: string): string {
    const date = new Date(`${dateStr}T12:00:00`);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  formatEventTime(timeStr?: string): string {
    if (!timeStr) {
      return 'All day';
    }
    const date = new Date(`1970-01-01T${timeStr}`);
    return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }

  goToEvents(): void {
    void this.router.navigate(['/events/list']);
  }
}
