# Personal settings and time off requests: research

Dec 28 2026. Hannah: "we should probably have a personal profile under their avatar ... a technician should be able to request time off, and that should go to Ryan for approval. They should be able to set their home address or where they're coming from ... There should be personal settings."

This is research only. Nothing here is designed or built. The order is: this doc, her answers, a Storybook prototype, her review, then the build.

## 1. The jobs to be done

| Who | Job |
|---|---|
| A tech | "I need next Friday off." Ask once, from my phone, and know the answer. |
| A tech | "I moved." Change where my day starts without asking the office. |
| A tech | Fix my own name or phone number. |
| Ryan | Hear about a time off request the moment it is made, see what it would do to the schedule, and say yes or no in one press. |
| Ryan | Never have a customer booked onto somebody who will not be there. |
| Hannah (admin, takes no visits) | Have one place that is "mine", apart from the company's Settings. |

## 2. What we have today

Read from the code on Dec 28 2026.

**Time off**
- Table `time_off` (migration 0032): one row is one day; whole day or a start and end time; a staff-only note; `created_by`; `removed_at`. There is no status, no "approved by", no request.
- `schedule.timeOff.add|list|remove`: an admin sets anyone's. **A tech already adds and removes their own, with no approval, and it blocks bookings at once.** Nobody is told: it writes one line in the Settings change log and nothing else.
- A tech reaches it by pressing their own name at the top of their Schedule column. Settings is admin only (a tech who opens it is sent Home).
- Every row that is not removed is busy time for the offer rule (`loadTimeOff` filters only on `removed_at`). The office may still book over it, with a warning.

**The person's own details**
- `people.update` is admin only (`tech: "deny"`). There is no "me" handler. A tech cannot change their name, phone or start point.
- The start point (`person.start_address`, Dec 17 2026) is hidden from a tech, their own row included. Each edit writes the address into the Settings change log in plain words.
- Who is signed in is found by email on every request, so changing a person's email signs them out until they use the new one.

**The avatar menu**
- `AdminAccountMenu` already has a **Profile** row. The live layout never gives it an address, so live shows the name and Sign out only. This was left open on Nov 19 2026 ("Profile and Help have nowhere to go yet").
- The name in the menu is the part of the email before the @, not the person's name.

**Telling staff**
- A staff notice is a Home row (`admin_alert`) plus an email to every active admin (`queueStaffMessage`). Never a text (Hannah, Dec 8 2026).
- **A tech is told nothing by the office today.** There is no way to send one staff member an email, other than the sign-in link.
- No personal preferences are stored for staff (no notification choices, no photo).

**Earlier decisions this touches**
- Nov 25 2026: "For a tech we can schedule days off and times and stuff too."
- Dec 14 2026: a tech sets their own time off on the Schedule. The acceptance list of that day says "Ask for or set my own time off"; "set" was built.
- Dec 17 2026: "the start point should probably be on the tech."
- Dec 3 2026: the phone app's More is who is signed in, Notifications, Sign out. No Timesheet, ever.

## 3. What other products do

Sources are each vendor's own help pages, read Dec 28 2026. "Not confirmed" means no source was found.

### Jobber (our reference)
- **Personal Settings** is the name. A non-admin opens it from the gear; an admin opens their own row in Manage Team. A user edits their photo, full name, email (the login), contact details, password and email subscriptions. [Personal Settings](https://help.getjobber.com/hc/en-us/articles/115009731008-Personal-Settings)
- Admin only: role and permissions, labor cost, and "Availability for online booking" (each weekday with start and end times). [Manage Team](https://help.getjobber.com/hc/en-us/articles/115009568647)
- Phone app: a gear on More opens Profile (name, email, mobile number), and Preferences. [App basics](https://help.getjobber.com/en/articles/jobber-app-basics/)
- **Jobber has no time off and no request flow.** The documented way is a task assigned to the person, which blocks online booking (a calendar event does not). Jobber's own team said of time off, "Not at the moment" (community thread, snippet only). Users report using Connecteam beside it.
- Start address per person: the marketing page says each crew member's start and end can be set; the screen is not confirmed.

### Housecall Pro
- Time off requests exist, in the payroll area: dates, a type, full days or custom hours, notes, submit for approval. The employee can edit or delete a request; a denied one shows the reason. [Employee time off](https://help.housecallpro.com/en/articles/10438881-how-employees-can-manage-their-time-off-via-web)
- An admin can enter time off for an employee. [On behalf](https://help.housecallpro.com/en/articles/9681091-how-to-submit-a-time-off-request-on-behalf-of-an-employee)
- What blocks the schedule is a separate thing, an Event. Whether approved time off blocks booking by itself: not confirmed. [Events](https://help.housecallpro.com/en/articles/2795860-events-overview)
- Start location per tech, default the company's address, label such as "Home". [Optimize by drive time](https://help.housecallpro.com/en/articles/14093813-optimize-by-drive-time)

### ServiceTitan
- The office enters time off as a shift. No request and approval flow found. [Time off on the schedule](https://help.servicetitan.com/commercial/docs/how-can-the-technician-s-time-off-be-shown-on-the-schedule)
- Start location is set by an admin on the technician's profile: Office, Home or Custom. [Routes](https://help.servicetitan.com/docs/use-optimize-technician-route)

### Field service tools that do have request and approval
- **Workiz**: a tech requests from the phone; it shows as pending on their schedule; whoever may approve does so from the message centre or the schedule; the tech is told; an entry made by an admin skips approval (snippet only).
- **Zuper**: Pending, Approved, Rejected; start, end, reason, remarks, an "All day" switch; a reason is required to reject; an admin's own request is approved at once. [Timeoffs](https://docs.zuper.co/Timesheets_Management/Timeoffs)

### Tools made for time off
- **When I Work**: "Request Time Off", states Pending Approval, Approved, Denied, Canceled, Expired. Only a pending request can be edited. The manager has a bell with a count, an email, and Approve / Deny. A request a manager enters for somebody is approved at once. Optional rule: days of notice. [Requesting](https://help.wheniwork.com/articles/requesting-time-off), [Processing](https://help.wheniwork.com/articles/processing-time-off-requests-computer)
- **Connecteam**: date range, "All day" switch, optional note, "Send for approval". The approver sees who else is off those days and whether the person has shifts then. Approve / Decline. Only a pending request can be deleted by the person. Optional rules: notice, a cap on people off the same day. [Guide](https://help.connecteam.com/en/articles/6713889-starting-guide-to-time-off), [Approving](https://help.connecteam.com/en/articles/6451954-how-do-i-approve-time-off-requests)
- **Deputy**: Approve / Decline, and Decline needs a comment (snippet only).

### The account menu
- Jobber says "Personal Settings" on the web and "Profile" in the app. Slack says "Profile". Attio and Linear split "Account" (mine) from the workspace's settings. [Attio](https://attio.com/help/reference/account-settings), [Linear](https://linear.app/docs/account-preferences)

### What is common
1. **Mine and the company's are two places.** Mine: name, photo, phone, email, password, my notifications. The company's: role, permissions, pay, hours offered for booking.
2. **The request is small**: dates, all day or hours, an optional note, send.
3. **Three states and two buttons.** Pending, Approved, and Declined or Denied. Approve, and Decline or Deny.
4. **The manager gets a count and an email, and answers in one press.** The best one (Connecteam) shows what is already scheduled in those days at that moment.
5. **Free to change while pending.** After approval, products differ.
6. **An admin's own time off, and time off an admin enters for somebody, skips approval.**
7. **The routing start address is set by an admin** in Housecall Pro and ServiceTitan. Letting the tech set their own is our choice, and a sensible one for a crew this size.
8. Jobber does none of the time off part, so there is no Jobber screen to match here.

## 4. What I recommend (to be prototyped, not approved)

**One new page, "Profile", opened from the avatar menu's existing Profile row** (`/admin/profile`), for an admin and a tech alike. Jobber's app word, and the row is already in our menu. On the phone app later it is the same page behind More.

| On Profile (mine) | Stays in Settings, People (Ryan's) |
|---|---|
| Name, phone | Role, Takes visits |
| Email, read only for a tech (it is how they sign in; changing it signs them out) | Email |
| Start point (their own; they may see and change it) | Anyone's start point |
| Time off: their requests and "Request time off" | Working days, Hours, Most per day |
| Later: notifications (when the phone app has them) | Jobber user, Calendar sync |

**Time off for a tech becomes a request.**
- The form is today's Time off dialog with one button, "Request time off": the days, all day or hours, an optional note.
- States: **Pending, Approved, Declined.** Buttons: **Approve, Decline** (Decline may carry one line).
- **Pending does not block the schedule.** Only approved time off is busy time. Otherwise a request Ryan has not read would quietly close days to customers.
- Ryan is told by a Home row and an email to the admins, never a text. The row and the page show the visits already inside those days, as the Time off dialog does today.
- The tech is told the answer by email, and sees the state on Profile and on their Schedule column.
- A tech may withdraw a pending request freely, and give back approved time off freely (Ryan is told). Giving time back never hurts the schedule.
- An admin's own time off, and time off an admin enters for somebody, is approved at once. Ryan does not ask himself.
- Time off already on file stays as it is (approved).

**What it needs underneath** (for the build, not for her)
- Migration 0041, additive: `time_off.status` (default approved), `decided_by`, `decided_at`, `decline_note`, and a `request_id` so a span of days is one request with one answer.
- `loadTimeOff` reads approved rows only for busy time.
- New self handlers (`people.me`, `people.updateMe`, `schedule.timeOff.request|approve|decline|withdraw`) with their tech policy, their rows in the tech scope doc and the sweep.
- A way to email one staff member (does not exist), and a new Home row kind.
- `personOut` gives a tech their own start address; the change log line for a start point stops printing the address.
- The avatar menu shows the person's real name and initials.
- `docs/ROLES.md` and `docs/DATA_MODEL.md` rows: this reverses the Dec 14 rule that a tech's own time off applies at once.

**Left out on purpose**: types of time off (vacation, sick), balances and accrual, notice rules, blackout dates, a cap on people off the same day, a profile photo. A two or three person crew does not need them, and each can be added later without changing the shape.

## 5. Hannah's answers (Dec 28 2026)

1. **Working days and hours: only Ryan.** They stay in Settings, People. Profile does not carry them.
2. While a request waits, customers can still book that person on those days, and Ryan sees what is booked when he answers. Stated to her as the plan; she did not object. Confirm at the prototype review.

Next: the Storybook prototype of Profile and of Ryan's side of a request, for her review. Nothing is wired before that.

## 6. The prototype (Dec 28 2026, Storybook only)

Built for her review, nothing wired: `Admin/Profile` and `Admin/Time off request`. Decided while building, for her to confirm:

- A request row on Home has Review and no Dismiss: somebody is waiting on the answer.
- A tech's request form is titled "Request time off" and its Note has no "Staff only" line (the admin who answers reads it).
- In Settings, People the person's Time off row lists the request with Review; it does not repeat their name.

Not in the prototype: pending time off drawn on the Schedule, and the email that tells the person the answer.

Wording that is new and not approved: "A request goes to an admin. Nothing is blocked on the Schedule until it is approved."; "How you sign in. An admin changes it."; "Where your day starts. The Schedule counts the drive from here."; "Approved. Aaron is told by email." / "Declined. Aaron is told by email."; Withdraw; Request time off; Time off request; "A line for Aaron"; Review.

