import { Component } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { OrganizationOfficersPanelComponent } from '../../components/organization-officers-panel/organization-officers-panel.component';
import { IonContent, ViewWillEnter } from '@ionic/angular/standalone';
import { OfficersService } from '../../services/officers.service';

@Component({
  selector: 'app-organizations',
  standalone: true,
  imports: [IonContent, AdminTopNavComponent, OrganizationOfficersPanelComponent],
  templateUrl: './organizations.page.html',
  styleUrls: ['./organizations.page.scss'],
})
export class OrganizationsPage implements ViewWillEnter {
  constructor(private officersService: OfficersService) {}

  ionViewWillEnter(): void {
    this.officersService.refreshOfficersFromStorage();
  }
}
