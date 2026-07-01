import { Component, Input } from '@angular/core';
import { Router } from '@angular/router';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { constructOutline } from 'ionicons/icons';
import { VOTING_MODULE_DISABLED_MESSAGE } from '../../config/module-flags';

@Component({
  selector: 'app-module-under-development',
  standalone: true,
  imports: [IonIcon],
  templateUrl: './module-under-development.component.html',
  styleUrls: ['./module-under-development.component.scss'],
})
export class ModuleUnderDevelopmentComponent {
  @Input({ required: true }) title = 'Module';
  @Input() message = VOTING_MODULE_DISABLED_MESSAGE;
  @Input() backRoute = '/dashboard';
  @Input() backLabel = 'Go back';

  constructor(private router: Router) {
    addIcons({ constructOutline });
  }

  goBack(): void {
    void this.router.navigateByUrl(this.backRoute);
  }
}
