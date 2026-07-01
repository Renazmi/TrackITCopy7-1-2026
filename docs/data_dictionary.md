# Data Dictionary

## Table No. 1: Data Dictionary (organizations)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each organization. |
| name | VARCHAR(100) - Name of the organization (e.g., "Tera", "Obra"). |
| logo_url | VARCHAR(255) - Optional URL or path to the organization's logo image. |

## Table No. 2: Data Dictionary (officers)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each officer. |
| name | VARCHAR(100) - Full name of the officer. |
| position | VARCHAR(50) - Role or position held by the officer (e.g., "President", "Secretary", "Treasurer", "Vice President", "Auditor", "P.R.O.", "Member"). |
| email | VARCHAR(150) - Email address of the officer for contact purposes. |
| year_level | VARCHAR(10) - Academic year level of the officer (e.g., "1", "2", "3", "4"). |
| section | VARCHAR(10) - Section letter designation of the officer (e.g., "A", "B", "C", "D"). |
| attendance_count | INT - Total number of events the officer has attended. |
| daily_attendance_count | INT - Number of daily attendance records for the officer. |
| organization_id | INT - Identifier of the organization the officer belongs to (foreign key to organizations table). |
| student_id | VARCHAR(50) - Optional student identification number assigned to the officer. |
| phone | VARCHAR(20) - Optional contact phone number of the officer. |
| profile_picture_url | VARCHAR(255) - Optional URL or path to the officer's profile picture image. |
| bio | TEXT - Optional biographical information or description about the officer. |
| achievements | VARCHAR(500) - Optional list of achievements or awards received by the officer (stored as JSON or comma-separated values). |
| hobby | VARCHAR(200) - Optional hobbies or interests of the officer. |
| created_at | TIMESTAMP - Date and time when the officer record was created in the system. |

## Table No. 3: Data Dictionary (events)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each event. |
| title | VARCHAR(200) - Title or name of the event. |
| when_date | VARCHAR(10) - Date of the event in YYYY-MM-DD format. |
| when_time | VARCHAR(5) - Time of the event in HH:mm format (24-hour format). |
| where | VARCHAR(200) - Venue or location where the event will take place. |
| assign_all | BOOLEAN - Indicates if all officers are automatically assigned to this event (Yes/No). |
| assigned_officer_ids | TEXT - Array or comma-separated list of officer IDs assigned to this event (stored as JSON or text). |
| officers_attended | INT - Count of officers who attended this event. |
| attendees_scanned | INT - Total count of attendees (students) scanned for this event. |
| officers_timed_in | INT - Count of officers who recorded time-in for this event. |
| officers_timed_out | INT - Count of officers who recorded time-out for this event. |
| attendees_timed_in | INT - Count of attendees (students) who recorded time-in for this event. |
| attendees_timed_out | INT - Count of attendees (students) who recorded time-out for this event. |
| status | VARCHAR(20) - Current status of the event: "upcoming" (scheduled for future), "current" (happening now), or "previous" (completed or past). |
| created_at | TIMESTAMP - Date and time when the event was created in the system. |
| image_url | VARCHAR(255) - Optional URL or path to an image associated with the event. |
| cancelled | BOOLEAN - Indicates if the event has been cancelled (Yes/No). |
| expire_qr_when_event_done | BOOLEAN - Indicates if the QR code for this event expires when the event status changes to "previous" (Yes/No). |
| time_in_window_start | VARCHAR(5) - Start time (HH:mm) of the on-time window for attendance scanning. |
| time_in_window_end | VARCHAR(5) - End time (HH:mm) of the on-time window for attendance scanning. |
| late_threshold | VARCHAR(5) - Time (HH:mm) after which attendance scans are marked as late. |

## Table No. 4: Data Dictionary (event_officers)

| Attributes | Definition |
|------------|------------|
| event_id | INT - Identifier of the event (foreign key to events table). |
| officer_id | INT - Identifier of the officer assigned to the event (foreign key to officers table). |
| created_at | TIMESTAMP - Date and time when the officer was assigned to the event. |

## Table No. 5: Data Dictionary (sections)

| Attributes | Definition |
|------------|------------|
| code | VARCHAR(10) - Unique section code identifier (e.g., "1A", "2B", "3C", "4D"). |
| year | INT - Year level component of the section code (1, 2, 3, or 4). |
| section | VARCHAR(5) - Letter component of the section code (A, B, C, or D). |

## Table No. 6: Data Dictionary (roster_students)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each student roster entry. |
| name | VARCHAR(100) - Full name of the student. |
| student_id | VARCHAR(50) - Unique student identification number. |
| section | VARCHAR(10) - Section code the student belongs to (foreign key to sections.code). |

## Table No. 7: Data Dictionary (reports)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each report. |
| officer_id | INT - Identifier of the officer who submitted the report (foreign key to officers table). |
| officer_name | VARCHAR(100) - Name of the officer who submitted the report (denormalized for display purposes). |
| officer_position | VARCHAR(50) - Position of the officer who submitted the report (e.g., "President", "Secretary"). |
| type | VARCHAR(50) - Type of report: "minutes" (meeting minutes), "accomplishment" (accomplishment report), or "other". |
| title | VARCHAR(200) - Title of the report. |
| content | TEXT - Full content or body of the report. |
| created_at | TIMESTAMP - Date and time when the report was created or submitted. |
| event_id | INT - Optional identifier of the event this report is linked to (foreign key to events table). |
| event_title | VARCHAR(200) - Optional title of the linked event (denormalized for display purposes). |

## Table No. 8: Data Dictionary (officer_attendance_records)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each officer attendance record. |
| event_id | INT - Identifier of the event this attendance record is for (foreign key to events table). |
| officer_id | INT - Identifier of the officer this attendance record belongs to (foreign key to officers table). |
| officer_name | VARCHAR(100) - Name of the officer (denormalized for display purposes). |
| section | VARCHAR(10) - Section code of the officer at the time of attendance. |
| timed_in_at | TIMESTAMP - Date and time when the officer recorded time-in for the event. |
| timed_out_at | TIMESTAMP - Optional date and time when the officer recorded time-out for the event. |

## Table No. 9: Data Dictionary (attendee_attendance_records)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each attendee (student) attendance record. |
| event_id | INT - Identifier of the event this attendance record is for (foreign key to events table). |
| section | VARCHAR(10) - Section code of the attendee (e.g., "3D", "2A"). |
| name | VARCHAR(100) - Full name of the attendee (student). |
| student_id | VARCHAR(50) - Student identification number of the attendee. |
| timed_in_at | TIMESTAMP - Date and time when the attendee recorded time-in for the event. |
| timed_out_at | TIMESTAMP - Optional date and time when the attendee recorded time-out for the event. |
| image_url | VARCHAR(255) - Optional URL or data URL of the selfie image taken by the attendee during attendance scanning. |

## Table No. 10: Data Dictionary (audit_entries)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each audit log entry. |
| timestamp | TIMESTAMP - Date and time when the action was performed. |
| user | VARCHAR(100) - Username or identifier of the admin who performed the action. |
| action | VARCHAR(100) - General action performed (e.g., "add officer", "edit event", "delete report", "update settings"). |
| details | TEXT - Brief description or context of the action performed, including relevant details about what was changed. |

## Table No. 11: Data Dictionary (co_admins)

| Attributes | Definition |
|------------|------------|
| email | VARCHAR(150) - Email address of the co-admin, used as the primary key and login identifier. |
| password | VARCHAR(255) - Encrypted password of the co-admin for authentication purposes. |
| display_name | VARCHAR(100) - Display name of the co-admin shown in the system interface. |

## Table No. 12: Data Dictionary (chat_participants)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each chat participant. Admin has ID 0, officers use their officer ID. |
| name | VARCHAR(100) - Display name of the chat participant. |
| role | VARCHAR(20) - Role of the participant: "admin" or "officer". |
| position | VARCHAR(50) - Optional position of the officer participant (e.g., "President", "Secretary"). |
| year_level | VARCHAR(10) - Optional year level of the officer participant (e.g., "1", "2", "3", "4"). |
| section | VARCHAR(10) - Optional section code of the officer participant (e.g., "3D", "2A"). |
| mention_key | VARCHAR(150) - Key used for @mentions in chat (e.g., "Name - 3D" format for officers). |

## Table No. 13: Data Dictionary (chat_messages)

| Attributes | Definition |
|------------|------------|
| id | INT - Unique identifier for each chat message. |
| sender_id | INT - Identifier of the participant who sent the message (foreign key to chat_participants table). |
| sender_name | VARCHAR(100) - Name of the sender (denormalized for display purposes). |
| sender_role | VARCHAR(20) - Role of the sender: "admin" or "officer". |
| text | TEXT - Text content of the chat message. |
| image_url | VARCHAR(255) - Optional URL or path to an image attached to the message. |
| video_url | VARCHAR(255) - Optional URL or path to a video attached to the message. |
| timestamp | TIMESTAMP - Date and time when the message was sent. |

## Table No. 14: Data Dictionary (chat_message_mentions)

| Attributes | Definition |
|------------|------------|
| message_id | INT - Identifier of the chat message that contains the mention (foreign key to chat_messages table). |
| participant_id | INT - Identifier of the participant who was mentioned in the message (foreign key to chat_participants table). |
