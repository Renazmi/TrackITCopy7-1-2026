## TrackIT System Architecture

### Overview

TrackIT is a **single-page Ionic/Angular application** that runs entirely in the browser. It is designed as an **admin dashboard** for managing organizations, officers, events, attendance, reports, and chat, with data persisted in **browser `localStorage`** via Angular services.

- **Clients**: Admin (primary), Officers (conceptual role represented through data such as attendance, reports, and chat).
- **Runtime**: Browser (desktop, tablet, mobile) using Ionic + Angular.
- **Persistence**: Browser `localStorage` (no external database/server in the current implementation).

### High-level component layout

- **Presentation Layer (UI / Pages)**
  - Ionic pages such as:
    - `admin-login`, `dashboard`, `officers`, `events`, `attendance`, `reports`, `settings`, `message` (chat), `ranking`.
  - Responsible for:
    - Rendering forms, tables, charts, and dashboards.
    - Handling user interactions (clicks, form submissions, QR flows, filters).
    - Calling service layer methods to read/update data.

- **Service Layer (Domain / Application Logic)**
  - Angular services encapsulate business logic and persistence:
    - `AdminAuthService`: admin credentials, co-admins, profile, and current user.
    - `OrganizationsService`: organizations and default organization.
    - `OfficersService`: CRUD for officers, stats, and integration with audit trail.
    - `EventsService`: event lifecycle, assignment of officers, status, and counts.
    - `AttendanceService`: officer and attendee (student) attendance records and section totals.
    - `SectionsService`: section codes and student rosters (via Excel import).
    - `ReportsService`: officer reports linked to events.
    - `AuditTrailService`: audit log of admin actions.
    - `ChatService`: chat messages and participants (admin + officers).
    - `ThemeService`: light/dark theme selection persisted across sessions.
  - Responsibilities:
    - Validate and transform data coming from the UI.
    - Manage in-memory collections.
    - Persist and load data from `localStorage`.
    - Coordinate cross-cutting concerns (audit logging, derived stats).

- **Persistence Layer (Storage)**
  - Uses browser `localStorage` keys such as:
    - `trackit_officers`, `trackit_events`, `trackit_reports`, `trackit_organizations`,
      `trackit_audit_trail`, `trackit_admin_password`, `trackit_coadmins`,
      `trackit_current_user`, `trackit_admin_contact`, `trackit_theme`, etc.
  - Data model corresponds to the tables defined in `docs/trackit_schema.dbml`.

### Logical deployment view

```mermaid
flowchart LR
  Admin["Admin (browser)"] --> App["Ionic/Angular SPA (TrackIT)"]
  Officer["Officer (conceptual user)\n(via attendance, reports, chat)"] --> App

  App --> Services["Angular Services\n(Business Logic)"]
  Services --> Storage["Browser localStorage\n(Persistence)"]

  Services --> UI["UI Components & Pages"]
  UI --> Services
```

### Data flows (simplified)

- **Admin login & profile**
  - Input: admin credentials, profile settings, contact info.
  - Flow: UI → `AdminAuthService` → `localStorage` (password, contact, display name) → UI (profile display).

- **Organization & officer management**
  - Input: organization details, officer profiles.
  - Flow: UI → `OrganizationsService` / `OfficersService` → `AuditTrailService` (log actions) → `localStorage`.

- **Events & attendance**
  - Input: event details, officer assignments, QR-based scans (officers/students).
  - Flow: UI → `EventsService` / `AttendanceService` → `SectionsService` (section totals) → `localStorage`.
  - Output: dashboards, attendance tables, per-section statistics.

- **Reports & ranking**
  - Input: officer reports (minutes, accomplishments, etc.).
  - Flow: UI → `ReportsService` → `localStorage` → UI (reports list, ranking computations).

- **Chat**
  - Input: messages, mentions, media links.
  - Flow: UI → `ChatService` → in-memory list persisted as needed → UI (conversation history).

- **Theming**
  - Input: admin selects light/dark mode.
  - Flow: UI (Settings) → `ThemeService` → `document.documentElement` attributes/classes + `localStorage` → all pages update appearance.

