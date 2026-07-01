# Definition of Terms

This section provides definitions of key terms, acronyms, and concepts used throughout this study and the TrackIT system.

## A

**Admin** – Short for Administrator. The primary user of the TrackIT system who has full access to all modules and functions. The admin manages organizations, officers, events, attendance, reports, and system settings. Also referred to as the main administrator or primary user.

**Admin Authentication** – The process of verifying admin credentials (username and password) to grant access to the TrackIT dashboard. Authentication is handled by the AdminAuthService and credentials are stored securely in browser localStorage.

**Angular** – A TypeScript-based web application framework developed by Google. TrackIT uses Angular as its core framework for building the single-page application (SPA) with component-based architecture.

**Angular Services** – Reusable classes in Angular that encapsulate business logic and data management. In TrackIT, services such as OfficersService, EventsService, and AttendanceService handle data operations and persistence.

**Attendee** – A student or participant who attends an event. Attendees are scanned using QR codes or student IDs during events, and their attendance is recorded in the AttendeeAttendanceRecord table. Distinguished from officers who have organizational roles.

**Attendee Attendance Record** – A data record that captures an attendee's (student's) presence at a specific event, including their name, student ID, section, time-in timestamp, optional time-out timestamp, and optional selfie image.

**Attendance** – The act of being present at an event. In TrackIT, attendance is tracked for both officers and attendees (students) through time-in and time-out mechanisms, with records stored per event and section.

**Attendance Count** – A numerical value representing the total number of events an officer has attended. This count is maintained per officer and used for ranking and performance evaluation.

**Audit Entry** – A log record that captures administrative actions performed in the system, including the user who performed the action, timestamp, action type, and additional details. Used for transparency and accountability.

**Audit Trail** – A chronological record of all administrative actions and changes made within the TrackIT system. Maintained by the AuditTrailService to provide a complete history of system modifications.

## C

**Chat Message** – A communication entry in the TrackIT messaging system. Messages can include text, images, videos, and @mentions of officers or admin. Messages are attributed to a sender (admin or officer) and stored with timestamps.

**Chat Participant** – A user who can send and receive messages in the TrackIT chat system. Participants include the admin (ID: 0) and officers (using their officer IDs). Each participant has a role, name, position, and optional section/year level information.

**Co-Admin** – Short for Co-Administrator. A secondary administrator account created by the main admin. Co-admins have their own login credentials (email and password) and can access the TrackIT system with administrative privileges, though they are tracked separately from the main admin account.

**Current User** – The currently logged-in administrator in the TrackIT system. Can be either the main admin (represented as 'main') or a co-admin (represented by their email and display name).

## D

**Dashboard** – The main landing page of the TrackIT system after login. The dashboard displays summary statistics, quick access cards, and overview information about officers, events, attendance, reports, and other key metrics.

**Daily Attendance Count** – A numerical value representing the number of daily attendance records for an officer. Distinguished from total attendance count, this metric focuses on day-to-day participation.

**Dark Mode** – A user interface theme option in TrackIT that uses dark backgrounds (#050608) with light text (#FFFFFF) and red accents. This is the default theme, designed to reduce eye strain and provide a modern appearance.

## E

**Event** – A scheduled activity or gathering organized by the organization. Events have a title, date, time, venue, assigned officers, and status (upcoming, current, or previous). Events can generate QR codes for attendance tracking and have configurable time windows for on-time and late arrivals.

**Event Status** – The current state of an event, which can be one of three values: "upcoming" (scheduled for the future), "current" (happening now or in progress), or "previous" (completed or past).

**Event Officer Assignment** – The process of assigning specific officers to an event. Officers can be assigned individually or all officers can be assigned at once using the "assign all" option. Assignments are stored in the event_officers junction table.

**Excel Import** – The functionality that allows administrators to upload Excel files containing student roster data. The system parses these files to populate section codes and student information, which is then used for attendance tracking and section management.

## I

**Ionic** – A mobile and web application framework used to build TrackIT. Ionic provides UI components, navigation, and cross-platform capabilities, working in conjunction with Angular to create a responsive web application.

**Ionicons** – The official icon library for Ionic Framework. TrackIT uses Ionicons in the outline style consistently throughout the application for navigation, actions, and visual indicators.

**localStorage** – A browser-based storage mechanism that persists data locally on the user's device. TrackIT uses localStorage to store all application data, including officers, events, attendance records, reports, organizations, and system settings. Data persists across browser sessions.

## L

**Light Mode** – An optional user interface theme in TrackIT that uses light backgrounds (#F5F5F5) with dark text (#1A1A1A) and white cards. Users can switch between dark mode and light mode in the Settings module.

## O

**Officer** – A member of an organization who holds a specific position (e.g., President, Vice President, Secretary, Treasurer). Officers are managed in the TrackIT system with profiles including name, email, position, year level, section, organization affiliation, attendance statistics, and optional profile information.

**Officer Attendance Record** – A data record that captures an officer's presence at a specific event, including the event ID, officer ID, officer name, section, time-in timestamp, and optional time-out timestamp.

**Organization** – A group or entity that officers belong to. In TrackIT, organizations (e.g., "Tera", "Obra") can be created and managed, with officers assigned to specific organizations. Each organization can have a name and optional logo.

## Q

**QR Code** – Short for Quick Response Code. A two-dimensional barcode that can be scanned to quickly identify events, officers, or attendees. In TrackIT, QR codes are generated for events and can be scanned to record attendance. QR codes can be configured to expire when an event is marked as done.

## R

**Ranking** – A feature in TrackIT that evaluates and displays officers based on their performance metrics, primarily attendance counts. Officers are ranked to identify outstanding performers and recognize achievements.

**Report** – A document submitted by an officer containing information about meetings, accomplishments, or other activities. Reports can be of type "minutes", "accomplishment", or "other", and can optionally be linked to a specific event. Reports include title, content, officer information, and timestamps.

**Roster** – A list of students organized by section. Rosters are typically imported from Excel files and contain student names and student IDs. Rosters are used to track total students per section and validate attendee attendance records.

## S

**Section** – A subdivision of students typically organized by year level and letter designation (e.g., "1A", "2B", "3C", "4D"). Sections are used to organize officers and attendees, track attendance by section, and manage student rosters.

**Section Code** – A unique identifier for a section, typically combining a year level (1-4) with a letter (A-D), resulting in codes like "1A", "2B", "3C", "4D". Section codes are used throughout the system to categorize and filter data.

**Selfie** – An optional photograph taken by an attendee during attendance scanning. Selfies are stored as image URLs or data URLs and can be displayed in attendance records to verify attendee identity.

**SPA** – Short for Single-Page Application. A web application that loads a single HTML page and dynamically updates content without full page reloads. TrackIT is built as an SPA using Angular and Ionic.

**Student ID** – A unique identifier assigned to a student. Student IDs are used to identify attendees during attendance scanning and are stored in both officer profiles (if applicable) and attendee attendance records.

## T

**Theme** – The visual appearance and color scheme of the TrackIT interface. The system supports two themes: dark mode (default) and light mode. Theme selection is managed by the ThemeService and persists across sessions.

**Time-In** – The timestamp recorded when an officer or attendee arrives at an event. Time-in records are used to track attendance and determine if arrivals are on-time or late based on configured time windows.

**Time-In Window** – A configurable time range (start and end times) during which attendance scans are considered "on-time". Scans outside this window may be marked as late, depending on the event's late threshold setting.

**Time-Out** – An optional timestamp recorded when an officer or attendee leaves an event. Time-out records provide complete attendance tracking and duration information.

**TrackIT** – The name of the system developed in this study. TrackIT is a web-based administrative dashboard for managing organizations, officers, events, attendance tracking, reports, and communication within student organizations.

**TypeScript** – A programming language that extends JavaScript with static typing. TrackIT is developed using TypeScript, which provides better code organization, error detection, and development experience compared to plain JavaScript.

## Y

**Year Level** – The academic year a student or officer is currently in, typically represented as "1", "2", "3", or "4" (first year through fourth year). Year level is used in conjunction with section to create section codes and organize officers and attendees.
