# The team phone app, designed whole (Dec 2 2026)

Status: SETTLED by Hannah, Dec 2 2026 (section 10 holds her answers); being built in Storybook on sample data, nothing wired. The build follows THIS document; where an older doc disagrees (`2026-12-02-field-build-plan.md`, the JTBD research, the heuristic review, the best-practices checklist, the teardown, the parity matrix, `docs/ROLES.md`, `2026-12-01-field-flows.md`), this one wins and section 9 lists each disagreement.

Why it exists: for two days the app was patched screen by screen from complaints. The result has fixtures that disagree with the office, invented states, an Inbox that is a pile and a Home added after the fact. This is the top-down pass: the jobs first, then the places, then every screen tested against the jobs.

Folded in: `docs/plans/2026-12-02-field-inbox-research.md` (PR 266). It changes the fourth tab from a pile called Inbox into a to-do list in fixed sections with a door to Messages; sections 3.12, 3.13, 5.7 and 9.4 reconcile it with what Hannah said about messages.

Two hard rules from Hannah govern this doc and everything built from it. **Words:** a word that exists in the office admin is used exactly; nothing is made up; every NEW word is a proposal until she approves it, and is not built before (section 12). **Data:** every record, field and state shown must exist in the real data model (`src/db/schema.ts`, `docs/DATA_MODEL.md`) or be flagged "needs schema" with a proposed column, never faked in fixtures (section 13).

The Storybook page "Design system / Team phone app: the whole app" draws sections 2 and 3 for Hannah: both tab bars, the screen map and a live thumbnail of every screen in journey order.

---

## 0. The jobs the app is organised around

### Ryan (admin): Hannah's three, in her words

| # | The job | Its home | Path from opening the app | Presses |
|---|---|---|---|---|
| A1 | "I need to see MY schedule and manage it": his own stops today and other days; do them, move them, add to them | **Schedule**, people control on **Me** | Schedule tab. Do the next stop: On my way on Home's "My next stop" card. Another day: a day in the strip. Move: the stop, More, Move or reassign, a day, Move and text. Add: "+", New job | See 1. Do 1. Other day 2. Move 5. Add 4 |
| A2 | "I need to see my other TECHS' schedules": any person's day or everyone's, and act on a stop (move, reassign, message the customer, mark it) | **Schedule**, the same people control | A person from Home's Team row (it opens Schedule set to that person): 1. Or Schedule, the people control, the person: 3. Everyone: 3. Then a row opens the stop: Text 1, Mark done 1, More then Move or reassign 2 | See 1 to 3. Act +2 to +4 |
| A3 | "I need to see the HOLISTIC VIEW OF THE BUSINESS TODAY": revenue done, ahead, unpaid; how each person's day is going; what is late; what needs him | **Home** | It is the landing screen | 0 |

**Where the current build fails them.** A1: it works, but his own day shares its header with the team line, the money line and a Needs action chip, the day strip is clipped at the right, and the sample day's next stop reads "Any time". A2: on TODAY there is no people control at all (`ScheduleControls` draws `PeopleMenu` only when the picked day is not today); the only way into a tech's today is the line "Aaron Lee: 0 of 5 done, 1 late", which swaps the whole screen to "Aaron's day" with a "Back to my day" line (a hidden mode, and one row per person does not scale); Everyone on today cannot be reached. A3: there is no Home. Revenue is three loose words under the Schedule title, the team is one text line, what needs him is a chip that leads away, and nothing says what is late.

### A tech: one job, "see my schedule and do my stops", in thirteen moments

A sprinkler business: turn-ons, blowouts, repairs at $145 a visit then $145 an hour, installs. Everything a tech sees must serve one of these; anything that does not (money totals, other people, office lists) is not in his app.

| # | When, and the job | Freq | Where he is | Screen and path | Presses | In the office today? | Current build |
|---|---|---|---|---|---|---|---|
| T0 | BEFORE LEAVING: the day's order and what each stop needs, so the truck is loaded. For a repair: what the customer reported (the request's words and photos), the quote's lines, likely parts | Daily | Kitchen, yard | Schedule today: every row says the service; a repair row carries one line of what was reported. The stop, part 4 "What the customer reported" | 0 to scan, 1 per stop | Reuse: the request's text and photos and the quote's lines are on the office job page | **Unserved.** The stop shows "What's included" only; the request's words and photos are not on it |
| T1 | See my day: what is next, where, when, what the work is, what is left | Many an hour | Cab | Schedule today: next stop hero, Ahead, Done | 0 | Reuse (`TodayVisits`) | Served. The hero is built round a gate code; fixtures say "Any time" |
| T2 | Get there and get in: directions, the way in when there is one, who to call | Many an hour | Cab, curb | Hero and the stop: Directions, Call, Text; the way in as one line only when it exists | 1 | Reuse (Property block) | Served, designed for the rare case (a slab for the gate code) |
| T3 | Tell the customer I am coming, and trust it went | Many an hour | Cab | Pinned On my way; the Undo line; the state becomes Active with the quiet note "On my way sent 10:42" | 1 | Reuse (`on-the-way` text, the job flow's Active) | Served, wrong state word: the chip says "On my way sent", not Active |
| T4a | Orient in the yard: controller, backflow, valve boxes, zones, quirks from earlier visits ("zone 4 valve sticks"), what was done and found last time, the customer's standing notes | Many an hour | At the door | The stop, part 5 "This yard" and "Last visit" | 0 (first screen) | Reuse: Property facts, `property.notes`, Notes and history | Partly. Controller, backflow, zones, last visit: yes. Standing notes and earlier findings: no place |
| T4b | Do the work with the service's checklist | Many an hour | Yard | The stop, part 6 | 1 a box | Reuse (job page checklist) | Served |
| T4c | RECORD what was done and found: findings, parts and extra labour so an hourly repair is billed right, photos before and after | Every repair | Yard | The stop, part 7 (photos, a note) and part 8 "Lines and price" with Add a line (the office's lines editor). A repair's hours are a line's quantity: a billing fact, not a time clock | Add a line 3 | Reuse (`lines.add`, Photos, `events.note`) | Partly. Photos and a note: yes. Adding a line is behind "Edit the price" under More, folded at the bottom |
| T5 | SELL AT THE DOOR ("We just did this blowout. These are the repairs we think you need."): set up a NEW JOB for this customer right there and SCHEDULE it, or send a quote; add a line with the customer's OK; book the return visit when a part is needed; book the next service | Daily; the tech app's most valuable moment after the hot path | Yard, door | The stop, part 8 **"More work for Christopher"**: **New job** and **New quote**, both prefilled with this customer and property. The same two on Paid, under "Next: ...". Section 3.5a | Recommended day: 3. A chosen day and time: 5 | Reuse (`NewJob` with the customer given, `NewJobService`, quotes with approve by hand, `visits.create` with a `jobId`, `lines.add`). New: the section's heading, "Recommended: ..." as a kept note | **Buried.** "+" reaches New job and New quote with no customer chosen; nothing on the stop or on Paid offers it; what was recommended and not booked is lost |
| T6 | Finish and get paid; the customer gets "what we did" with the photos | Many an hour | Door | Pinned Mark done, then Paid?, then Paid | 2 | Reuse (`CollectPayment`, receipt, `VisitReport` "What we did") | Served at 4 presses a stop. Paid does not say the customer gets what was done and the photos |
| T7 | IT CANNOT BE DONE (not home when someone must be, water off, no access): say why, pick a new day or hand it back, leave the customer told | Daily | Curb | The stop, Not done, a reason row, the calendar on the soonest open day, Move and text; or Later | 4 | Reuse (`NotDoneDialog`, `MoveDialog`) | Served |
| T8 | DROPPED (Hannah, Dec 2 2026: no running-late text, no bulk or mass text, no rain-out, no in-app ask to Ryan; a tech texts or calls him) |||||||
| T9 | DROPPED (Hannah, Dec 2 2026: no running-late text, no bulk or mass text, no rain-out, no in-app ask to Ryan; a tech texts or calls him) |||||||
| T10 | Know when my day changes; hear replies | Daily | Anywhere | Push opens the stop. Inbox, Needs action: changes to his day, a customer's change. Messages: his customers | 1 | Reuse (alert kinds `customer-changed`, `scheduled`); replies wait on two-way texting | Partly. His Inbox mixes "Paid, card" and an invented "Nick Larson replied" |
| T11 | Tomorrow and the week, his own only | Daily | Evening | Schedule: a day in the strip, or Week | 1 | Reuse (Schedule Week) | Served; the strip clips and Week is at its far end |
| T12 | BLOWOUT-DAY SPEED: 20 to 30 short stops, mostly nobody home. The hot path must work without opening the stop when nothing is unusual | Many an hour, six weeks a year | Cab, curb | On my way pinned on Schedule; the stop opens itself; Mark done; Charge; "Next: street" opens the next stop with On my way pinned. Nothing to open by hand | 4 a stop | Reuse | Served (4 presses). See 9.3: whether the stop must open at all on such a day is a disagreement to settle |

### Ryan beyond his three

| # | When, and the job | Freq | Screen and path | Presses | In the office today? | Current build |
|---|---|---|---|---|---|---|
| R1 | MORNING: is today set: who is working, stops per person, anything unscheduled or unassigned, expected revenue | Daily | Home: Revenue (Today's total), Team summary line, "Today's visits"; Schedule's Unscheduled entry carries its count | 0 | Reuse (`todayMoney`, `routePeople`, `trayItems`) | Unserved as one glance |
| R2 | DURING THE DAY: where everyone is, who is late, what needs him | Hourly | Home: Team (late first), Needs you | 0 | Reuse (`today-model`, `NeedsAttention`) | Partly (one text line per person) |
| R3 | INCOMING WORK between his own stops: a call, a text, a web request. Find the customer in seconds, answer, quote, and BOOK seeing who has room | Hourly in season | Header search (people first, Call on the row). "+", New job: the calendar's open days are the offer rule's (`offerFor`), per person | Find and call 2. Book 4 | Reuse (`CommandSearch`, `NewJob`, `DayCalendar`) | Served. Ryan's header has no magnifier (Search is a tab); capacity by person is not shown, only open days |
| R4 | REBALANCE: move or reassign when someone is behind or sick | Weekly | One stop: the stop, More, Move, Who first. No bulk move (dropped, Dec 2 2026) | 5 for one | Reuse (`MoveDialog`) | Served |
| R5 | DROPPED (Hannah, Dec 2 2026: no running-late text, no bulk or mass text, no rain-out, no in-app ask to Ryan; a tech texts or calls him) ||||||
| R6 | MONEY: failed cards, done and unpaid, invoices past due: act (send card link, remind, record a payment) | Daily | The to-do list, section Money: one action on each row | 2 | Reuse (alert kinds `charge-failed`, `owed`, `overdue`, `no-card`, `card-expiring`; Remind, Send card link, Collect) | Rows exist; they are read-only in the phone's list (`NeedsAttention readOnly`), no action on the row |
| R7 | END OF DAY: what got done, what was collected against unpaid, send what must be sent, is tomorrow ready | Daily | Home (Done, Unpaid; "Done today" rows carry money words); Schedule, tomorrow in the strip, Everyone | 0, then 3 | Reuse | Partly |
| R8 | His own stops exactly as a tech | Many an hour | T0 to T12 | | | |
| R9 | SEE EVERY CONVERSATION (his and his techs'), by category, not one stream | Daily | The fourth tab, Messages: chips and the people control (3.13) | 2 | Reuse (`message_log` kinds, the catalogue's journeys, delivery words) | One stream, trouble first; no categories |
| R10 | DROPPED (Hannah, Dec 2 2026: no running-late text, no bulk or mass text, no rain-out, no in-app ask to Ryan; a tech texts or calls him) ||||||

How these numbers map to the research's own: research T1 is T6 here, T2 is T1 and T2, T3 is section 5.11 (offline), T4 is T3, T5 is T10, T6 is T4a, T7 is T0, T8 is T11, T9 is T7, T10 is T9; research R1 and R2 are R3, R3 is A3 and R6, R4 is T5, R5 is R4, R6 is A2 and R2, R7 is R5, R8 is R7.

---

## 1. The app in one paragraph, and its principles

The Trailhead phone app is the office admin's own records, words and components fitted to one hand: Ryan opens it on the whole business today and steps from there into his own schedule or a tech's; a tech opens it on his next stop. A stop is the same screen for both, a customer is the same page from wherever it is reached, and the four presses that finish a stop (On my way, Mark done, Charge, Next) are never further than the pinned button.

1. **One job per screen**, and the first screenful answers it without scrolling.
2. **One primary action, pinned**, that names what it does. Home is the one screen with none: it is a dashboard, and its action lives on the "My next stop" card.
3. **A thing has one home.** A customer is reached from a stop, a thread, search or More, Customers: the same page every time. The same goes for a stop, a job, a quote, an invoice.
4. **The same record, words and state pill everywhere**: the office's sample world, the office's vocabulary (5.5), the office's components. Every new word is on one list (section 10).
5. **Nothing in a tech's app that is not about his own stops.**
6. **Design for the common case; the rare thing is one line.** No gate code is the common case. A booked visit has a time. "Any time" is rare.
7. **Every list and control states its limit** and what happens past it: 25 people, 30 stops a day, 200 conversations (section 5.12).

Kept from the build plan unchanged: routine actions act at once with Undo and a dialog is only for money or the irreversible; the app never says "sent" or "paid" before it is true; body type 17 on the phone; no Reports, Settings, price list, message templates or time clock in the app for anyone.

---

## 2. Information architecture (rebuilt Dec 3 2026 on Jobber's navigation)

The owner's order (Dec 3 2026): "do it the way Jobber does". Sources: Jobber's help articles **The Jobber app basics** (https://help.getjobber.com/en/articles/jobber-app-basics/) and **Home in the Jobber app** (https://help.getjobber.com/en/articles/home-in-the-jobber-app/). One navigation for BOTH roles: four tabs, a round "+" and, on Home only, More and the Activity bell. The only differences between Ryan and a tech are what the screens hold (whose visits, whether money shows, which lists Search leads to).

### Jobber to ours

| Jobber | Ours | Notes |
|---|---|---|
| Bottom tabs Home, Schedule, Timesheet, Search, Messages | Home, Schedule, Search, Messages | No Timesheet, ever. No Jobs, Needs action or More tab. A count only on Messages |
| Round floating "+" (quick create), bottom right, almost every screen, replaced on the visit page | The same round "+" (`FloatingCreate`): New job, New quote, New customer. On Home, Schedule, Search, Messages, Activity, Needs action and every list page; not on the stop (its pinned Mark done / Not done / More stay), Paid, a thread, Notifications, a record page (job, customer, quote, invoice, request: each pins its own footer, and Jobber replaces the "+" on a visit page too) or inside a sheet. Where a screen pins a bar (Home's On my way) the "+" sits in the bar's own row at the right | Never covers a bar, a row's action or the last row (scroll-end padding) |
| Home's top bar: More / settings, Activity feed (bell with count), Messages | More (icon, left): who is signed in, Notifications, Sign out. Activity (bell, right) with its count. Messages is a tab, not a header button | The greeting fits one line at 375 for both roles; the tech's avatar and switcher are in More |
| Home: map and up next | Map of the signed-in person's own visits (numbered markers, no route lines), the day line and "View schedule" over its foot, swipeable visit cards overlapping its bottom edge | See section 3.1 and the map note under it |
| Home: To do for admins, one line per workflow state with a count, urgent first, each opens the filtered list | Needs action is a SECTION ON HOME: one line per kind (Visits, Customers, Money) with its count, urgent first; a line opens the Needs action list filtered to it, with "‹ Home". A tech's Home shows the section only when he has his own items | |
| Search: recent clients, type chips (Clients, Requests, Quotes, Jobs, Invoices); how every list is reached | Search tab: the box, Recent customers, chips Customers, Requests, Quotes, Jobs, Invoices (a tech: Customers and Jobs, his own only). The ONLY way to the lists | |
| Schedule: view options and a team-member picker | Schedule: the day strip (Today, six days, Week) and for Ryan one People control (Me, a person, Everyone, with Aaron Lee's own days under it); a tech has no picker | |
| Messages | Messages tab: one row per customer with the last message and how it went; the thread; Send a message. A tech reads only his own customers' threads. Outbound only: inbound replies are not modelled, so the count on the tab is conversations whose last text had trouble, never "unread" | |

### Ryan (admin)

```
Home  (lands here)  [tabs: Home, Schedule, Search, Messages]   header: More (left) | greeting + date | Activity bell (right)
├─ map of Ryan's own visits (numbered markers with start times; tap a marker = its card; swipe a card = its marker)
├─ visit cards (Complete / Active / Late / Ahead) → The stop;  pinned On my way (and the round "+" beside it)
├─ Done / Ahead / Unpaid (the whole business, today)
├─ People: Ryan first, a person → Schedule set to them; Everyone → Team list
└─ Needs action: one line per kind with its count, urgent first → Needs action list (filtered; "‹ Home") → a row → its record or its one action
Activity (bell)  newest first, Today | Earlier, everyone's events in the office's words → a row opens its record ("‹ Home")
More (icon)  who is signed in, Notifications, Sign out
Schedule  whose: Me | a person | Everyone;  day strip: Today + 6 days | Week;  Unscheduled → Place;  The stop → Paid? → Paid
Search  box (people first, Call under the person, then their open visit, then documents), Recent, chips → Customers | Requests | Quotes | Jobs | Invoices → a record page (its crumb is its list)
Messages  Waiting on you (a text that had trouble) | Earlier → Thread → Send a message; Open customer; Open visit
"+" → New job | New quote | New customer
```

### A tech

The same bar, header and "+". What differs is what the screens hold.

```
Home  [tabs: Home, Schedule, Search, Messages]   header: More | greeting + date | Activity bell
├─ map of HIS visits only; cards; pinned On my way
├─ no money, no People; Needs action only when he has his own items (his lines, his rows)
Activity  only events on his own visits, through the office's tech rule (`techEvent`: no payments, invoices, cards, consent, amounts, references or emails)
Schedule  his own day and week, no picker;  Unscheduled: his own Not done, Later
Search  his own customers and jobs; chips Customers, Jobs
Messages  his own customers' threads
```

A tech reaches a customer, a job, a quote or an invoice only THROUGH a stop, a thread, search or something he just made with "+"; the pages are the same pages.

### What each badge counts

| Where | Counts | Never counts |
|---|---|---|
| Messages tab | Conversations whose last message had trouble (the "Waiting on you" group). Replies are not modelled, so there is no unread | A message we sent that went through, anything already handled |
| Activity bell | Events since the person last opened Activity (today's, in the sample) | |
| A Needs action line on Home | The open rows of that kind for this person (Ryan: everyone's; a tech: his own stops) | Updates, anything already handled |

Back is always the header's "‹ Parent" (the place the screen was opened from: Home for Activity, Needs action and Notifications; the Search tab for a list; the list for a record); the tab bar stays visible on every screen.

---

## 3. Every screen

Format: **job** (number) · who · first screenful, in order · primary · secondary · states · words · built from. Every "Words" line names where the words come from; the full source table, and which words are new, is section 12. Every element's column in the real database is section 13.

### 3.1 Home (both roles, one component; rebuilt Dec 3 2026 on Jobber's Home)
- **Reference.** Jobber's help article "Home in the Jobber app" (help.getjobber.com/en/articles/home-in-the-jobber-app/, updated Dec 2 2026), the saved screenshot `docs/review/2026-12-01-field-teardown/jobber/web-monitorbusiness.jpg`, and the owner's screenshot of Jobber's current Home, `docs/review/2026-12-03-polish/jobber-home-current.png` ("like this is cool"). Jobber's sections mapped to ours: date and greeting at the top (ours: the date and "Good morning, Ryan", the greeting by the hour, one helper `greetingFor`); the map of today's visits behind the title (ours: the office's own `DayMap`, OpenFreeMap Positron, only the signed-in person's visits, each pin the start time); "5 visits worth $10.7k" and "1 visit complete" over the map's foot with a "View all" pill (ours: "10 visits", "1 of 10 complete", "1 late" and, for Ryan only, the whole business's money; the pill says "View schedule"); the swipeable cards, status first (ours: `VisitCards`, Complete / Active / Late / Ahead, the exact start time, never a range); "Up next" and "Today's appointments" by team member (ours: People, Ryan first); "To do" by workflow state with counts (ours: Needs action, one line per section with its count, urgent first, each opening the Needs action list on that section, with "‹ Home"); business health (not on the phone: Reports are desktop only).
- **Ryan, in three lines.** Must know in 5 seconds: how the whole day is going (visits, money, complete, late) and which visit is his next. Does next: On my way (pinned), or opens a person who is late. Must never see: a total that mixes in a number he cannot explain: the business's numbers and his own cards are labelled apart (the day line is the business, "Next visit · Ryan Garner" is his).
- **A tech, in three lines.** Must know in 5 seconds: where he goes next, and how many visits are left. Does next: On my way (pinned), or a card to open the stop. Must never see: another person's visit, pin, name or count, or any total of money (he sees a visit's price and Paid / Unpaid on his own cards only). No People section; "View schedule" opens his own day; Needs action shows his own lines.
- **First screenful (375 x 812):** the header (More, the greeting over the date on one line, the Activity bell); the map with the day line and the "View schedule" pill over its foot; the swipeable cards overlapping the map's bottom edge ("Next visit · Ryan Garner" is their heading for a screen reader) (the next one centred, completed ones to its left); then, for Ryan, Done / Ahead / Unpaid, People (Ryan first, a status filter from four people up, Everyone beyond three, "No one yet" last for visits with no one), Needs action lines.
- **Primary:** On my way, pinned, for the signed-in person's next visit; once pressed it reads Open visit (the stop shows Active). **Secondary:** "+", search, every card and line is one press into its place.
- **States:** nothing booked today ("Nothing booked today.", no map, no cards); every visit done (the map and cards stay, "5 of 5 complete", no pinned bar); "Nothing needs you."
- **Words (all existing):** Good morning / afternoon / evening (the owner's word, Dec 3 2026), Next visit, View schedule, visits, complete, late, Done, Ahead, Unpaid, People, Needs action, Complete, Active, Late, Ahead, No one yet, Everyone. No time is ever a range: a visit has a day and an exact start ("Any time" when it has none).
- **Built from:** `FieldHome`, `FieldHomeParts` (`HomeMap`, `VisitCards`, `PeopleList`, `NeedsLines`), `FieldHomeTab`, `DayMap` (`pinLabel`), `needLines`, `teamCounts`, `TeamRow`.

### 3.2 Schedule, today
- **Job:** A1, A2 (Ryan); T1, T2, T3, T12 (both).
- **First screenful:** 1 title "Schedule" with, for Ryan, whose it is (the people control showing "Me"). 2 the day strip with Today lit, and "N of M done" with a slim bar. 3 the **next stop hero**: time window, street (largest), customer and service, then Directions, Call, Text; the way in as one line only when there is one. 4 "Ahead" rows. 5 "Done" folded to a count. 6 "Unscheduled (N)" as one counted entry at the foot.
- **Primary:** On my way (pinned). After it: the stop opens.
- **Secondary:** a row opens its stop; the strip; Day | Week; for Ryan the people control.
- **States:** next, Active (after On my way; the row and hero show the Active pill), Late (the pill note and the "Late" group on top), every visit done, nothing booked, someone else's day (the same screen: the control shows the name, each stop says whose under its title, the pinned action is still the next stop's), Everyone (grouped by person, a person's name as each group's heading, capped as 5.12 says), offline (banner, the phone's copy, On my way queues), loading, error.
- **Words:** Schedule (`NAV` in `admin-nav.ts`); the group words (`TodayGroup.tsx`); Unscheduled (`JOB_WORDS`, `src/lib/admin/jobs.ts`); Everyone and the people list (`PeopleMenu.tsx`); "On my way" (`visit-bar-model.ts`); Active and Today as pills (`GRID_WORDS` in `design/JobsGridDesign.tsx`: prototype words, see 13). NEW: "Me" if `PeopleMenu` does not already say it, "N of M done" as a line.
- **Built from:** the Schedule's Day view (`ScheduleDay`, `StopRow`), `TodayGroup`, `TodayVisitRow`, `PeopleMenu`, `DayStrip`, `NextStopCard`, `ActionBar`.

### 3.3 Schedule, another day and Week
- **Job:** T11, A1, A2, R1, R7. What is coming.
- **First screenful:** the same header; the day's stops as plain rows in time order (no hero: there is no "now" on another day); Week is the days ahead in one list with a day heading each and Unscheduled first.
- **Primary:** none. **Secondary:** a row opens the stop; Today in the strip snaps back.
- **States:** nothing booked that day; Everyone; offline; loading.
- **Words:** the Schedule's. **Built from:** `MyWeekScreen` over the office Week, `StopRow`.

### 3.4 Unscheduled and Place
- **Job:** R1, R4, T7. Nothing without a day is lost.
- **First screenful:** the list of unscheduled visits (the reason when Not done left it there), each with Place. Place: the calendar on the soonest open day, times under it.
- **Primary:** "Place and text Christopher". **States:** empty; no open day ("No open day before May 31. Pick a day yourself.").
- **Built from:** `trayItems`, `placeFor`, `PlaceAllDialog`, `DayCalendar`, `TimeChips`.

### 3.5 The stop (identical for both roles)
- **Job:** T2, T4a, T4b, T4c, T5, T6; A2 when it is someone else's.
- **Content in priority order:** 1 street, customer, service, time, the ONE state pill (and "Aaron's stop" under the title when it is not yours). 2 Directions, Call, Text. 3 the way in and "Must be home", only when they exist: one line ("Gate 4512", press to copy; the access note as a short second line; Must be home as a small chip). Nothing, and no gap, when there is none. 4 what the customer reported (the request's words and photos, the quote's lines) or what is included. 5 This yard (zones, controller, backflow, standing notes) and Last visit (date, service, who, what was found). 6 checklist. 7 photos and notes (what was done and found). 8 **More work for Christopher**: New job and New quote (3.5a). 9 lines and price, with Add a line. 10 history (folded).
- **Primary, by state:** On my way, then Mark done, then Collect ("Charge $95").
- **Secondary:** Not done, quiet, beside Mark done. **More:** Move or reassign, Edit, Add a line, Book another visit (a visit on this same job, when a part is needed), Cancel, Refund; "Start without notifying" and "Done on another day". New job and New quote are NOT under More: they are part 8, in sight.
- **States (the pill):** Scheduled (another day), Today, Active (quiet note "On my way sent 10:42"; offline "On my way, waiting to send"), Late (a note beside the pill, never instead of it), Complete with its money word (Paid, Unpaid, Invoice sent, Past due, Failed), Not done, Canceled; must be home; no phone number (Call and Text left out); someone else's stop; offline; photo uploading and failed.
- **Words:** the footer's verbs (`visit-bar-model.ts`: On my way, Mark done, Not done, Move, Edit, Cancel visit, Collect, Refund); "What's included" (`VisitLines.tsx`); "Add a line" (`job-footer-model.ts`); Must be home (the Property block, `PropertyFields.tsx`); the money words (`src/lib/money/words.ts`); the not-done reasons (`src/lib/admin/not-done-flow.ts`); "On my way sent 9:12 am" and "Active since" (`design/job-fixtures.ts`: prototype). NEW: "This yard", "Last visit", "Gate 4512" as a line, "What the customer reported", "Aaron's stop", "More work for Christopher", "Move or reassign", "Book another visit".
- **Built from:** the office job page and visit panel (`RecordPanel`, `visitBar`, `StatusPill`, `VisitLines`, `Photos`, `NotesAndHistory`, Property block), `ContactActions`, `ChecklistRow`, `PinnedBar`.

### 3.5a More work for this customer (sell at the door)
- **Job:** T5. The spine put this under More; Hannah made it a first-class moment. It applies to the tech app first.
- **Where it appears:** (1) on the stop, part 8, right under the photos and notes just taken: a small section with the two actions **New job** and **New quote** (`NewJob`'s and the quote page's own words; the heading "More work for Christopher" is NEW). (2) at the closing moment: on Paid, a quiet pair under "Next: ...", the same two actions. So the flow reads: done, paid, book the repair, next stop.
- **New job, prefilled:** no customer step (this customer, this property). 1 the service list first, Repair on top after a turn-on or a blowout, each with its price rule from the catalogue ("$145 visit, then $145 an hour": `src/lib/services.ts`). 2 what was found: the note and photos just taken on this visit are offered to attach (the line's description, `line_item.description`; photos stay on the visit they were taken on: see section 13). 3 added lines (`lines.add`). 4 day and time: the calendar with the office's recommended day already chosen (`offerFor`), its times, and who has the room; a tech books himself by default, Ryan sees Who. 5 pinned **"Book and text Christopher"** (`NewJobService`). Then the booked confirmation and back to the stop (or on to "Next: ..." when it began on Paid).
- **New quote, prefilled:** the same customer, the lines from the price list, the total above the pinned "Send to Christopher, $290"; at the door, "Mark approved".
- **Recommended but not booked is not lost:** leaving either flow without booking keeps a note on the visit, "Recommended: replace the zone 4 valve" (`events.note`, kind `note`; the wording is NEW). It shows in the visit's and the customer's Notes and history, and as a row in Ryan's to-do list under Customers waiting (a NEW alert kind: section 13). A quote draft, when one was started, is kept as the draft it is.
- **The customer's message:** the "what we did" report (`src/emails/visit-report.ts`) already goes with the receipt; the booked job sends the existing booking confirmation and date-set text, and a sent quote sends the existing "Your quote" message. Putting the booked job or the quote link INSIDE the what-we-did message would be new and is not proposed.
- **Presses, turn-on done, book a repair for next Tuesday at 10, next stop:** from Paid: New job (1), Repair (2), Tuesday (3), 10 am (4), Book and text Christopher (5), Next: 480 Briggs St (6). Booked in 5; on the recommended day in 3. From Mark done it is 7 in all (Charge is the one before).

### 3.6 Paid?
- **Job:** T6. The likely way to pay as one press.
- **First screenful:** the amount as the hero figure with the service under it; the card on file chosen and said once; Check, Venmo, Cash as rows; Send an invoice and, only with no card, Pay later, quiet.
- **Primary:** "Charge $95" (or the chosen method's own: "Record $95 paid").
- **States:** card on file, no card, check chosen (its number box, number pad), partial payment, no price yet (Add a line first), card failed, offline ("Needs signal." on the card row; the other ways offered).
- **Words:** "How is this paid?", "Charge the card as agreed", Check, Venmo, Cash, Send an invoice, Pay later (`src/lib/money/collect.ts`, `VisitFooter.tsx`). NEW: "Needs signal.". **Built from:** `CollectPayment`, `ChoiceRows`, `ActionBar`.

### 3.7 Paid
- **Job:** T6, T12. It is recorded; drive on.
- **First screenful:** a tick, "$95 paid", how, where the receipt went (the true channel); the next stop as a small card.
- **Primary:** "Next: 153 Weld County Rd 5". **Secondary:** under it, quiet: **New job** and **New quote** for this customer (3.5a), then "Back to today". Last stop: "Every visit is done."
- **States:** paid, paid on the last visit, offline (recorded, "waiting to send"). No Undo for done once a payment exists.
- **Built from:** the receipt words (`src/lib/money/words.ts`), `NextStopCard` (compact).

### 3.8 Not done
- **Job:** T7. Say why, get it back on a day.
- **First screenful:** the office's reasons as rows; then the calendar on the soonest open day with its times.
- **Primary:** "Move and text Christopher". **Secondary:** "Later" (to Unscheduled with the reason). A tech's Not done leaves a row in Ryan's Inbox.
- **States:** no reason chosen, no open day, must be home (the text asks), offline (queued).
- **Built from:** `NotDoneDialog`, `MoveDialog`, `DayCalendar`, `FieldSheet`.

### 3.9 Move or reassign
- **Job:** A1, A2, R4.
- **First screenful:** Who (Me first for Ryan; a tech has no Who row), then the calendar on the soonest open day, times, one optional line for the text.
- **Primary:** "Move and text Christopher". **Secondary:** "Without texting" (off for a booked time).
- **States:** inside the customer's 24 hours (the warning, it goes through), must be home (asks), no open day.
- **Built from:** `MoveDialog`, `SplitButton` drawn as a primary with a quiet second button, `PeopleMenu`'s list.

### 3.10 Jobs list (Ryan)
- **Job:** R1, R3, R6. Find a job; see what is unscheduled or late.
- **First screenful:** title and ONE summary line ("3 unscheduled, 1 late"); search; ONE Filter button (Status: Today, Active, Unscheduled, Scheduled, Late, Complete, Canceled; Who; Billing; Job), the chosen filter as a removable chip; cards in the office's default order.
- **Card (the one layout of 5.6):** job (service), customer and street, one state pill, the next day line, the money word at the right.
- **Primary:** none ("+" is the header's). **States:** no jobs yet, no match ("No jobs match." with Clear filters), loading, offline, error.
- **Built from:** `JobsScreen`'s `jobCard`, `DataGridCard`, `PhoneList`, `GRID_WORDS`.

### 3.11 Job page
- **Job:** R3, R5, R6; T5 when reached from a stop.
- **First screenful:** crumb "‹ Jobs", the service as title with "for Andrea Dalton" under it, the state pill; the customer strip (Call, Text, Directions); When, Who, Where, Total as four facts; then folded sections: What's included (lines), Visits, Checklist, Photos, Money, Notes and history.
- **Primary:** the office footer's next step (Schedule, Open visit, Collect $145). **More:** the office's.
- **States:** Unscheduled, Scheduled, Today, Active, Late, Complete, Canceled; Season Pass (`PassSeason`).
- **Built from:** the office job page (`RecordPage`, `JobFooter`, `footerPlan`), `CustomerCard` as a strip, `OfficeFold`.

### 3.12 The to-do list (the fourth tab; today called Inbox)
- **Job:** A3, R2, R5, R6 (Ryan); T10 (tech). What waits on a person, cleared two or three times a day.
- **Why it is not "an inbox":** the inbox research found that in field apps "Inbox" and "Messages" mean text threads only, and what needs the owner is called To do (Jobber). Ours put alerts, messages and news in one flat list under a name that promised a fourth thing; that is what Hannah could not read. The name is hers to pick (question 7); the structure below does not depend on it.
- **First screenful, in order:** 1 the title, and at its right the door **Messages** (3.13). 2 for Ryan, the Schedule's own people control (Everyone by default here; each row names the person). 3 one chip row, single choice, with counts: All, Visits, Customers, Money (hidden while the whole list fits one screen). 4 fixed sections, a count on each heading, longest waiting first inside each, the wait at the right ("40 min", "2 h", "Mon"):
  - **Visits today:** a visit past its window (`not-closed`, Late), a tech's Not done with its reason, an unscheduled visit (`unplaced`).
  - **Customers waiting:** a new request (`quote-request`), a customer's change (`customer-changed`, `pass-cancelled`), an approved quote, work recommended and not booked (3.5a), a text not delivered (`text-undelivered`); a text or call to answer once inbound exists.
  - **Money:** card failed (`charge-failed`), done and unpaid (`owed`, `charge-not-pressed`), invoice past due (`overdue`), no card (`no-card`), card expiring (`card-expiring`).
  - **Updates** (folded, never counted): for your information: a visit moved to you, paid, a new Season Pass (`new-pass`), texts paused (`texts-paused`).
  - **Done today** (folded).
- **Row:** an icon for the kind; who (the customer, and for Ryan the tech's initials); what, in `NeedsAttention`'s own sentence; the wait; ONE button in words that finishes it (Open visit, Collect $95, Send card link, Remind, Open request, Place). A press anywhere else opens the record.
- **Done, not read:** a row leaves by itself when the fact changes (paid, placed, marked done, answered). Only rows with nothing to do (Updates, an alert the office can already dismiss) have Dismiss, with Undo. No snooze.
- **Primary:** none pinned; each row carries its one action.
- **States:** "Nothing needs you." then Done today; a chip with nothing; loading; offline (reading works, a row's action queues or is off). **A tech:** his own stops only, no Money section (a failed card on his own stop appears on the stop), no chips, no people control.
- **Words:** `NeedsAttention.tsx` (the sentences, "Needs action", "Nothing needs you."), the `Attention` kinds (`src/lib/admin/types.ts`), the row actions from `NeedsAttention` (Remind, Dismiss, Open visit, Open customer). NEW, proposals: the section names "Visits today", "Customers waiting", "Money", "Updates", "Done today"; the chips "Visits", "Customers".
- **Built from:** `NeedsAttention`, `attentionRecord`, `groupUndelivered`, `PeopleMenu`.

### 3.13 Messages (inside the fourth tab, one press; also from every customer and stop)
- **Job:** R9 (Ryan: "he needs to be able to see messages", "an organized, category way of viewing those"), T10 (tech: his own customers).
- **First screenful:** "‹ Inbox", the title Messages; search (name, street, phone); one chip row with counts: All, Today's stops, Not delivered, Booking and visits, Billing, Requests and quotes, Season Pass (the catalogue's own journey names, `src/emails/messages/catalog.ts`), with "Needs a reply" first once inbound exists; for Ryan the people control (one tech's customers); then one row per customer: the name, the latest message with its category label, the time, the delivery state (`deliveryWords`). Trouble first (not delivered), then newest.
- **Why filters here and sections in the to-do list:** a to-do row has exactly one kind and the order of the sections IS the priority, so sections with counts answer "what kind of day is it" (the research's structure B). A conversation holds many kinds over time and has no stable section; one row per customer, by recency, narrowed by chips, keeps it one list. The research's evidence is the same: Housecall Pro's Inbox is "all recent conversations in chronological order" with filtered views.
- **States:** "No messages yet" (`MessageThread.tsx`); today every message is one we sent (the real `message_log` is outbound only), so there is no unread and no "Needs a reply" until two-way texting is built; loading; offline; error; texts paused (the office banner).
- **Built from:** `message_log` rows, `messageMeta`, `statusWords`, `deliveryWords`, `PhoneList`.

### 3.14 Thread
- **Job:** R3, R9, T10. What were they told; say something.
- **First screenful:** the customer's name, Call, and the stop it belongs to (press to open); the messages oldest first: automatic ones (reminders, receipts) as quiet labelled rows, hand-written ones as bubbles, each with its delivery words.
- **Primary:** "Send a message" (the office dialog: channel, the fixed opener, the count, "What Nick will see", the STOP line on a first text).
- **States:** first text, texts paused, not delivered (the reason), offline (Send off).
- **Built from:** `MessageThread` (`quietAutomatic`), `MessageDialog`.

### 3.15 Search (the header, both roles)
- **Job:** R3. The phone rings: find them in seconds.
- **First screenful:** the box with the keyboard up; results: people first, each with "Call Marcus" on the row, then their open stop, then documents (jobs, quotes, invoices by number); "New customer" last.
- **States:** nothing typed (recent), no match ("New customer" offered), a tech (his own customers and jobs only), offline.
- **Built from:** `CommandSearch`, `record-search.ts`, `field-search.ts`.

### 3.16 More (Ryan)
- **Job:** the door to the lists that are not daily. Customers, Quotes, Invoices, Requests (each with the rail's count), Notifications, who is signed in, Sign out. A sheet over the current screen. **Built from:** `MoreMenu`.

### 3.17 Customers, Quotes, Invoices, Requests (Ryan; the one office-list pattern of 5.6)
- **Job:** R3, R6. Find one; see what waits.
- **First screenful:** title and one summary line (Quotes: "2 waiting for an answer"; Invoices: "2 past due, $290 unpaid"; Requests: "2 new"; Customers: the count); search; ONE Filter; cards.
- **States:** empty, no match, loading, offline, error. **Built from:** each list's own `card` mapping, `DataGridCard`, `PhoneList`.

### 3.18 Customer page
- **Job:** R3 (who, where, what we did, what they owe); T4a from a stop.
- **First screenful:** name; Call, Text, Directions; the next visit; what is unpaid; then folded: Jobs, Quotes, Invoices, Property, Notes and history, Messages.
- **Primary:** New job. **Built from:** the office customer page, `CustomerCard`, `OfficeFold`. A tech sees it only for a customer of his own stops.

### 3.19 Quote page, New quote
- **Job:** T5, R3. A simple quote in under five minutes.
- **First screenful:** the number and state pill, the customer strip, the lines as rows (a line opens its own edit sheet), the total always in view above the pinned primary.
- **Primary, by state:** "Send to Andrea, $145" (draft); "Mark approved" (sent, at the door); Convert to a job (approved). **States:** Draft, Sent, Approved, Declined, Replaced, Archived; nothing priced.
- **Built from:** the office quote page and `QuoteSheet`.

### 3.20 Invoice page
- **Job:** R6. **First screenful:** number, state pill (Invoice sent, Past due, Paid), the customer strip, the total and the due day, the lines folded. **Primary:** Record the payment or Remind. **Built from:** the office invoice page.

### 3.21 Request page
- **Job:** R3. **First screenful:** "Request from Rosa Delgado", New or Seen, the customer strip, their words and photos. **Primary:** New quote (or New job). **Built from:** the office request page.

### 3.22 Book a job (New job)
- **Job:** R3, T5.
- **First screenful:** customer (search; the current stop's customer offered first), service rows with prices, zones from the property, the recommended day already chosen ("Other days" behind a press).
- **Primary:** "Book and text Andrea". **States:** new customer, Season Pass, no day ("No day yet, nothing is sent"), quote first, no open day.
- **Built from:** `NewJob`, `new-job-model.ts`, `DayCalendar`.

### 3.23 New customer
- **Job:** R3, T5. Name, phone, address type-ahead. **Primary:** "Add customer". **Built from:** `NewCustomerSheet`, `AddressSearch`.

### 3.24 Notification settings, push
- **Job:** T10, R2. Settings: one switch per kind this person can get. Push: opens the thing itself; a tech's are about his own visits. The ask is one sentence in context on the first assigned visit, never at launch. **Built from:** `PushScreens`, `push-model.ts`, `PermissionAsk`.

### 3.25 Sign-in
- Email, then the code; denied; failed. **Built from:** `AppSignIn`.

### 3.26 Offline, error, loading, empty (5.11)
- Defined once, used on every screen above.

---

## 4. The object model on one page

One record each, the office's (`docs/DATA_MODEL.md`), from the office's sample world. A record looks the same wherever it is reached.

| Object | Is | Its page | Reached from | Shown as a row on |
|---|---|---|---|---|
| Customer | the person who pays; holds the card on file | Customer page | a stop's strip, a thread, search, More then Customers, a job, quote, invoice or request | Customers, search |
| Property | the yard: zones, controller, backflow, the way in, must be home, standing notes | part of the stop ("This yard") and of the Customer page | a stop, the customer | never alone |
| Job | what was sold: its lines, its visits, its money | Job page | Jobs, a stop's job line, the customer, search, Needs action | Jobs, the customer's Jobs fold |
| Visit (a stop) | one trip on a job: day, time window, who, state | The stop | Schedule, Home, the job's Visits, a thread, a push, Needs action, search | Schedule, Home's counts |
| Quote | priced lines waiting for a yes | Quote page | More then Quotes, the customer, search, "+" | Quotes |
| Invoice | frozen lines with a due day | Invoice page | More then Invoices, the customer, the job's Money, Needs action | Invoices |
| Payment | a row of money in (a refund is a negative row) | the receipt | the stop's Money, the job, the invoice | Paid; the money word on a done row |
| Message | one thing we sent a customer (`message_log`), with its delivery | a bubble or a quiet row in the Thread | Inbox then Messages, Text on a stop, the customer | Messages (one row per customer) |
| Alert | something waiting on a person (`admin_alert` and the worked-out kinds of `Attention`) | none: it points at its record | Home's Needs you, Inbox then Needs action, a push | Needs action |

Same record means: "206 Coal Creek Dr" on Ryan's Home, on Aaron's Schedule, in the Jobs card, in the thread header and in search is one visit with one state pill and one time window. The sample data is the office walkthrough's world (`src/lib/admin/` snapshot, `design/walkthrough/data*`); the field's hand-written fixture world goes, leaving thin selectors ("this person's visits today"), with a test that every name and street in a field story exists in the office world.

---

## 5. The patterns, defined once

### 5.1 Header
One recipe. Root screens: the title at the left (Barlow Condensed, navy) and nothing else; Home alone adds More (icon button, left) and the Activity bell with its count (right). Search and "+" are no longer in the header: Search is a tab and "+" is the round button at the bottom right. No logo row inside the app (it costs 56 px on every screen; the logo is on sign-in). Drill-in screens: "‹ Parent" above the title, the state pill beside the title, More at the right when the record has one. Both roles get the same header; the tech's account (who is signed in, Notifications, Sign out) is in More.

### 5.2 Tab bar
Every tab is an icon AND a label, always. One active style (the filled pill behind the icon, the label in white); no tab is ever drawn as a button or an outlined box. A badge is a navy-on-white count at the icon's top right, the same on every tab. The same four for both roles: Home, Schedule, Search, Messages (drawn from one spec, `fieldTabSpec`); the only count is on Messages. It is on every screen, under the pinned bar. Limit: five tabs; there is no More tab (More is Home's top left).

### 5.3 Pinned action bar
One full-width primary, 48 high (56 where a wet thumb is likely), safe-area padding, the content fading out above it. At most one quiet secondary beside it (Not done), and More at the right on a record. Never a navigation word ("Open visit", "Close").

### 5.4 Cards and list rows
- **Card:** white on the cream page, the admin radius, one soft shadow token; 16 padding. The hero card is the only card on a screen with a stronger presence.
- **Stop row:** two lines. Line one: the street; line two: customer and service. The time on its own line at the left or right, never truncated; a small stop number; the area colour as a dot; one pill only when the state is not the group's own (Active, Late); a done row is quieter with a check and its money word.
- **Record card (5.6):** one layout for Jobs, Quotes, Invoices, Requests, Customers.
- **Inbox row:** icon in a tinted circle, one or two lines, age, one action.

### 5.5 Status pills: the one vocabulary
`StatusPill` only; a state is never colour alone.

### 5.5a A person's colour (Dec 3 2026, fix round 3)
**One rule, everywhere:** a person's colour is their place in the organisation's list, the office Schedule's own `personStyle(index)` (Ryan first, orange; Aaron second, navy; then green, lake blue, plum). It is the same on a map pin, a Schedule row's left edge and the People dot. **A card's or row's coloured left edge appears only on a screen whose list holds more than one person** (Schedule: Everyone, Week); a screen that lists one person's visits (Home's cards, a tech's whole app) has no coloured edge at all, because the colour would say nothing there, and the pill says the state (the old Home edge was a STATE colour, navy for Ahead, which read as Aaron's colour on Ryan's cards). Home's pins stay in the person's own colour, so Aaron's pins are navy and Ryan's orange wherever either appears. Code: `personColourIndex` in `field-view.ts` for Home, `whoseOf` for lists.

### 5.5b Accessible names (Dec 3 2026)
Every control in the field app has an accessible name that says what it is and what it is about ("Bryan Foster, 792 Cherry Ave, Repair, 11:45 am to 1:45 pm, Ahead"; a map pin "Visit 3, 11:45 am, 792 Cherry Ave", a real button, not hidden). A screen reader and an AI agent drive the app by its accessibility tree. `unnamedControls` (`src/lib/a11y/unnamed-controls.ts`) is run after every `Admin/Tech view` story by the Storybook preview's `afterEach`, which fails the story on any unnamed button, link or input.

### 5.5c The "+" and the end of a list (Dec 3 2026)
The round "+" never covers a row. On a screen with a pinned action bar it sits in that bar's row at the right; on every other screen it sits in a reserved strip (`field-fab-strip`, the pinned bar's height and look) above the tab bar, so a list scrolls under the strip and ends above it. The day line on Home's map has a solid scrim (`field-home-scrim`), the map's labels are placed by `placeLabels` (a time goes on the free side of its pin, or is left off when two pins are closer than a label is wide; the focused and the next pin always keep theirs).

| About | Words (the office's) |
|---|---|
| A visit or job | Unscheduled, Scheduled, Today, Active, Late, Complete, Canceled; Not done as a visit's outcome |
| Money | Paid (with how: "Paid, Venmo"), Unpaid, Invoice sent, Past due, Failed, Refunded |
| A quote | Draft, Sent, Approved, Declined, Replaced, Archived |
| A request | New, Seen, Archived |
| A message | Sent, Delivered, Not delivered (with the reason) |
| A count or group | "N of M done", Late, Ahead today, Done today |

**Complete** is the state word for a visit AND a job (Hannah, Dec 2 2026), in the office admin too: "Done" goes away as a state word (pills, group headings, `JOB_WORDS`, Home's groups). The BUTTON "Mark done" stays (listed as a question below).

Rules: **Active** is the state after On my way; "On my way sent 10:42" is its quiet note, never the pill. **Late** is a note beside the pill and a group heading, so a stop can be Active and late. The button is "Mark done"; the state is **Complete**; a count is "N of M Complete". Never: "On my way sent" as a state, "Working now", "Open", "Done" as a state word, "Past its window" (retired for Late), "Waiting on you", "Earlier".

### 5.6 Office lists on a phone (Jobs, Quotes, Invoices, Requests, Customers)
ONE pattern:
1. Title and ONE summary line. No tile grid: the month's stats (pipeline, close rate, approved this month) are Reports matter and stay on the desktop.
2. One search.
3. ONE Filter button that opens a sheet (status and the list's other filters). The current filter shows as a removable chip beside it. The desktop's tab strip of seven statuses is not drawn on a phone.
4. Cards with a single layout: title; customer or what; one status pill; the date line; money at the right.
5. The row's one action (Remind, Send) INSIDE the card as a quiet button, never floating outside it.
6. The whole card opens the record inside the app (the app takes the press; a row is not a plain link to `/admin/...`).
Limit: 50 cards, then "Show more"; search and Filter are how a long list is used.

### 5.7 Filters: chips or a segmented control
- **Segmented control** (`SegmentedControl`): two or three fixed views of the same place. Schedule: Day | Week. Nowhere else in the app.
- **Chips** (single choice, counts, sideways scroll with an edge fade): narrowing one list by a handful of known kinds. The to-do list (4 chips, hidden on a short list) and Messages (7).
- **Filter button and sheet:** a list with several independent filters (5.6).
- **Sections or filters for categories?** The to-do list uses SECTIONS (and chips that narrow to one); Messages uses FILTERS. The reason is in 3.13, and it is what the inbox research found: organise things-to-do by type with the urgent section first, keep conversations chronological with filtered views. The research also says no segmented control in this tab: a waiting text would then live in two lists. So Messages is a door (a labelled button at the title's right), not half of a switch.

### 5.8 Sheets
One at a time, with a name, a grabber and a quiet Cancel; never a sheet on a sheet. Used for: "+", More, Filter, Not done's reasons, the people list, a quote line's edit. A dialog (`ConfirmDialog`) only for money or the irreversible.

### 5.9 The Undo line
One line at the bottom, above the pinned bar, never over a title; 10 seconds; gone when its action can no longer be undone (no Undo for done once a payment exists). Words: what happened, then Undo ("Texted Christopher: Ryan is on the way. Undo").

### 5.10 Money words and who sees money
Only `src/lib/money/words.ts`. Ryan: Home's four figures, every row's money word. A tech: the price and Collect on his own stop and the money word on his own done rows; never a total (question 6).

### 5.11 Empty, loading, offline, error
- **Empty:** the office's own sentence and, when there is one, the way on ("Nothing booked today." with Open Schedule; "Nothing needs you."; "No messages yet").
- **Loading:** skeleton rows in the shape of what is coming; the header and tab bar are already there.
- **Offline:** one banner under the header ("No signal." and how many wait); reading works from the phone's copy; a write queues and says "waiting to send" on the item itself; what cannot queue (a card charge) says "Needs signal." in place.
- **Error:** the office's error state with Try again, next to where it happened; what was typed is kept.

### 5.12 People, and what scales
**Whose schedule is shown is always the one people control** (the office `PeopleMenu`: Me, a person, Everyone; search from 8 people), in the Schedule header, showing its current value. There is no "X's day" mode and no back line. **The team summary lives on Home**: one line that always fits ("4 people out, 62 of 110 done, 2 late"), a list capped at the 3 who most need him (late first, then least done), and "See everyone" opening the full Team screen (late first, then least done); a pressed row opens Schedule set to that person through the same control. One or two other people: the rows, no "See everyone". Nobody else: no Team block.

| List or control | Sized for | Limit | Past the limit |
|---|---|---|---|
| Tabs | 5 (Ryan), 2 (tech) | 5 | More |
| People control | 1 to 25 | 7 rows in the sheet | search (from 8) |
| Home, Team | 3 rows and a summary | 3 | "See everyone" (the Team screen scrolls; 25 rows) |
| Home, Needs you | 3 | 3 | "See all (N)" |
| Home, Today's visits | 3 counts | always 3 | Schedule |
| Schedule today, one person | 30 stops | hero + Ahead in full, Done folded | scroll; Done stays folded |
| Schedule today, Everyone | 25 people, 300 stops | per person: a heading with "N of M done" and the next 3 stops | "Show all 22" per person, or pick the person |
| Day strip | Today + 6 days | 7 chips, snap, edge fade | Week; a date beyond that through the calendar in the strip's last item |
| Unscheduled | a counted entry | the entry is one row | its own list, 50 then "Show more" |
| To-do sections | 3 counted, 2 folded | each section shows 5 | "Show all 12" in the section; its chip narrows to it; Ryan's people control narrows to one tech |
| To-do chips | 4 | fits 375 without scrolling | no fifth chip: a new kind joins a section |
| Messages chips | 7 or 8 | one row, sideways scroll with a fade | no more without retiring one |
| Messages | 200 conversations | 50 rows | search, chips, "Show more" |
| Thread | a customer's history | newest 50 | "Earlier messages" |
| Office lists | hundreds | 50 cards | search, Filter, "Show more" |
| Search results | 5 people, 3 stops, 5 documents | 13 rows | "All 24 customers" opens Customers with the search |
| Checklist | 4 to 8 rows | all shown | a longer list scrolls; no fold |
| Photos | 30 a visit (the office cap) | a strip of 4 and a count | the grid |

---

## 6. The journeys, end to end

### Ryan's day
1. **6:40, kitchen. Is today set? (R1, A3)** Opens the app: Home. Revenue today $1,480, 0 done. Team: "3 people out, 0 of 31 done". Today's visits: 31 ahead. *0 presses.*
2. **Tomorrow's first stop moved overnight (T10).** Needs you: "Amy Dawson canceled Repair, Wed, Nov 18." Presses it: the stop, canceled. Back. *2.*
3. **7:55, cab. His first stop (A1, T3).** Home, "My next stop": On my way. The text goes, the Undo line shows, the stop opens. *1.*
4. **At the yard (T4a, T4b, T6).** Reads This yard and Last visit; ticks the checklist; Mark done; Charge $95; "Next: 153 Weld County Rd 5". *3 plus the boxes.*
5. **Mid-job, the phone rings (R3).** Search, types "marc", "Call Marcus" is on the row; or reads his page first. *2.* He wants a day: "+", New job, the service, "Book and text Marcus" on the recommended day. *4.*
6. **A repair needs more (T5).** A part he has on the truck: on the stop, Add a line, the part, Save. *3.* Bigger work: the stop's "More work" section, New quote, lines, "Send to Andrea, $240"; she says yes at the door: "Mark approved". *5.*
7. **11:30, between stops. How is everyone? (A2, R2)** Home tab: "Aaron Lee: 4 of 12 done, 1 late" is the first Team row. Presses it: Schedule set to Aaron, the late stop on top. Opens it, Text: the thread; "Send a message". *4.*
8. **(Dropped, Dec 2 2026: no in-app ask to Ryan; a tech texts or calls him.)**
9. **Aaron is behind; Ryan takes one (R4).** That stop, More, Move or reassign, Me, Move and text. *5.* It appears in Ryan's own Schedule.
10. **Lunch. Clear the queue (R6, A3).** the fourth tab (badge 6). Money: "The card for Marcus Bell didn't go through": Send card link. "Invoice past due": Remind. Requests: Open request, New quote. *1 or 2 each.*
11. **5:40, driveway. Did we get paid? (R7)** Home: Done $1,290, Unpaid $190. Today's visits, Done: the rows with "$95 unpaid". One is a check he forgot to record: the stop, Collect, Check, Record $95 paid. *5.*
12. **Is tomorrow ready? (R1)** Schedule, tomorrow in the strip, Everyone. Unscheduled (2): Place each. *3, then 3 each.*

### A tech's day
1. **6:45. Load the truck (T0).** Opens the app: Schedule, today. 12 stops; two are repairs, each row says what was reported. Opens one: the customer's words and photos, the quote's lines. *0, then 1.*
2. **7:55. First stop (T1, T2, T3).** The hero: 8 to 10 am, the street, the customer, fall blowout. On my way. The stop opens; Directions. *2.*
3. **At the yard (T4a, T4b).** This yard, Last visit; the checklist. *0 plus the boxes.*
4. **Done and paid (T6).** Mark done, Charge $95, "Next: 480 Briggs St". *3.*
5. **Blowout run (T12).** On my way, Mark done, Charge, Next, twenty times. *4 a stop.*
6. **Nobody home where someone must be (T7).** Not done, "Could not get in", the soonest open day is already chosen, "Move and text Paul". *4.* Ryan gets the row.
7. **The turn-on is done and two heads and a valve need replacing (T5).** A photo and a note of what was found. Mark done, Charge $145. On Paid: New job (the customer is already there), Repair, next Tuesday, 10 am, "Book and text Christopher"; then "Next: 480 Briggs St". *6 from Paid.* Had Christopher said "send me a price": New quote, the lines, Send. Had he said "not now": the note "Recommended: ..." stays on the visit and Ryan sees it.
8. **A stop is added at 1:40 (T10).** Push: "Added: 91 Main St, 2:30." It opens the stop; it is in his Ahead list. *1.*
9. **(Dropped, Dec 2 2026: no running-late text.)**
10. **Evening (T11).** A day in the strip, or Week. *1.*

---

## 7. Consistency audit: the current build against this design

Severity: 4 blocks a job or says something untrue; 3 breaks the model in a way a person notices at once; 2 inconsistent; 1 polish.

| # | Screen | What is wrong | Sev |
|---|---|---|---|
| 1 | Whole app | Ryan has no Home; he lands on his own Schedule with business facts wedged in its header (A3 unserved) | 4 |
| 2 | Schedule today (Ryan) | No people control on today; a tech's day is a hidden mode ("Aaron's day", "Back to my day"); one stacked line per person; Everyone on today unreachable (A2) | 4 |
| 3 | All field stories | The app runs on its own hand-written world (Christopher Bishop, Nick Larson) with every stop given a gate code and a repair as "Any time"; the same customer does not have the same facts as in the office prototype | 4 |
| 4 | Inbox (tech story `app--inbox`) | Rows "Nick Larson replied: Can you come after 3?" (inbound texting does not exist; the flows doc promised nothing is faked) and "Paid, card" (not something that waits on anyone); crumb "‹ More" for a person with no More | 4 |
| 5 | Inbox (Ryan) | One pile under "Waiting on you": late, canceled, request, failed card, undelivered text in one list; no groups, no filters, no action on a row (read-only), no Messages segment in sight | 3 |
| 6 | The stop, the hero, the Schedule row | After On my way the pill says "On my way sent"; the office state is Active | 3 |
| 7 | Next stop hero and the stop | Built round the gate code: a slab with a second boxed paragraph; the common case (no code) is the leftover | 3 |
| 8 | Tab bar | Ryan: Schedule, Inbox, Search, More (should be Home, Schedule, Jobs, Inbox, More). More is drawn as an outlined box, and when active as an orange slab unlike the others; at some widths Schedule and Inbox lose their labels | 3 |
| 9 | Header | Two headers: Ryan's has "+" only (search is a tab); a tech's has "+", search and an avatar. A 56 px logo row on every in-app screen; standalone stop stories have none, so the same screen has two tops | 3 |
| 10 | More, Quotes (and Invoices, Requests, Customers) | The desktop page stacked on a phone: a band of five stat tiles (Open pipeline, Waiting for an answer, Approved this month, Declined this month, Close rate) fills the top; a seven-item status tab strip; the row's "Remind" floats outside its card; a row is a plain link to `/admin/quotes?quote=...` | 4 |
| 11 | Schedule header | Three counts for one thing: the "Needs action 10" chip, the Needs action badge 10, and More's badge 2 (which counts something else and does not say what) | 3 |
| 12 | Schedule today | Title "Today, 1 of 5 done" beside an outlined chip of equal weight; money as three loose words; day strip clipped at the right edge with no fade or snap; the last row is sliced by the pinned bar | 2 |
| 13 | The stop | What the customer reported is not on it (T0); standing notes and earlier findings have no place (T4a); Add a line is under More inside "Edit the price" (T4c); no "Book another visit" (T5) | 3 |
| 14 | Paid?, the stop | The pill reads "Complete" while groups and counts say "done" and the shipped admin's `JOB_WORDS` says "Done": two office vocabularies, never reconciled | 2 |
| 15 | Jobs | Under More, not a tab; opens the office job page, where the customer is a sentence, not a strip with Call | 3 |
| 16 | Search | A tab for Ryan, a header button for a tech; the results sheet hangs from the top of the screen | 2 |
| 17 | Customers, Jobs lists for a tech (`app--customers`, `app--jobs-phone-list`) | Built and storied, reachable from nowhere in a tech's bar: orphan screens | 2 |
| 18 | Thread | Opens the office dialog over the whole screen for every reply; fine today (one-way), but the thread's header does not name the stop it belongs to in the standalone story | 2 |
| 19 | Schedule rows | A thin colour bar and cramped number and time columns; "Any time" on the second row too | 2 |
| 20 | `fieldTabs`, `FIELD_WITHOUT`, `docs/ROLES.md`, flows doc, build plan | Each states a different bar; ROLES still calls the tech's "+" an open question that the build plan closed; `FIELD_WITHOUT` hides Home | 2 |
| 21 | Schedule: Week | The office has Week, Day, List; the phone has a strip whose last chip is "Week": the view switch is hidden at the end of a scrolling row | 2 |
| 22 | T8, T9, R4 bulk, R5, R10 | No flow exists (proposals, section 8) | 3 |
| 24 | Words | The earlier new-word lists were built without approval ("This yard", "Last visit", "Waiting on you", "Earlier", "Next:", "Needs signal.", "Aaron's day", "Back to my day", "Move or reassign", "Place and text"); no test stops a made-up string | 4 |
| 25 | Data | Field fixtures show things with no column or derivation: a checklist per service, an inbound reply, hand-typed last-visit notes, "Active" with no stored start; the office prototype's quotes and requests are treated as real records | 4 |
| 26 | The stop, Paid | Selling more work at the door (T5) is buried: New job and New quote only through "+", with no customer chosen; nothing after Paid; a recommendation that is not booked is lost | 4 |
| 23 | Design system "Field app" page | Still describes "My day" and "Everything" doors and the old bar | 1 |

---

## 8. Proposals

None open. P1 (Running late), P2 (Ask Ryan), P3 (Move the rest of the day) and P4 (Text these customers) were deleted by Hannah on Dec 2 2026 (section 10).

---

## 9. Contradictions found, and how this doc settles them

### 9.1 Between Hannah's decisions today and the older docs (her decisions win)

| # | Older doc says | Decided today | What changes |
|---|---|---|---|
| 1 | Research 6.3, heuristic review, teardown mistake 1: the owner's "needs me" list and a dashboard must NOT be his home; Schedule is home for both | Ryan lands on **Home**: revenue, a small dashboard, what is going on today | Home is built; see disagreement 9.3-1 for the one thing the evidence still asks of it |
| 2 | Build plan, ROLES, flows, `fieldTabs`: Ryan = Schedule, Inbox, Search, More | Ryan = Home, Schedule, Jobs, Inbox, More; search in the header | `fieldTabs`, `FIELD_WITHOUT`, all four docs |
| 3 | Build plan step 1, flows, research: one line per person above the next stop; a pressed line shows "Aaron's day" | Not scalable. One people control; the team summary on Home | "Aaron's day" and "Back to my day" are retired words |
| 4 | ROLES table: "Today's money on My day: Admin, one line"; flows: money line under the Schedule title | Money is Home's hero; the Schedule header loses it | ROLES row becomes "Today's money on Home" |
| 5 | ROLES: "Reports and revenue: in the phone app nobody" | Ryan's Home shows revenue | Today's four figures are not Reports; the month stays on the desktop. ROLES must say so |
| 6 | Build plan and heuristic storyboard: the chip reads "On my way sent 10:42" | The state is **Active**; "On my way sent" is its quiet note | The stop, the hero, the row |
| 7 | Build plan step 1 and 2, JTBD moment c, DESIGN.md: "the gate code with Copy, the way-in line" in the hero and the stop's first screen | No design round gate codes; one compact line only when it exists | Hero, stop, fixtures, the storyboard's wording |
| 8 | Heuristic storyboard: "Next: 153 Weld County Rd 5, repair, any time"; CLAUDE.md: a one-off left at Any time stays untimed | A day is always booked with a time; "Any time" is rare | Sample day; the hero is never "Any time" |
| 9 | Build plan: Inbox is "one list, two groups: Waiting on you, Earlier" | Organised: sections by what to do, filters, a person filter, and messages by category (9.4) | "Waiting on you" and "Earlier" are retired words |
| 10 | Flows: a "Needs action N" row on the Schedule's today | The count is the Needs action badge and Home's "See all" | The chip goes |
| 11 | Build plan: Jobs under More; Search a tab | Jobs a tab; search in the header | |
| 12 | Research: a tech has no "+" and no search; ROLES' Dec 2 paragraph still calls it open | A tech has both (Hannah, Dec 1) | ROLES paragraph |
| 13 | Parity matrix F14, never fixed: field fixtures disagree with the office | Data is the office's sample world | Fixtures deleted for selectors, with a drift test |

### 9.2 Inside the office's own vocabulary
- **Done or Complete.** The shipped admin's `JOB_WORDS` says "Done"; the newer job flow and Jobs grid (`GRID_WORDS`) say "Complete"; Home says "Done today"; the verb is "Mark done". This doc: the pill is Complete, the verb and counts say done (5.5). Question 3.
- **Late or Past its window.** CLAUDE.md's Home section still says "Past its window"; field build 3 made it Late everywhere and the grid says Late. This doc: Late.
- **One pill or two.** The office recipe gives a visit two pills (work and money, `StatusPills`); the spine says "the one state pill". This doc: one pill in the title (the work state); the money word sits with the price and on done rows.

### 9.3 Disagreements with the spine (raised, not silently changed)

1. **Home's order puts "My next stop" fourth.** At 375 by 812 the header, Revenue, Team (a summary and three rows) and Needs you (three rows) come to about 640 px of the 700 visible, so on a day when Ryan runs his own stops his next stop starts at the fold and is under it on a smaller phone. The top-ranked jobs in the research (finish a stop, know the next stop; the two with score 6 to 9) are his too (R8), and the teardown's first listed mistake is the dashboard before the work. **Proposal:** keep Hannah's order as the default, and on a day when Ryan himself has stops ahead, show "My next stop" second, right under Revenue. Home stays the business view; his hot path keeps its one press without a scroll. Question 1.
2. **Schedule "view Day / Week / List" plus a day strip.** Three views and a seven-day strip is two controls for "when". On a phone the strip IS the Day view; List (the office's visits grid with filters) duplicates the Jobs tab, and the research found people distrust two lists of the same work. **Proposal:** Day | Week only; no List on the phone. Question 4.
3. **(Settled, Dec 2 2026: no notes from Ryan; the tech's Needs action holds changes to his day and customer changes.)**
4. **T12, "without opening the stop".** The decided hot path opens the stop after On my way (so Mark done is one press, already there). Doing both from the row would save no press and removes the first-screen yard facts on the days they matter. **Proposal:** keep the 4 presses as decided; no row-level Mark done. If Hannah wants a true route mode for blowout days it is a new flow (not in section 8 because nothing asks for it yet).
5. **More omits who is signed in.** The spine lists Sign out; the build plan lists who is signed in beside it. Kept: the name, then Sign out.

### 9.4 The inbox research against Hannah's words on messages (resolved here, name left to her)

- **The research says:** one place, a to-do list in sections; conversations are rows in it and live on the customer; "a Messages tab is added only when texting volume earns it"; do not call it Inbox.
- **Hannah says:** the tab is in her list as "Inbox"; and Ryan "needs to message people (possibly in mass), he needs to be able to see messages. He needs an organized, category way of viewing those."
- **These disagree on one point:** whether there is a place to SEE all conversations now. Her words win: there is.
- **Design (this doc):** the tab IS the to-do list, and Messages is a clear door inside it, one press, and also reachable from every customer page and every stop (Text). A waiting text (later) is a to-do row that opens the same thread, so nothing lives in two lists.
- **The alternative, two tabs** (To do and Messages): Messages is zero presses away and has its own badge. Against: Ryan would have six tabs or lose Jobs; a tech gains a third place; and today every message is outbound, so the tab would hold nothing that needs him. If two-way texting ships and volume grows, Messages can be promoted to a tab without redesigning either screen.
- **The name of the tab** is settled: Needs action, with Messages a section inside it (section 10).
- **Earlier steer overturned:** the segmented control "Needs action | Messages" and the seven groups by alert kind (my earlier brief) give way to the research's four sections and the door; the kinds are kept as what each section holds.

---

## 10. Settled (Hannah, Dec 2 2026), and what is still a question

### Her answers

1. **Home:** "My next stop" is SECOND on Ryan's Home, under revenue.
2. **No in-app "ask Ryan".** A tech texts or calls him. Proposal P2 is dropped, and with it the tech's "notes from Ryan".
3. **The state word is Complete** for a visit AND a job, in the office admin too. "Done" goes away as a state word (pills, group headings, `JOB_WORDS`, Home's groups). The BUTTON "Mark done" stays (see the question below).
4. **Schedule on the phone:** Day and Week only. Day is the list of today's jobs. No List.
5. **No running-late text, no mass or bulk text, no rain-out.** P1, P3 and P4 are deleted.
6. **A tech sees prices and the normal Paid / Unpaid words on his stops.** No totals.
7. **The fourth tab is Needs action** (the office's own word), with **Messages** as a section inside it. Tabs: Ryan = Home, Schedule, Jobs, Needs action, More. A tech = Home, Schedule, Needs action. Header search and "+" (New job, New quote, New customer) for both.

Schema gaps (quotes, requests, checklist, Active, inbound replies, push settings) are fine in the prototype: they are drawn only from the office prototype's own data and marked in the story as not in the database yet. Section 13 stays the real build's database backlog. Inbound customer replies are never faked.

### Still a question for Hannah

- **The button "Mark done"** (the state is Complete): keep the button's word, or "Mark complete"? Built as "Mark done" until she says.
- **Words that have no admin string** (the app uses the nearest existing admin word; each is listed in `docs/plans/2026-12-02-field-words-for-hannah.md` once the words pass is built).

### Retired
"Waiting on you", "Earlier", "Aaron's day", "Back to my day", "On my way sent" as a pill, "Past its window", "Working now", "This yard", "Last visit", "Needs signal", "Move or reassign", "Ask Ryan", "Running late", "Move the rest of the day", "Text these customers", "Inbox" as a tab name, "Done" as a state word.

---

## 11. Notes for the build that follows

- The prototype is Storybook on sample data by design; nothing is wired until Hannah approves. The real build reads the live API (`visits.list` for the person, and so on).
- Order when she says go: (1) data: the office world and selectors, with the drift test; (2) the shell: header, tab bar, `fieldTabs`; (3) Home; (4) Schedule with the one people control; (5) the stop in the spine's order, Active, the way in as one line; (6) Inbox, both segments; (7) Jobs and the office-list pattern; (8) the visual pass over all of it, with before and after at 375 and 414; (9) docs: ROLES, flows, build plan, DESIGN.md, the Design system "Field app" page.
- Each step ends with screenshots a person has looked at, and the audit table above is re-run.

---

## 12. Words: the rule, the sources, the test

**Rule (Hannah, hard):** a word that exists in the office admin is used exactly. Nothing is made up. Every label, heading, status, button, message and empty-state sentence in the phone app is either traceable to an existing admin string (file and constant) or is on the NEW list for her approval BEFORE it is built. Default: do not build a new word; propose it. The earlier "new words built" lists (build plan, parity matrix) were never approved: every word on them is a proposal again, and where one is on screen today the audit counts it (row 24).

| Words | Source |
|---|---|
| Visit states: Unscheduled, Scheduled, Done, Canceled, Skipped; Not done; "Late" | `src/lib/admin/jobs.ts`: `JOB_WORDS`, `LATE_WORD`, derived by `statesOf` |
| Job stage: Needs a quote, Quote sent, Open, Complete, Canceled | `src/lib/jobs/stage.ts`: `STAGE_WORDS`, derived by `stageOf` |
| Jobs list status: Today, Active, Unscheduled, Scheduled, Late, Complete, Canceled | `design/JobsGridDesign.tsx`: `GRID_WORDS` (the office PROTOTYPE; see 13 for which have a derivation) |
| Money: Paid ("Paid, Venmo"), Unpaid, Invoice sent, Past due, Failed, Refunded | `src/lib/money/words.ts` (`visitMoney`, `jobMoney`); pill labels in `StatusPill.tsx` `LABELS` |
| Quote: Draft, Sent, Approved, Declined, Replaced, Archived. Request: New, Seen, Archived | `StatusPill.tsx` `LABELS`; `design/quotes/quote-model.ts`, `design/requests/request-model.ts` (prototype) |
| Home: Today, Done, Ahead, Unpaid; the group headings; "Nothing booked today..." | `HomeScreen.tsx`, `home-model.ts`, `TodayGroup.tsx` (`groupHeading`), `TodayVisits.tsx` |
| Needs action, "Nothing needs you.", every alert sentence, Remind, Dismiss | `NeedsAttention.tsx`; kinds in `src/lib/admin/types.ts` `Attention` |
| Visit actions: On my way, Mark done, Not done, Move, Edit, Send a text, Cancel visit, Collect, Open job, Undo done, Refund | `visit-bar-model.ts` (`visitBar`) |
| Collect: "How is this paid?", "Charge the card as agreed", Check, Venmo, Cash, Send an invoice, Pay later | `src/lib/money/collect.ts`, `VisitFooter.tsx` |
| Not done: the reasons, "Move and text the customer" | `src/lib/admin/not-done-flow.ts`, `visit-defaults.ts`, `VisitMove.tsx` |
| New job: the service names, the price rule line, "Book and text", "No day yet, nothing is sent" | `NewJob.tsx`, `NewJobService.tsx`, `new-job-model.ts`, `src/lib/services.ts` |
| Messages: kinds and journeys, delivery words, "No messages yet", "Send a message", the STOP line, texts paused | `src/emails/messages/catalog.ts`, `src/lib/messaging/delivery.ts` (`deliveryWords`), `MessageThread.tsx`, `MessageDialog`, `texts-paused.tsx` |
| Nav: Home, Schedule, Customers, Requests, Quotes, Jobs, Invoices | `admin-nav.ts` `NAV` |
| Record titles: the service, "for Andrea Dalton", "Request from ...", the numbers | `src/lib/admin/record-title.ts` |
| People: Everyone, the person names, "No one yet" | `PeopleMenu.tsx`, `today-model.ts` |
| Customer-facing: "What we did" | `src/emails/visit-report.ts`, `src/lib/portal/words.ts` |

Not found as a string in the admin code, though docs speak of them: "Push back", "Rain out" (planned only, CLAUDE.md step 3 "not built"); "Every visit is done." (the customer pass page has it, the admin does not). They are new words here.

**Planned test for the build phase (`field-words.test.ts`):** collect every user-visible string in the field app's screens and blocks (text nodes and `aria-label`, `title`, `placeholder` of the rendered stories, numbers and names from data left out) and fail when one is not in (a) the admin's exported word constants and strings above, or (b) an allowlist file `field-new-words.ts`, each entry carrying `approvedBy: "Hannah"` and a date. The allowlist is EMPTY until she approves; the test is written first and starts red with exactly the proposals of section 10.

---

## 13. Data: every element against the real database

**Rule (Hannah, hard):** every record, field and state the app shows exists in `src/db/schema.ts` and `docs/DATA_MODEL.md`, with real state values from the code that derives them. What has no column or derivation is flagged "needs schema", with a proposed column, and is NOT faked in fixtures. Nothing here was checked against a live database; it was read from the schema file and the code.

**The largest finding.** The office has TWO sample worlds, and the vocabulary Hannah calls "the office's" comes from the second. (1) The admin snapshot behind `getAdminData` (`src/lib/admin/`, `shape.ts`, `fixtures`) has the real shape: customer, property, job, visit, line_item, charge, invoice, event, message_log, person, service, admin_alert. (2) The clickable office prototype (`_screens/design/`, the walkthrough world) adds things the database does not have: quotes and requests as records, checklists, the visit states Today and Active, per-line photos. The phone app must take its sample data from (1) through the office's own shaping functions; everything it wants from (2) is in the "needs schema" rows below, to be decided with the office prototype, not invented by the phone.

| Screen element | Real source (table.column or the deriving function) | Exists today |
|---|---|---|
| Customer name, phone, email | `customer.first_name`, `last_name`, `phone`, `email` | yes |
| Card on file ("Visa ending 4242") | `customer.card_brand`, `card_last4`; `customerHasCard` | yes |
| Street, town | `property.address`, `property.town` | yes |
| Zones, controller, backflow | `property.zones`, `controller`, `backflow_location` | yes |
| Gate code, access note, must be home | `property.gate_code`, `access_note`, `must_be_home` (a tech sees them for his own visits: `gateYard`) | yes |
| Standing notes of the yard | `property.notes` | yes |
| Valve boxes, per-zone quirks ("zone 4 valve sticks") | none as fields; free text in `property.notes` or a `note` event | **needs schema** only if wanted as fields; otherwise it is the notes |
| Visit day, time window | `visit.scheduled_on`, `start_time`, `duration_minutes` (the window is two hours from the start: `windowEnd`, `today-model.ts`) | yes |
| Who has the visit | `visit.person_id` to `person` | yes |
| Stop order | `visit.stop_order` | yes |
| Service of a visit | `visit.kind`, `visit.service_id` to `service` | yes |
| Visit state: Unscheduled, Scheduled, Done, Canceled, Skipped, Not done | `visit.status` (unscheduled, scheduled, completed, cancelled, skipped, not-closed), `statesOf` | yes |
| "Today" as a state | derived: `scheduled_on` is today | derivable; no function in `src/lib` (prototype only) |
| **Active** ("Active since 9:12 am", "On my way sent 9:12 am") | no column. Derivable from the `message_log` row of kind `on-the-way` for the visit today (`sent_at`), while not completed. "Start without notifying" leaves no such row | **needs schema:** proposed `visit.started_at` (set by On my way or the quiet start); until then Active cannot be true for a quiet start |
| Late | derived: the window's end has passed and not done (`windowEnd`, `isOnToday`, `today-model.ts`; `LATE_WORD`) | yes |
| Complete as a visit pill | the visit word in the database's vocabulary is "Done" (`JOB_WORDS`); "Complete" is the JOB stage (`STAGE_WORDS`) and the prototype grid's word | conflict, question 3 |
| Not done reason | `visit.not_done_reason` | yes |
| Done day and time ("Done 11:20") | `visit.completed_on` is a DAY; the time is the `visit.done` event's `at` | day yes; time from the event |
| Lines, quantity, price, total | `line_item.name`, `description`, `quantity`, `unit_price`, `taxable`; `jobTotal` | yes |
| Hours on a repair | a line's `quantity` | yes (no timer, no clock) |
| Payment, how, reference | `charge` rows (`method`, `reference`, `paid_on`); `visitMoney`, `jobMoney`, `isPaid` | yes |
| Invoice, due day, state | `invoice` (status paid, unpaid, overdue); `src/lib/money/invoice.ts` | yes |
| Receipt and where it went | `message_log` kind `receipt`, its `channel` | yes |
| Photos on a visit | `photo` (visit_id, shown_to_customer) | yes |
| Before and after as labels on a photo | none | **needs schema:** proposed `photo.label` (before, after); or not built |
| A note on a visit | `event` kind `note` | yes |
| Last visit: date, service, who, the newest note | `src/lib/admin/last-visit.ts` over `visit` and `event` | yes |
| **Checklist** and its ticked boxes | none (ROLES: "Checklists wait on their own feature"); the office prototype draws one | **needs schema:** proposed `service.checklist` (jsonb list) and `visit.checklist_done` (jsonb), or its own table |
| **What the customer reported** (a request's words and photos) | none. The contact form writes nothing (Hannah, Nov 18 2026); the booking form's note and photos are prototype only | **needs schema:** proposed `job.reported` (text) with photos on the job's first visit, or a `request` table when Requests is built |
| **Request** as a record (New, Seen, Archived) | none; prototype only (`design/requests`) | **needs schema:** a `request` table. Until then More has no Requests and no "new request" row may be shown as real |
| **Quote** as a record (Draft, Sent, Approved, Declined, Replaced, Archived; a number) | partly: a job with `quote_sent_on`, `quote_accepted_on` (stage "Quote sent"); `quote_status` enum has awaiting, approved, declined; no quote table, no number, no draft or replaced | **needs schema** for the prototype's quote; the real shape today is "a job that needs a quote" |
| **Recommended work, not booked** | a `note` event can hold the words | words yes; as something the to-do list can find: **needs schema:** proposed event kind `visit.recommended` and alert kind `recommended` |
| Alerts in the to-do list | `admin_alert` (kind, key, job_id, message, `resolved_at`) and the worked-out `Attention` kinds (`live.ts`) | yes |
| A row "done" or dismissed | `admin_alert.resolved_at` | yes for stored alerts; worked-out kinds leave when the fact changes |
| "Done today" (rows cleared today) | `resolved_at` is today | derivable for stored alerts only |
| Updates: "a visit moved to you", "paid" | `event` kinds `visit.moved`, `payment.*` | events yes; a per-person feed of them: **needs schema** or a derived query; not an alert today |
| Messages, category, delivery | `message_log.kind`, `channel`, `status`, `delivery_status`, `delivery_error`, `sent_at`; the catalogue maps kind to journey | yes |
| **Inbound replies, unread, "Needs a reply"** | `message_log.direction` exists and is always "out"; `src/lib/messaging/inbound.ts` handles only STOP and START | **needs schema and a build** (two-way texting); never shown before |
| Per-person capacity, who has room | `person.capacity_by_kind`, `hours_start`, `hours_end`, working days; `offerFor` (`src/lib/scheduling/offer.ts`) | yes |
| Team progress ("4 of 12 done, 1 late") | derived from that person's visits today | derivable; `today-model.ts` by person |
| Revenue today: Today, Done, Ahead, Unpaid | `todayMoney` over line items and payments | yes |
| **Push settings per person, a device token** | none | **needs schema:** proposed `person_device` (token, platform) and `person.notify` (jsonb) |
| Offline queue ("3 waiting to send") | on the phone, not in the database; each write carries an idempotency key (`idempotency` table exists) | phone-side |

**Planned test for the build phase (`field-data.test.ts`):** the field app's sample data is produced only by the office's own shaping functions from the admin snapshot (`getAdminData`, `shape.ts`, `statesOf`, `stageOf`, `visitMoney`, `last-visit.ts`); the test fails if a field story is given an object those functions cannot produce (a key the real shape lacks), and if any customer name or street in a field story is not in the snapshot. No test or story connects to a real database.

**What this means for the screens above.** Until the "needs schema" rows are decided, the phone prototype may DRAW the checklist, Active, requests and quotes only where the office prototype already draws them and from the office prototype's own data, each marked in its story as "not in the database yet"; it may not add any of its own (the current field fixtures do: a checklist per service, "Nick Larson replied", a last-visit note typed by hand).


---

## 14. Real-build fixes found while building the prototype

- The live admin layout does not pass `tech` to the shell, so a tech who opens the office web admin sees Reports and Settings in the rail and is bounced to /admin. Fix in the real build (docs/ROLES.md); live behaviour is not changed by the prototype.

### The Home map, Dec 3 2026 (the owner: "I hate the way you're displaying the routes. Do better. Look at Jobber on the map.")

Jobber's Home map has no route lines: a clean marker per appointment (an icon, the time beside it), the user's own location dot, and it follows the card you swipe. Ours: one small numbered pin per visit of the signed-in person today (its place in his day, 1, 2, 3), in his colour, with the start time as a label beside it ("1  11:30 am"); a done visit is a quiet check; the next visit's pin is larger and ringed; the person's own dot (a sample point in the prototype, the phone's location in the real app). The map fits all of today's markers on load; swiping the cards centres the matching marker, pressing a marker brings its card to the middle. No lines, no shaded areas. It is `DayMap`'s opt-in `markers` prop (`day-map-markers.ts`); the office's Schedule map is unchanged. **The points are SAMPLE points** typed in `field-fixture.ts` (`SAMPLE_POINTS`, `HERE`) so no two pins stack; the real build reads `property.lat` and `property.lng` (the `geocode` task, `docs/plans/2026-11-18-scheduling-engine-design.md`).

### Activity (the bell), Dec 3 2026

Built only from the office's event kinds (`src/lib/events/kinds.ts`) and words (`eventWords`, `timelineOf`): "Ryan: Fall blowout marked done, paid by Venmo", "Aaron: added a photo", "Ryan: $95 paid by Venmo, Fall blowout", "Ryan: Dog in the yard, ring the bell first." (a note). Newest first, Today then Earlier by Mountain day, each row with the customer and street and the time; a row opens its stop (or its customer). Ryan reads everyone's; a tech only the events on his own visits, through the office's tech rule (`techEvent`: no `payment.*`, `invoice.*`, `card.*` or consent events, no amounts, references or emails). The sample events are in `activity-model.ts`, each about a visit of the one sample world.
