import { Component } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { moonOutline, sunnyOutline } from 'ionicons/icons';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-auth-theme-toggle',
  standalone: true,
  imports: [IonIcon],
  templateUrl: './auth-theme-toggle.component.html',
  styleUrls: ['./auth-theme-toggle.component.scss'],
})
export class AuthThemeToggleComponent {
  constructor(public themeService: ThemeService) {
    addIcons({ moonOutline, sunnyOutline });
  }

  get isDarkMode(): boolean {
    return this.themeService.isDarkMode;
  }

  onDarkModeToggle(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.themeService.setLoginDarkMode(input.checked);
  }
}
