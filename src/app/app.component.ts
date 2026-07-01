import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { IonApp, IonIcon, IonRouterOutlet } from '@ionic/angular/standalone';
import { AnimationController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { desktopOutline } from 'ionicons/icons';
import { filter, Subscription } from 'rxjs';
import { ThemeService } from './services/theme.service';
import { ADMIN_MIN_VIEWPORT_WIDTH, ADMIN_VIEWPORT_RESTRICTION_ENABLED, isAdminViewportRestrictedUrl } from './utils/viewport';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  imports: [CommonModule, IonApp, IonIcon, IonRouterOutlet],
})
export class AppComponent implements OnInit, OnDestroy {
  readonly minViewportWidth = ADMIN_MIN_VIEWPORT_WIDTH;
  currentViewportWidth = this.getViewportWidth();
  showViewportRestriction = false;

  private routerSub?: Subscription;

  constructor(
    private animationCtrl: AnimationController,
    private themeService: ThemeService,
    private router: Router
  ) {
    addIcons({ desktopOutline });
  }

  ngOnInit(): void {
    this.evaluateViewportRestriction();
    this.routerSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.evaluateViewportRestriction());
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.evaluateViewportRestriction();
  }

  /** Smooth fade-in / fade-out page transition */
  pageTransition = (baseEl: HTMLElement, opts?: { enteringEl?: HTMLElement; leavingEl?: HTMLElement; direction?: string }): any => {
    const duration = 320;
    const easing = 'ease-in-out';
    const leaving = this.animationCtrl
      .create()
      .addElement(opts?.leavingEl ?? baseEl)
      .duration(duration)
      .easing(easing)
      .fromTo('opacity', '1', '0');
    const entering = this.animationCtrl
      .create()
      .addElement(opts?.enteringEl ?? baseEl)
      .duration(duration)
      .easing(easing)
      .fromTo('opacity', '0', '1');
    return this.animationCtrl
      .create()
      .duration(duration)
      .easing(easing)
      .addAnimation([leaving, entering]);
  };

  private getViewportWidth(): number {
    return typeof window !== 'undefined' ? window.innerWidth : ADMIN_MIN_VIEWPORT_WIDTH;
  }

  private evaluateViewportRestriction(): void {
    this.currentViewportWidth = this.getViewportWidth();
    if (!ADMIN_VIEWPORT_RESTRICTION_ENABLED) {
      this.showViewportRestriction = false;
      return;
    }
    const tooNarrow = this.currentViewportWidth < ADMIN_MIN_VIEWPORT_WIDTH;
    const restrictedRoute = isAdminViewportRestrictedUrl(this.router.url);
    this.showViewportRestriction = tooNarrow && restrictedRoute;
  }
}
