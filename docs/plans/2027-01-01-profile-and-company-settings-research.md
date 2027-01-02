# Profiles, avatars and company settings: research

Jan 1 2027. Hannah: "go research actual profiles for people. Go look at Jobber. What does Jobber have for a profile, an avatar, who they are, and then the company settings for the admin ... we need to think about this a little bit better."

Research only. Nothing here is designed or built. It follows `2026-12-28-personal-settings-time-off-research.md` (time off requests are covered there and not repeated).

**How it was read.** Jobber's own help pages, each updated Dec 2026. Jobber's real screens need a sign-in, so they were not opened; where a help page does not say something it is marked "not stated" and is worth a look in the real account.

## 1. What Jobber has

### 1.1 A person's own page ("Personal Settings" on the web, "Profile" in the app)

| | Jobber |
|---|---|
| How a non-admin gets there | Gear icon, Personal Settings |
| How an admin gets there | Gear icon, Manage Team, their own name. It is the same page an admin opens for anyone |
| In the phone app | More, gear icon, Profile |
| Fields | User photo, Full name (required), Email address (required, it is the sign-in), contact details, change password |
| No photo | A round icon with the initials of the Full name. A saved photo can be removed, which brings the initials back |
| Their own choices | Email subscriptions: "Surveys about Jobber", "Error Notifications from Jobber" (admins only) |
| App only | Preferences: appearance System / Light / Dark, and push notifications (today's schedule changed, new request, client message, client viewed quote) |
| Not there | Language, time zone (it is one per company), a start address, time off |

Sources: [Personal settings](https://help.getjobber.com/hc/en-us/articles/115009731008-Personal-Settings), [Jobber app basics](https://help.getjobber.com/en/articles/jobber-app-basics/), [Security and passwords](https://help.getjobber.com/hc/en-us/articles/115009378607-Security-Passwords).

**One page, two audiences.** Jobber does not have a separate "my profile" and "team member" screen. It is one page for a person; the person sees their own part, an admin sees the same page with more sections under it.

### 1.2 What only an admin sees on that page (Manage Team)

- Permissions: four presets, **Field crew, Senior field crew, Crew lead, Manager**, and a separate **Make administrator** checkbox. Changing one permission makes the level "Custom".
- Labor cost (dollars an hour, only with job costing).
- **Availability for online booking**: each weekday on or off, with a start and end time.
- Email subscriptions for that person.
- Unassign Member (takes away the sign-in; finished work keeps their name). Delete is separate and permanent.
- **Account owner**: one person, shown with an "Account Owner" label under their name in the list. Nobody else can edit the owner's details. Ownership is handed over from this page and accepted by email.
- Inviting: name, email and a permission level; the invite goes by email and text; the person accepts and sets a password.

Sources: [Manage team members and seats](https://help.getjobber.com/hc/en-us/articles/115009568647-Manage-Team-How-to-Add-Manage-and-Deactivate-Team-Members), [User permissions](https://help.getjobber.com/hc/en-us/articles/115009568687-User-Permissions), [Account ownership](https://help.getjobber.com/en/articles/account-ownership/).

### 1.3 The avatar

- Photo, or initials when there is none. File rules: not stated.
- A colour per person: not stated in Jobber's pages. Housecall Pro has it plainly: an "Avatar and tags" section on the team member with a profile picture and a calendar colour ([Managing employee profiles](https://help.housecallpro.com/en/articles/2865944-managing-employee-profiles)). In Housecall Pro it is the admin who sets it.
- **Shown to customers?** Jobber's client hub shows "the team members assigned to the job" ([customer communication](https://www.getjobber.com/features/customer-communication/)). No Jobber page says a photo is in a text or an email. So: a name, yes; a face, not confirmed.

### 1.4 Company settings (admin)

Jobber splits the company into two Settings entries.

**Company Settings** ([source](https://help.getjobber.com/hc/en-us/articles/115009733208-Company-Settings), [Business hours](https://help.getjobber.com/en/articles/business-hours/))

| Section | Fields | Where customers see it |
|---|---|---|
| Company details | Company name, Phone number, Website URL, Email address, Address, and a switch **Keep address private** | Quotes, invoices, email footer, client hub "Contact us". The company email is the "from" name on emails |
| Business hours | A start and end time per day, a day can be closed | Client hub, the website, and **online booking is closed outside them** |
| Tax settings | Registration type and number, tax rates | Bottom of invoices |
| Regional settings | Country (sets the currency), Timezone, Date format, Time format, First day of the week | The schedule and every date |

**Business Profile** ([source](https://help.getjobber.com/hc/en-us/articles/115009735608-Business-Profile))

- Brand assets: **Logo** (JPG or PNG, 5 MB; on requests, client hub, emails and every PDF), a main **brand colour** and an accent colour.
- Legal: Terms and Conditions URL, Privacy Policy URL (linked under request and booking forms).
- Social networks: Facebook, X, Instagram, Yelp, Angi, Google Business Profile (shown in client hub and emails).
- About, Policies, Services: free text for Jobber's AI tools.

In the phone app an admin has **Company details** (name, email, phone, website, address) beside Profile.

## 2. What we have today

**A person** (`person` table, Settings, People): name, initials, email, phone, role (admin or tech), Takes visits, working days, hours, most per day, start point, calendar sync. **No photo. No colour of their own** (the Schedule gives one of five by position). **No "owner" on screen** (the database still holds a legacy owner, read as admin).

**The avatar menu**: initials, and the name is the part of the email before the @, not the person's name. Its Profile row goes nowhere on live.

**A person's own page**: the Dec 28 prototype only (`Admin/Profile`: name, phone, email, start point, time off). A tech can change nothing about themselves on live.

**Company settings** (Settings, Company settings): Company name, Phone number, Email address, Contact name ("Ryan"), Street, City, State, Zip code. Beside it, separate entries for Service area, Billing (sales tax), Messages.

## 3. The gaps, side by side

| Jobber has | We have | Worth having? |
|---|---|---|
| One page per person, shared by the person and the admin | Two unrelated things: a row in Settings, People and a prototype Profile | **Yes. This is the main rethink**: one person page, the person sees their part, Ryan sees all of it |
| Photo, initials when none | Initials only | Cheap to add (the photo store exists). Matters more if customers see it |
| The real name in the menu | Email prefix | Yes, a plain fix |
| Account owner label | Nothing on screen | Small; one label |
| Permission presets | Two roles | No. Two roles was decided Dec 1 2026 and fits a crew this size |
| Invite by email and text | Ryan types the email, the person uses the sign-in link | Later |
| Password | None: we sign in by emailed link | Nothing to build |
| Own notification choices | None | Later, with the phone app |
| Website URL | Not stored | Yes, one field |
| Keep address private | Not stored | Ask: is the address on anything a customer reads today? |
| Business hours | Each person's hours only | Not needed for booking (we book from people's hours). Only if she wants hours shown to customers |
| Logo and brand colour as settings | The logo is a file, colours are the theme | No. One business, one brand; a setting nobody changes |
| Terms and Privacy links, social links | Typed in the site | Low |
| Regional settings | Fixed: US, Mountain time | No |

## 4. What I would do (for her to react to, not approved)

1. **One person page.** Settings, People stays the list. Opening a person is a page with their photo or initials, name, role, phone, email at the top ("who they are"), then sections. The avatar menu's Profile opens the signed-in person's own page: the same page, showing only what is theirs to change (name, phone, photo, start point, time off). Ryan sees the rest under it (role, Takes visits, working days, hours, most per day, calendar sync). This replaces the Dec 28 Profile prototype's separate screen; its parts are reused.
2. **Avatar = photo, else initials, on the person's Schedule colour.** One `Avatar` component used in the menu, the People list, the Schedule column heads, Messages ("typed by") and Notes and history.
3. **Company settings gains Website URL.** Everything else stays where it is.
4. Left out: permission presets, passwords, logo and colour settings, regional settings, business hours.

## 5. Questions that are hers

**Answered Jan 1 2027:** question 1, "not right now": a photo is for staff only; customers keep seeing a first name. The rest are open. No prototype has been started.

1. **Should a customer ever see a tech's face** (on the visit page, or the day-before email)? This decides whether the photo is a nice-to-have for staff or something that must look good and be approved by Ryan.
2. **Does a tech upload their own photo**, or does Ryan set it (Housecall Pro's way)?
3. **One person page shared by the person and Ryan (Jobber's way)**, or keep "Profile" and "Settings, People" as two separate screens?
4. **Company settings**: is Website the only thing missing for you, or do you want business hours or a "keep address private" switch too?
5. Worth a look in your real Jobber, since the help pages do not say: the Manage Team list's columns, and what the photo looks like on the schedule.

## 6. The prototype (Jan 1 2027, Storybook only, nothing wired)

Hannah: "Make the mock-up." Stories `Admin/Profile` (the Dec 28 Profile prototype, now the one person page), `Blocks/PersonAvatar`, `UI/Avatar`.

- The page opens with who they are: photo or initials, name, and the line Settings, People shows ("Tech, takes visits"). Add photo, Replace, Remove act at once.
- Two doors, one page: the account menu's Profile (`Tech`, `Admin`, `AdminNoVisits`) and Ryan opening a person from Settings, People (`AdminOpensTech`, titled with the person's name).
- An admin sees **Role and schedule** under the person's own part (Role, Takes visits, Working days, Hours, Most per day: Settings, People's own fields and hints). A tech never sees it.
- When Ryan opens a tech's page, a pending time off request has Review (the Dec 28 dialog).
- The account menu draws the same avatar, so a photo shows there too.
- Initials sit on the person's Schedule colour; navy for someone who takes no visits.

Not in the prototype: the People list with avatars (Settings, People is unchanged), the avatar on the Schedule's column heads and in Messages, Website in Company settings, Jobber user / Calendar sync / Schedule label (Advanced) on the page.

New wording, not approved: the card title "Role and schedule"; "Details" (another person's) beside "Your details"; "Add photo", "Replace", "Remove"; the toasts "Photo added", "Photo replaced", "Photo removed".

Fixed on the way, in the shared time box (`TimeField`, so Settings, People too): "10:00 am" was cut off; the box is a step wider and drops its clock icon on a phone.

**The People list (same day, Hannah: "Add the People list").** Story `Admin/People`: Settings, People as a list, Jobber's Manage Team. Columns Name (with the picture; the row's one link), Role, Takes visits, Working days, Hours, Phone, Email; cards on a phone; Add person is drawn and does nothing. A row opens that person's page with "‹ People" back; the signed-in admin's own row opens it as Profile does. Not drawn: the rest of Settings' entries beside it, Remove person, an "Account owner" label.


## 7. Built (Jan 1 2027, Hannah: "sure build it")

Built on main, where Profile and time off requests were already live (Dec 29 2026), so this added the rest:

- **Photo.** `person.photo_key` (migration 0044, additive). `people.setPhoto` and `people.removePhoto`: an admin for anyone, a tech for themselves. Staff only: served by `/api/people/<id>/photo` to the signed-in team and no one else. `PersonAvatar` shows it in the account menu, the People list, the person's page and Profile.
- **Settings, People is a list.** One row per person with their picture; a row opens that person's page in place ("‹ People" back). Add person puts a new person on the list and opens their page; Save makes them.
- **One person page** (`PersonPage`): who they are, Details, Start point, Time off, Role and schedule (with Advanced and Remove person). Same fields, reducers and Save as before.
- **Profile.** An admin's Profile is that same page for their own row. A tech's Profile gained the top card with the photo.

Website URL in Company settings was added the same day (its own pull request). Not built: business hours, "keep address private". The Storybook-only `PeopleListScreen` and `PersonScheduleCard` of section 6 are deleted (the live components replaced them).

Still her words to approve: "Role and schedule", "Details", "Add photo", "Replace", "Remove", "Uploading", "Photo added", "Photo replaced", "Photo removed".
