/** Signed-in user type for module access control. */
export type TrackitRole = 'admin' | 'officer' | 'student';

/** App areas that can be allowed or denied per role. */
export type AccessModule =
  | 'dashboard'
  | 'officers'
  | 'organizations'
  | 'events'
  | 'events-publish'
  | 'attendance'
  | 'students'
  | 'accounts'
  | 'outstanding'
  | 'messages'
  | 'voting'
  | 'reports'
  | 'activity-log'
  | 'profile'
  | 'settings';

/** Modules each role may access (per product restriction list). */
export const ROLE_MODULE_ACCESS: Record<TrackitRole, readonly AccessModule[]> = {
  admin: [
    'dashboard',
    'officers',
    'events',
    'events-publish',
    'attendance',
    'students',
    'accounts',
    'outstanding',
    'messages',
    'voting',
    'reports',
    'activity-log',
    'settings',
  ],
  officer: [
    'dashboard',
    'organizations',
    'events',
    'messages',
    'reports',
    'outstanding',
    'voting',
    'settings',
  ],
  student: ['dashboard', 'events', 'organizations', 'outstanding', 'voting', 'profile', 'settings'],
};

/** Default landing route after login or when access is denied. */
export const ROLE_DEFAULT_ROUTE: Record<TrackitRole, string> = {
  admin: '/dashboard',
  officer: '/dashboard',
  student: '/home',
};

/** Login screen for unauthenticated users by intended area. */
export const ROLE_LOGIN_ROUTE: Record<TrackitRole, string> = {
  admin: '/admin-login',
  officer: '/admin-login',
  student: '/',
};

/** Map URL paths (without query) to access modules. First match wins. */
export const PATH_ACCESS_RULES: readonly { prefix: string; module: AccessModule }[] = [
  { prefix: '/home', module: 'dashboard' },
  { prefix: '/vote', module: 'voting' },
  { prefix: '/dashboard', module: 'dashboard' },
  { prefix: '/officers', module: 'officers' },
  { prefix: '/organizations', module: 'organizations' },
  { prefix: '/events/publish', module: 'events-publish' },
  { prefix: '/events/geofence-map', module: 'events' },
  { prefix: '/events', module: 'events' },
  { prefix: '/attendance', module: 'attendance' },
  { prefix: '/students', module: 'students' },
  { prefix: '/accounts', module: 'accounts' },
  { prefix: '/ranking', module: 'outstanding' },
  { prefix: '/message', module: 'messages' },
  { prefix: '/voting', module: 'voting' },
  { prefix: '/reports', module: 'reports' },
  { prefix: '/activity-log', module: 'activity-log' },
  { prefix: '/profile', module: 'profile' },
  { prefix: '/settings', module: 'settings' },
  { prefix: '/notifications', module: 'settings' },
];

export function resolveAccessModule(path: string): AccessModule | null {
  const normalized = path.split('?')[0].split('#')[0];
  for (const rule of PATH_ACCESS_RULES) {
    if (normalized === rule.prefix || normalized.startsWith(`${rule.prefix}/`)) {
      return rule.module;
    }
  }
  return null;
}

export function roleCanAccessModule(role: TrackitRole, module: AccessModule): boolean {
  return ROLE_MODULE_ACCESS[role].includes(module);
}
