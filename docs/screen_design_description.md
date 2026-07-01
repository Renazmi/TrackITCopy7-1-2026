# TrackIT Screen Design Description

This document describes each major screen of the TrackIT application using the format: Screen No., Screen Name, Narrative Overview, and Screen Layout. Use this text in your documentation and add screenshots where needed.

---

## Screen No. 1

**Screen Name:**  
Admin Login

**Narrative Overview:**  
The Admin Login screen is the entry point of the TrackIT application. It is displayed when the user opens the application or when no valid session exists. The screen allows the administrator to authenticate by entering an email (username) and password. A “Remember this device” checkbox is available for convenience. A “Forgot password?” link opens a recovery overlay where the user can enter an email, username, or phone number to recover account access. Upon successful authentication, the user is redirected to the Dashboard. The screen uses a full-screen dark background with an animated network visualization (lines and nodes in white and red) and a centered, glass-style login card that contains the TrackIT logo, welcome text, and the sign-in form. The design emphasizes clarity and a modern, professional look while keeping the focus on the login form.

**Screen Layout:**  
- Full-viewport wrapper with dark radial gradient background (#020310 to #050508 to #000000).
- Decorative layer: Animated SVG network (connection lines and nodes) and optional glow circles, non-interactive and low opacity.
- Center content area (login panel): Vertically and horizontally centered.
  - Login card: Rounded, semi-transparent panel with subtle border and backdrop blur. Contains:
    - Header: “Welcome to” text, TrackIT logo image, “Sign in with your admin credentials” subtitle.
    - Form: Email input (floating label), Password input with Show/Hide toggle, Remember this device checkbox, “Forgot password?” link, “Sign in to dashboard” primary button, and error message area when login fails.
- Footer/copyright: “© 2026 TrackIT. All rights reserved.” at bottom of viewport.
- Forgot password overlay (when opened): Full-screen dimmed overlay with a centered panel containing title “Recover account,” description, text input for email/username/phone, Cancel and “Send recovery” buttons, and close button.

---

## Screen No. 2

**Screen Name:**  
Dashboard

**Narrative Overview:**  
The Dashboard is the main home screen shown after successful admin login. It gives the administrator an at-a-glance view of key metrics and quick access to all modules. Summary cards display counts such as total officers, total events, attendance-related statistics, and reports. The layout is consistent with the rest of the application: a fixed sidebar for navigation and a main content area that scrolls if needed. The Dashboard helps the admin understand the current state of the organization and navigate to Officers, Events, Attendance, Reports, Message, Outstanding (Ranking), and Settings. A Logout button is always available at the bottom of the sidebar.

**Screen Layout:**  
- Full-viewport wrapper with same dark background and decorative network visualization as other authenticated screens.
- Split layout: Sidebar (left) + Main content (right).
  - **Sidebar:** Fixed or sticky. TrackIT logo at top; vertical list of nav items (Dashboard, Officers, Events, Attendance, Outstanding, Message, Reports, Settings), each with icon and label; Dashboard item highlighted as active; Logout button at bottom with icon and “Logout” label.
  - **Main content (page-main):** Scrollable. Page header with title “Dashboard” (and optional short description). Below, a grid or list of summary cards showing figures (e.g., Officers count, Events count, Attendance or Reports summaries). Cards may include short labels and numbers; some may link to the corresponding module. Layout is responsive (e.g., multiple columns on desktop, fewer on mobile).

---

## Screen No. 3

**Screen Name:**  
Officers

**Narrative Overview:**  
The Officers screen allows the administrator to view, add, edit, and delete organization officers. The main view shows a list or grid of officer cards (or rows), each displaying officer name, position, organization, section, and often attendance count or other key info. A primary action button (e.g., “Add Officer”) opens a form or modal to create a new officer. Each officer card/row typically has Edit and Delete actions. Edit opens a form pre-filled with the officer’s data; Delete opens a confirmation dialog. The screen may include search or filter (e.g., by organization or section) to locate officers quickly. The layout follows the standard authenticated pattern: sidebar on the left, main content on the right with a page header and then the officers list and actions.

**Screen Layout:**  
- Same global structure as Dashboard: full-viewport dark background, network decoration, split layout with sidebar and main content.
  - **Sidebar:** Same as Dashboard; Officers nav item is active.
  - **Main content:** Page header with title “Officers” and short description. Toolbar or top area with “Add Officer” (or “Add”) button and optional search/filter. Body: list or grid of officer cards. Each card shows avatar/placeholder, name, position, organization, section, optional attendance count, and Edit/Delete (or View) buttons. On smaller screens, sidebar may collapse or become a horizontal strip; officer list may stack in a single column.
- **Add/Edit Officer modal or inline form:** Title (“Add Officer” or “Edit Officer”). Fields: Name, Position, Email, Year level, Section, Organization (dropdown), optional Student ID, Phone, Profile picture upload, Bio, Achievements, Hobby. Buttons: Save/Update and Cancel/Close.
- **Delete confirmation dialog:** Message asking to confirm deletion of the officer; Confirm and Cancel buttons.

---

## Screen No. 4

**Screen Name:**  
Events

**Narrative Overview:**  
The Events screen is used to create, view, edit, and manage events (e.g., meetings, workshops). The main area shows a list of events, often with tabs or filters for Upcoming, Current, and Previous. Each event row or card shows title, date, time, venue, status, and counts such as officers attended and attendees scanned. An “Add Event” or “Create Event” button opens a form to create a new event. Selecting an event may open a detail view or edit form where the admin can update details, assign or unassign officers, set time-in window and late threshold, and view or generate the event QR code. The screen supports the full event lifecycle and ties into the Attendance module for recording scans.

**Screen Layout:**  
- Same global structure: dark background, sidebar, main content.
  - **Sidebar:** Same navigation; Events item is active.
  - **Main content:** Page header “Events” with description. Toolbar with “Add Event” button and optional filter/tabs (Upcoming / Current / Previous). Body: list or grid of event cards. Each card shows event title, date, time, venue, status badge, officer/attendee counts, and actions (View, Edit, optional QR code, Mark as done, Delete/Cancel). List may be sortable or filterable.
- **Add/Edit Event form (modal or full section):** Title, Date, Time, Venue, Assign all officers (toggle), Officer multi-select or “Assign all,” optional Event image, Time-in window (start/end), Late threshold, “Expire QR when event done” (toggle). Buttons: Save/Create and Cancel.
- **Event detail / QR view:** Event summary and a displayed QR code for attendance scanning; optional copy or print.

---

## Screen No. 5

**Screen Name:**  
Attendance

**Narrative Overview:**  
The Attendance screen is used to view and record attendance for a selected event, for both officers and attendees (students). The admin first selects an event from a dropdown or list. The screen then shows two main areas: officer attendance (who among assigned officers has timed in/out, with timestamps) and attendee attendance, often grouped by section (e.g., 1A, 2B) with counts like “30/40” and a list or table of students with time-in, time-out, and optional selfie. The admin can add or edit officer and attendee records, and may have the option to import a student roster (e.g., Excel) to define section totals. The layout keeps the event selector prominent and uses tables or cards for officer and per-section attendee data.

**Screen Layout:**  
- Same global structure: dark background, sidebar, main content.
  - **Sidebar:** Same navigation; Attendance item is active.
  - **Main content:** Page header “Attendance” with description. Event selector (dropdown or list) at top. Below, two main sections (or tabs):
    - **Officer attendance:** Table or list with columns such as Officer name, Section, Time-in, Time-out, Actions. Optional “Add officer attendance” or inline edit.
    - **Attendee attendance:** Section selector or list of sections. For each section: section code, count (e.g., 30/40), and table/list of attendees with Name, Student ID, Time-in, Time-out, optional Selfie thumbnail. Optional “Add attendee” or “Import roster” (Excel) to set section totals and names.
- Modals or inline forms for adding/editing officer or attendee records as needed.
- On small screens, tables may scroll horizontally or collapse into card layout.

---

## Screen No. 6

**Screen Name:**  
Reports

**Narrative Overview:**  
The Reports screen displays officer-submitted reports such as meeting minutes and accomplishment reports. The admin can view, add, edit, and delete reports. The main view is a list of reports showing title, type (e.g., Minutes, Accomplishment, Other), officer name, date, and optionally linked event. Clicking a report opens its full content. An “Add Report” button opens a form where the admin enters or selects the officer, report type, title, content, and optional event link. Filters by type or officer may be available. The screen supports transparency and record-keeping for the organization.

**Screen Layout:**  
- Same global structure: dark background, sidebar, main content.
  - **Sidebar:** Same navigation; Reports item is active.
  - **Main content:** Page header “Reports” with description. Toolbar with “Add Report” and optional type/officer filter. Body: list of report cards or rows. Each item shows title, type badge, officer name, date, optional event; click to expand or open detail. Actions: View, Edit, Delete.
- **Add/Edit Report form (modal or section):** Officer (dropdown), Type (Minutes / Accomplishment / Other), Title, Content (multiline text), optional Event (dropdown). Buttons: Save/Submit and Cancel.
- **Report detail view:** Full title, type, officer, date, content, and optional event; Edit and Delete from here if offered.

---

## Screen No. 7

**Screen Name:**  
Message (Chat)

**Narrative Overview:**  
The Message screen is the in-app group chat between the admin and officers. The admin sees a chronological list of messages; each message shows sender name, role (admin/officer), text, optional image or video, and timestamp. @mentions of officers (e.g., @Name - 3D) may be highlighted. At the bottom, a text input and Send button allow the admin to type and send messages; optional buttons to attach image or video and to open an @mention picker. The list of participants (officers and admin) may be shown in a sidebar or dropdown for reference and @mentions. The layout is conversation-focused with a scrollable message area and fixed input at the bottom.

**Screen Layout:**  
- Same global structure: dark background, sidebar, main content.
  - **Sidebar:** Same navigation; Message item is active.
  - **Main content:** Page header “Message” or “Chat” with short description. Chat area: scrollable message list (messages in chronological order, each with avatar/icon, sender name, role label, message body, optional media, timestamp). Input area (fixed at bottom): text field, optional @ button for mentions, optional attach image/video, Send button. Optional right panel or dropdown listing chat participants (admin and officers with name and section) for @mentions.
- On mobile, participant list may be in a drawer or modal.

---

## Screen No. 8

**Screen Name:**  
Outstanding (Ranking)

**Narrative Overview:**  
The Outstanding (Ranking) screen shows officers ranked by performance, typically by attendance count or a similar metric. It helps the admin identify top performers and outstanding officers. The main content is a ranked list (e.g., 1, 2, 3…) with each officer’s name, position, organization, section, attendance count, and optional badge or medal. The list is read-only from this screen; data is derived from Officers and Attendance. The layout is simple: page title and description, then the ranked list in a table or card format.

**Screen Layout:**  
- Same global structure: dark background, sidebar, main content.
  - **Sidebar:** Same navigation; Outstanding (or Ranking) item is active.
  - **Main content:** Page header “Outstanding” or “Ranking” with short description. Body: ordered list or table. Each row/card shows rank number, officer name, position, organization, section, attendance count (and optionally other metrics). Optional medal or trophy icon for top ranks. No add/edit from this screen; navigation to Officers or Attendance for data changes.

---

## Screen No. 9

**Screen Name:**  
Settings

**Narrative Overview:**  
The Settings screen allows the administrator to manage account and application preferences. It is divided into sections: Profile & contact (display name, contact email, phone, profile picture); Password (change password); Appearance (dark/light mode toggle); Organizations (add, edit, delete organizations, set default); and Co-admins (add or remove co-administrator accounts). Each section has a clear heading and, where applicable, forms and action buttons (e.g., Save changes, Change password, Add organization, Add co-admin). Success or error messages may appear after actions. The layout is a single scrollable page with distinct blocks for each section, keeping the same sidebar as the rest of the app.

**Screen Layout:**  
- Same global structure: dark background, sidebar, main content.
  - **Sidebar:** Same navigation; Settings item is active.
  - **Main content:** Page header “Settings” with description “Manage app and account settings.” Scrollable content divided into sections (each with title and optional icon):
    - **Profile & contact:** Profile picture (with “Change photo”), Display name, Contact email, Contact phone, “Save changes” button.
    - **Password:** Current password, New password, Confirm new password, “Change password” button.
    - **Appearance:** “Dark mode” label and toggle (on = dark theme, off = light theme).
    - **Organizations:** List of organizations with name and optional logo; Add organization button; per-organization Edit/Delete and optional “Set as default.”
    - **Co-admins:** List of co-admins (email, display name); Add co-admin (email, password, display name); Remove per co-admin.
  - Modals or inline forms for Add/Edit organization and Add co-admin; confirmation for Delete and Remove co-admin.
  - **Logout** remains in sidebar; optional “Logout” confirmation dialog (same as on other screens).

---

## Screen No. 10

**Screen Name:**  
Logout Confirmation Dialog

**Narrative Overview:**  
When the admin clicks Logout in the sidebar, a confirmation dialog appears to prevent accidental sign-out. The dialog asks the user to confirm that they want to log out. On confirm, the session is cleared and the user is redirected to the Admin Login screen (Screen No. 1). On cancel, the dialog closes and the user remains on the current screen. This dialog can appear from any authenticated screen (Dashboard, Officers, Events, Attendance, Reports, Message, Outstanding, Settings).

**Screen Layout:**  
- Full-screen overlay (semi-transparent dark background) with a centered modal dialog.
- Dialog: Small card with icon (e.g., logout or warning), title such as “Log out?” or “Confirm Logout,” short message (e.g., “Are you sure you want to sign out?”), and two buttons: “Cancel” (secondary) and “Log out” or “Confirm” (primary, often red or accent color). Clicking outside the dialog or Cancel closes it without logging out.

---

*End of Screen Design Description*
