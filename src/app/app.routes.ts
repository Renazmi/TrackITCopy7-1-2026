import { Routes } from '@angular/router';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/admin-login/admin-login.page').then((m) => m.AdminLoginPage),
  },
  {
    path: 'home',
    canActivate: [roleGuard],
    data: { accessModule: 'dashboard' },
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'login',
    redirectTo: '',
    pathMatch: 'full',
  },
  {
    path: 'vote',
    canActivate: [roleGuard],
    data: { accessModule: 'voting' },
    loadComponent: () => import('./pages/student-vote/student-vote.page').then((m) => m.StudentVotePage),
  },
  {
    path: 'dashboard',
    canActivate: [roleGuard],
    data: { accessModule: 'dashboard' },
    loadComponent: () => import('./pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: 'officers',
    canActivate: [roleGuard],
    data: { accessModule: 'officers' },
    loadComponent: () => import('./pages/officers/officers.page').then((m) => m.OfficersPage),
  },
  {
    path: 'organizations',
    canActivate: [roleGuard],
    data: { accessModule: 'organizations' },
    loadComponent: () => import('./pages/organizations/organizations.page').then((m) => m.OrganizationsPage),
  },
  {
    path: 'events',
    redirectTo: 'events/list',
    pathMatch: 'full',
  },
  {
    path: 'events/list',
    canActivate: [roleGuard],
    data: { accessModule: 'events' },
    loadComponent: () => import('./pages/events/events-list.page').then((m) => m.EventsListPage),
  },
  {
    path: 'events/publish',
    canActivate: [roleGuard],
    data: { accessModule: 'events-publish' },
    loadComponent: () => import('./pages/events/events-publish.page').then((m) => m.EventsPublishPage),
  },
  {
    path: 'events/geofence-map',
    canActivate: [roleGuard],
    data: { accessModule: 'events' },
    loadComponent: () => import('./pages/events/events-geofence-map.page').then((m) => m.EventsGeofenceMapPage),
  },
  {
    path: 'attendance',
    redirectTo: 'attendance/records',
    pathMatch: 'full',
  },
  {
    path: 'attendance/records',
    canActivate: [roleGuard],
    data: { accessModule: 'attendance' },
    loadComponent: () => import('./pages/attendance/attendance-records.page').then((m) => m.AttendanceRecordsPage),
  },
  {
    path: 'students',
    canActivate: [roleGuard],
    data: { accessModule: 'students' },
    loadComponent: () => import('./pages/attendance/attendance-setup.page').then((m) => m.AttendanceSetupPage),
  },
  {
    path: 'accounts',
    canActivate: [roleGuard],
    data: { accessModule: 'accounts' },
    loadComponent: () => import('./pages/accounts/accounts.page').then((m) => m.AccountsPage),
  },
  {
    path: 'attendance/setup',
    redirectTo: 'students',
    pathMatch: 'full',
  },
  {
    path: 'profile',
    canActivate: [roleGuard],
    data: { accessModule: 'profile' },
    loadComponent: () => import('./pages/profile/profile.page').then((m) => m.ProfilePage),
  },
  {
    path: 'ranking',
    canActivate: [roleGuard],
    data: { accessModule: 'outstanding' },
    loadComponent: () => import('./pages/ranking/ranking.page').then((m) => m.RankingPage),
  },
  {
    path: 'voting',
    canActivate: [roleGuard],
    data: { accessModule: 'voting' },
    loadComponent: () => import('./pages/voting/voting.page').then((m) => m.VotingPage),
  },
  {
    path: 'reports',
    canActivate: [roleGuard],
    data: { accessModule: 'reports' },
    loadComponent: () => import('./pages/reports/reports.page').then((m) => m.ReportsPage),
  },
  {
    path: 'activity-log',
    canActivate: [roleGuard],
    data: { accessModule: 'activity-log' },
    loadComponent: () => import('./pages/activity-log/activity-log.page').then((m) => m.ActivityLogPage),
  },
  {
    path: 'settings',
    canActivate: [roleGuard],
    data: { accessModule: 'settings' },
    loadComponent: () => import('./pages/settings/settings.page').then((m) => m.SettingsPage),
  },
  {
    path: 'message',
    canActivate: [roleGuard],
    data: { accessModule: 'messages' },
    loadComponent: () => import('./pages/message/message.page').then((m) => m.MessagePage),
  },
  {
    path: 'notifications',
    canActivate: [roleGuard],
    data: { accessModule: 'settings' },
    loadComponent: () => import('./pages/notifications/notifications.page').then((m) => m.NotificationsPage),
  },
  {
    path: 'admin-login',
    loadComponent: () => import('./pages/admin-login/admin-login.page').then((m) => m.AdminLoginPage),
  },
];
