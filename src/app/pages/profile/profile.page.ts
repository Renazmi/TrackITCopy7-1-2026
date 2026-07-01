import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { AccessControlService } from '../../services/access-control.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar],
})
export class ProfilePage implements OnInit {
  constructor(
    private router: Router,
    private access: AccessControlService
  ) {}

  ngOnInit(): void {
    if (this.access.isStudent()) {
      this.router.navigate(['/settings'], { replaceUrl: true });
    }
  }
}
