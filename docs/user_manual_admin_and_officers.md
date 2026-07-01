# TrackIT User Manual

This document provides step-by-step guide text for the Admin and Officer user manuals. You can copy each section into a Word document and add screenshots where indicated.

---

# PART 1: ADMIN USER MANUAL

## 1. Introduction

TrackIT is a web-based admin dashboard for managing student organizations. As an administrator, you can manage officers, create and manage events, track attendance (officers and attendees), view and add reports, communicate via the group chat, view rankings, and configure settings. This manual describes how to perform these tasks.

**Requirements:** A supported web browser (e.g., Google Chrome) and your admin login credentials.

---

## 2. Logging In

1. Open the TrackIT application in your browser (e.g., by entering the application URL or opening the deployed link).
2. You will see the **Login** screen with the TrackIT logo and the fields **Email** and **Password**.
3. Enter your **admin email** (username) in the Email field.
4. Enter your **admin password** in the Password field.
5. Optionally, check **Remember this device** if you want the browser to remember your session.
6. Click **Sign in to dashboard**.
7. If the credentials are correct, you will be taken to the **Dashboard**. If not, an error message will appear; check your email and password and try again.

**[Insert image: Login screen]**

**Forgot password:** Use the **Forgot password?** link on the login screen. Enter your admin email, username, or phone number as configured, then follow the instructions to recover your account.

---

## 3. Dashboard

After logging in, the **Dashboard** is your main home screen.

**What you see:**
- **Sidebar (left):** TrackIT logo and navigation links: Dashboard, Officers, Events, Attendance, Outstanding (Ranking), Message, Reports, Settings. At the bottom, **Logout**.
- **Main area:** Summary cards and quick statistics, such as total officers, total events, attendance-related counts, and recent activity or quick links.

**What you can do:**
- View at a glance the main figures for your organization.
- Use the **sidebar** to go to any module (Officers, Events, Attendance, Reports, Message, Outstanding, Settings).
- Click **Logout** when you are done to sign out securely.

**[Insert image: Dashboard overview]**

---

## 4. Officers

The **Officers** module lets you add, edit, and remove officers and view their details.

### 4.1 Viewing the officers list

1. In the sidebar, click **Officers**.
2. You will see a list (or grid) of all officers with their name, position, organization, section, and possibly attendance count.
3. Use search or filters, if available, to find a specific officer.

**[Insert image: Officers list]**

### 4.2 Adding a new officer

1. On the Officers page, click the **Add** or **Add Officer** button.
2. Fill in the required fields, for example:
   - Name  
   - Position (e.g., President, Secretary, Treasurer)  
   - Email  
   - Year level  
   - Section  
   - Organization (select from existing organizations)
3. Optionally fill in: Student ID, Phone, Profile picture, Bio, Achievements, Hobby.
4. Click **Save** or **Add Officer** to create the officer. The new officer will appear in the list.

**[Insert image: Add officer form]**

### 4.3 Editing an officer

1. In the officers list, find the officer and click **Edit** (or the pencil icon) on their card/row.
2. Update any fields (name, position, email, section, organization, etc.).
3. Click **Save** or **Update** to apply changes.

**[Insert image: Edit officer]**

### 4.4 Deleting an officer

1. Find the officer in the list and click **Delete** (or trash icon).
2. Confirm the deletion in the dialog. The officer and their data will be removed from the system.

**[Insert image: Delete officer confirmation]**

---

## 5. Events

The **Events** module is used to create and manage events (meetings, activities, etc.) and to assign officers.

### 5.1 Viewing events

1. In the sidebar, click **Events**.
2. You will see a list of events with title, date, time, venue, status (Upcoming / Current / Previous), and possibly counts (e.g., officers attended, attendees scanned).
3. Use filters or tabs, if available, to show only upcoming, current, or previous events.

**[Insert image: Events list]**

### 5.2 Creating a new event

1. On the Events page, click **Add Event** or **Create Event**.
2. Fill in the event details:
   - **Title** (e.g., “General Assembly”)
   - **Date** (YYYY-MM-DD)
   - **Time** (e.g., 14:00)
   - **Venue / Where** (location)
   - **Assign officers:** Either select specific officers or turn on **Assign all officers**.
3. Optionally set:
   - Event image  
   - Time-in window (start and end time for “on-time” scans)  
   - Late threshold (time after which scans are marked late)  
   - Whether the event QR code expires when the event is marked as done  
4. Click **Save** or **Create** to create the event. It will appear in the list and can be used for attendance and QR codes.

**[Insert image: Create event form]**

### 5.3 Editing or cancelling an event

1. Open the event (e.g., by clicking it or an Edit button).
2. Change any details (title, date, time, venue, assigned officers, time windows, etc.).
3. To cancel, set the event as **Cancelled** if the option is available, then save.
4. Save changes.

**[Insert image: Edit event]**

### 5.4 Event QR code

- For each event, the system can generate a **QR code** for attendance scanning.
- Display or print this QR code at the event venue so officers and attendees can scan to record time-in (and optionally time-out).
- If “expire QR when event done” is enabled, the QR code will no longer be valid after the event status is set to **Previous**.

**[Insert image: Event QR code]**

---

## 6. Attendance

The **Attendance** module is used to record and view attendance for both **officers** and **attendees (students)** per event.

### 6.1 Selecting an event

1. In the sidebar, click **Attendance**.
2. Select the **event** for which you want to view or record attendance (e.g., from a dropdown or list).
3. The page will show attendance data for that event.

**[Insert image: Attendance – select event]**

### 6.2 Officer attendance

- You can **record officer time-in/time-out** (manually or via QR scan, depending on implementation).
- The list will show which officers have timed in and/or timed out, with timestamps.
- You may be able to add or edit officer attendance records for the selected event.

**[Insert image: Officer attendance list]**

### 6.3 Attendee (student) attendance

- **Attendees** are students who are not necessarily officers; they are scanned (e.g., by student ID or QR) at the event.
- You can view attendance **by section** (e.g., 1A, 2B) with counts such as “30/40” (30 present out of 40 in section).
- For each attendee record you may see: name, student ID, section, time-in, time-out, and optional selfie.
- If the system supports it, you can add or edit attendee attendance and upload or link a roster (e.g., Excel) for section totals.

**[Insert image: Attendee attendance by section]**

### 6.4 Excel roster import (if available)

- If the Attendance or Settings area offers **roster import**, upload an Excel file with columns such as: student name, student ID, section.
- After import, section totals and attendee lists can be used for attendance and reports.

**[Insert image: Excel roster import]**

---

## 7. Reports

The **Reports** module stores officer reports such as meeting minutes and accomplishment reports.

### 7.1 Viewing reports

1. In the sidebar, click **Reports**.
2. You will see a list of reports with title, type (e.g., minutes, accomplishment), officer name, date, and possibly linked event.
3. Use filters (e.g., by type or officer) if available.
4. Click a report to open and read its full content.

**[Insert image: Reports list]**

### 7.2 Adding a report

1. On the Reports page, click **Add Report** or **Create Report**.
2. Fill in:
   - **Officer** (who submitted or is attributed)
   - **Type** (e.g., Minutes, Accomplishment, Other)
   - **Title**
   - **Content** (full text)
   - **Event** (optional – link to an event)
3. Click **Save** or **Submit**. The report will appear in the list.

**[Insert image: Add report form]**

### 7.3 Editing or deleting a report

1. Open the report from the list.
2. Use **Edit** to change title, content, type, or linked event, then save.
3. Use **Delete** to remove the report, and confirm if prompted.

**[Insert image: Edit/delete report]**

---

## 8. Message (Chat)

The **Message** (or **Chat**) module is a group chat between the admin and officers.

### 8.1 Opening the chat

1. In the sidebar, click **Message** (or **Chat**).
2. You will see the conversation history and a message input at the bottom.

**[Insert image: Chat screen]**

### 8.2 Sending a message

1. Type your message in the text box.
2. Optionally:
   - Use **@** to mention an officer (e.g., @Name - 3D).
   - Attach an image or video if the buttons are available.
3. Click **Send** (or the send icon). Your message will appear in the conversation with your name (e.g., “Admin [Your Name]”).

**[Insert image: Send message and @mention]**

### 8.3 Reading messages

- Messages appear in chronological order. Each message shows sender name, role (admin/officer), and timestamp.
- Mentions are usually highlighted so officers can see when they are referenced.

---

## 9. Outstanding (Ranking)

The **Outstanding** (or **Ranking**) module shows officer performance, usually based on attendance and sometimes reports.

### 9.1 Viewing rankings

1. In the sidebar, click **Outstanding** (or **Ranking**).
2. You will see a list of officers ordered by rank (e.g., by attendance count or score).
3. Each officer may show: name, position, organization, section, attendance count, and rank number.

**[Insert image: Ranking/Outstanding page]**

### 9.2 Using the ranking

- Use this view to identify top performers and outstanding officers.
- Rankings are typically updated automatically from attendance and report data; no extra action is required unless you need to adjust data in Officers or Attendance.

---

## 10. Settings

The **Settings** module lets you manage your profile, password, theme, organizations, and co-admins.

### 10.1 Opening Settings

1. In the sidebar, click **Settings**.
2. You will see sections such as: Profile & contact, Password, Appearance (theme), Organizations, Co-admins (or similar).

**[Insert image: Settings overview]**

### 10.2 Profile and contact

1. In **Profile & contact**, update:
   - Display name  
   - Contact email  
   - Contact phone  
   - Profile picture (use **Change photo** to upload an image)
2. Click **Save changes** to apply.

**[Insert image: Profile and contact]**

### 10.3 Change password

1. In the **Password** (or **Security**) section, enter your **current password**.
2. Enter the **new password** and confirm it.
3. Click **Change password** or **Save**. Use the new password the next time you log in.

**[Insert image: Change password]**

### 10.4 Appearance (Dark / Light mode)

1. In the **Appearance** section, find the **Dark mode** toggle (or similar).
2. Turn it **on** for dark theme, **off** for light theme.
3. The whole application will switch to the selected theme immediately; the choice is saved for the next visit.

**[Insert image: Dark/Light mode toggle]**

### 10.5 Organizations

1. In the **Organizations** section, you can:
   - **Add** a new organization (name, optional logo).
   - **Edit** an existing organization’s name or logo.
   - **Delete** an organization (if allowed; note: officers linked to it may need to be reassigned).
   - Set a **default organization** for new officers.
2. Save after any change.

**[Insert image: Organizations list and edit]**

### 10.6 Co-admins

1. In the **Co-admins** section, you can:
   - **Add co-admin:** Enter email, password, and display name, then save. The co-admin can log in with that email and password.
   - **Remove co-admin:** Select the co-admin and remove or delete their account.
2. Co-admins have admin-level access; manage them carefully.

**[Insert image: Co-admins list and add]**

---

## 11. Logging Out

1. In the sidebar, click **Logout** at the bottom.
2. A confirmation dialog may appear: confirm that you want to sign out.
3. You will be returned to the **Login** screen. To use the system again, log in with your credentials.

**[Insert image: Logout confirmation]**

---

## 12. Getting Help

- If you forget your password, use **Forgot password?** on the login screen.
- Ensure you use a supported browser (e.g., latest Chrome) and a stable internet connection.
- Data is stored in your browser (localStorage); clearing site data may remove your information, so avoid clearing data for the TrackIT site unless instructed.

---

# PART 2: OFFICER USER MANUAL

## 1. Introduction for Officers

TrackIT is used by your **administrator** to manage your organization, events, attendance, and reports. As an **officer**, you do not log in to TrackIT yourself in the current version; the admin manages your profile, records your attendance at events, and can add reports on your behalf. You may also be represented in the **Message** (chat) module so the admin can communicate with you and mention you in messages.

This manual explains what TrackIT does for you as an officer and how your data is used, so you know what to expect and how to coordinate with your admin.

---

## 2. Your Profile in TrackIT

**What the admin has for you:**
- Your **name**, **position** (e.g., President, Secretary), **email**, **year level**, **section**, and **organization**.
- Optional: student ID, phone, profile picture, bio, achievements, hobby.

**What you need to do:**
- Provide your admin with correct and up-to-date information so they can add or edit your officer profile in the **Officers** module.
- If your contact details or position change, ask the admin to update your profile in TrackIT.

**[Insert image: Example officer profile view – if you have a screenshot from admin’s Officers page]**

---

## 3. Events and Your Assignment

**What the admin does:**
- The admin creates **events** (e.g., General Assembly, Leadership Workshop) and can **assign** specific officers to each event or assign all officers at once.
- You may be assigned to one or many events. The admin can show you the list of events and who is assigned.

**What you need to do:**
- Attend events you are assigned to.
- At the event, follow the process for **attendance** (see Section 4) so your presence is recorded.

**[Insert image: Example event list with assigned officers]**

---

## 4. Attendance (Time-In / Time-Out)

**How it works:**
- For each event, the admin (or someone with access) can **record attendance** for:
  - **Officers:** time-in and optionally time-out.
  - **Attendees (students):** time-in and optionally time-out, often by section (e.g., 1A, 2B).
- Attendance may be recorded by:
  - Scanning a **QR code** displayed at the event, or
  - Entering your **student ID** or name, or
  - The admin manually adding your attendance.

**What you need to do:**
- When you arrive at an event, **time in** using the method your organization uses (e.g., scan the event QR code or give your name/ID to the person in charge).
- When you leave, **time out** if the organization asks you to (e.g., scan again or report to the person in charge).
- Your **attendance count** in TrackIT is updated automatically based on these records and is used for **rankings** and reports.

**[Insert image: QR code scan or attendance recording – if available]**

---

## 5. Reports (Minutes and Accomplishments)

**What the admin does:**
- The admin can **add reports** in TrackIT and attribute them to you (e.g., meeting minutes, accomplishment reports).
- Reports can be linked to an **event** (e.g., “Minutes – General Assembly”).

**What you need to do:**
- If your organization requires you to submit **minutes** or **accomplishment reports**, send the content (title and body) to your admin (e.g., by email or in person).
- The admin will add the report in the **Reports** module and select you as the officer and, if applicable, link it to an event.
- You may ask the admin to show you the list of reports attributed to you so you can confirm they are correct.

**[Insert image: Example report attributed to an officer]**

---

## 6. Message (Chat) and @Mentions

**What the admin does:**
- The admin uses the **Message** (chat) module to send messages to the group. You are listed as a **participant** (with your name and section, e.g., “Name - 3D”).
- The admin can **@mention** you in a message (e.g., @Your Name - 3D) so that your name is highlighted in the conversation.

**What you need to know:**
- In the current version, only the **admin (and co-admins)** can log in and see the chat. You do not have your own login to view messages.
- If your organization wants you to see messages, the admin may share them with you (e.g., by screenshot, forward, or by giving you access in a future version of TrackIT).
- When the admin mentions you, they may also inform you through another channel (e.g., email or in person).

**[Insert image: Chat screen with @mention – from admin’s view]**

---

## 7. Rankings (Outstanding Officers)

**What the admin does:**
- The admin uses the **Outstanding** (Ranking) module to see officers ordered by performance (usually **attendance count**).
- This helps identify **outstanding officers** and top performers.

**What you need to know:**
- Your rank is based on the attendance and report data the admin has entered for you.
- To improve your standing, attend events regularly and ensure your **time-in** (and time-out when required) is recorded correctly. Submitting reports on time (through your admin) may also be considered depending on how your organization uses TrackIT.

**[Insert image: Ranking/Outstanding list – if you have a generic example]**

---

## 8. Summary for Officers

| Topic            | Who does it in TrackIT   | What you do |
|------------------|--------------------------|-------------|
| Profile          | Admin adds/edits your officer profile | Give admin correct info; ask for updates when needed |
| Events           | Admin creates events and assigns you  | Attend assigned events |
| Attendance       | Admin (or scanner) records your time-in/out | Time in (and out) at events using the method provided |
| Reports          | Admin adds reports and attributes them to you | Send report content to admin for submission |
| Message (Chat)   | Admin sends messages; can @mention you | No login; get info from admin if needed |
| Ranking          | Admin views rankings based on your data | Attend events and submit reports so data is complete |

---

## 9. Getting Help as an Officer

- For any change to your **profile**, **attendance**, or **reports**, contact your **administrator**.
- If you did not receive credit for an event, ask the admin to check the **Attendance** module for that event and add or correct your record if needed.
- For questions about how your organization uses TrackIT (e.g., QR codes, report deadlines), ask your admin or organization head.

---

*End of User Manual*
