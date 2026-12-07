# How we build it: the plan (Dec 7 2026)

Written by Claude for Hannah. It rests on the audit of the same day, `2026-12-07-where-we-are-audit.md`. Nothing here is built yet. It needs your yes on the six decisions at the bottom before work starts.

## What you asked for

- Comprehensive, on lasting infrastructure, best practices, with tests.
- Everything may be live. Jobber stays where it is until you say the new system is tested and running smoothly.
- The public doors (Book Online, the Season Pass button) are connected last.
- A clean design system, and everything unused deleted.
- A real phone app later, because you need Tap to Pay.

## Where we are, in five lines

- **Live and working:** the website, the customer account, the office admin (the older design, records in side panels), the texting inbox, and most of the backend (invoices, payments, card on file, Season Pass, photos, messages).
- **Only a prototype:** the new booking form, the new office pages (Customer, Job, Requests, Quotes, Invoices), and the whole team phone app.
- **Not built at all:** saving a booking, saving the exact time a customer picks, quotes, requests, sign-in for a phone app, notifications to a phone, Tap to Pay.
- **Weak foundations:** no practice copy of the system, no automatic test run on a change, no error reporting, no full walk-through tests, no backup drill.
- **Clutter:** 447 MB of review screenshots in the code, 233 branches, dozens of leftover work folders, duplicate components, old code the new rules replaced.

## The rules this plan follows

1. **Jobber keeps running the business.** Nothing here removes it or moves a customer off it.
2. **Nothing new contacts or charges a real customer on its own** until you switch that piece on.
3. **Every change is tested before it is live**: by automatic tests on every change, and by a person on the practice copy.
4. **One of each thing.** One sheet, one dialog, one thread, one way to pick a day and time, one list of words.
5. **Decide once, write it down.** Each stage ends with its tests passing and its notes updated.

## The stages

Each stage lists what gets built, how we know it is done, and what you would see. Sizes: S under a day, M a few days, L a week or more.

### Stage 0. Foundations and cleanup (M to L). Nothing visible changes.

**0.1 A practice copy.** A second copy of the system with its own database and fake payments (Stripe's test mode), at its own address. Every new thing is tried there first. Today a pushed change runs its database changes on the real database; after this, only the main branch can touch the real one.

**0.2 A "contact nobody" switch.** One setting that blocks every text, email and charge except to a short list of your own phone numbers and emails. On in the practice copy always. Today only texts have a switch, and it reroutes them to email.

**0.3 Automatic checks on every change.** Types, the design rules, the unit tests and the screen tests run by themselves on every pull request, and a change that fails cannot be merged.

**0.4 Full walk-through tests.** Robots that use the real screens end to end on the practice copy:
1. book a visit as a new customer and see it in the office
2. pay an invoice from its link
3. sell a Season Pass from the office
4. mark a visit complete and take payment
5. a customer replies to a text and it shows in Messages
6. a customer signs in, changes a visit, cancels a visit
7. a tech cannot open another tech's customer

**0.5 Error reporting and a backup drill.** A service that tells us when something breaks in production, an alert if the morning job fails, and one rehearsed restore of the database from backup, written up as a one-page guide.

**0.6 Fix the tests that fail or flicker.** One old failure and about six that fail only when the computer is busy. Each gets fixed or removed, so a red result always means something.

**0.7 Cleanup, with your yes for each deletion.**
- Move the 447 MB of review screenshots out of the code into a zip you keep.
- Delete the roughly 230 branches whose work is already in the prototype branch, and the leftover work folders.
- Delete dead code the new rules replaced: the old phone-size office bar, the "Any time" strip, the stand-alone schedule sample, old walkthrough variants.
- Move superseded plans into an archive folder. Shorten the instructions file to a short index.
- Remove unused images after checking the blog does not use them. Move the photo originals out of the code.

**0.8 Design system to one of each.** One token file with a written scale; one sheet, one dialog, one message thread, one record page; every shared block has its normal, empty and phone examples; the design rules' exceptions list goes to zero; the fit-and-touch counts (small buttons, cut-off text, unnamed controls) become rules that fail a change.

**Done when:** the practice copy exists and is the only place unmerged work can touch a database; every change is checked automatically; the seven walk-throughs pass; a restore has been rehearsed; the repository is small and tidy.

### Stage 1. Bring the reviewed work onto the live code (M). Little visible change.

The prototype branch holds three weeks of work that has never been merged: real backend work (what a tech may see, prices read from Settings, the exact-time rules in part) mixed with the prototypes.

**How:** one merge, done carefully, after Stage 0. First on the practice copy: all tests and the seven walk-throughs must pass, and every website page is compared with today's to prove the prices and words did not change. Then onto the live code as a single change that leaves the old screenshots and clutter behind.

**Why one merge and not screen by screen:** picking 696 changes apart by hand is slow and risks losing pieces. It is off season and nobody is using the new system, so this is the cheapest moment to do it once, with the practice copy as the safety net. The audit recommended piece by piece; that advice was written before you said production may change freely.

**Done when:** the live code and the reviewed prototypes are one codebase, with the tests green.

### Stage 2. The backend the prototypes assume (L). Nothing visible yet.

In this order, each with its tests:
1. **The exact time a customer picks is saved and never moved** by the scheduler. Changing a visit takes a day and a time. A slot is held for a few minutes while someone finishes booking.
2. **Booking is real.** `bookings.create` saves a booking with its day, exact time, service, address, contact and card.
3. **Requests and quotes exist.** New tables and rules: a request can become a quote, a quote can be approved by the customer and become a job.
4. **A list of invoices** for the office (the invoices themselves already exist).
5. **The public endpoint for agents,** offering what the form offers (your Dec 4 decision), with the limits that stop one caller flooding the schedule.

**Done when:** each rule has tests, and walk-throughs 1 to 3 pass against the real backend on the practice copy.

### Stage 3. The new booking form and customer account (M). Live, but no door leads to it.

- The new booking form on its own address, wired to the real backend. Nothing on the website links to it.
- The customer account shows exact times at once, and Reschedule picks a day and a time.
- The customer's quote page.

**Done when:** you can book, change, cancel, pay and approve a quote on the practice copy, on a phone and a laptop, and the walk-throughs pass.

### Stage 4. The new office (L). Live behind sign-in.

- Customer and Job as full pages; Requests, Quotes and Invoices; the Month view; Messages in the same design.
- The old side-panel screens are removed as each new page replaces them, so there is never two of one thing.

**Done when:** every office prototype screen is real, on real data, and the old versions are deleted.

### Stage 5. The team phone app, as a real app (L).

**Recommendation: build the phone app once, as a real app,** not a web version first and an app later.

- Tap to Pay only works inside a real app, so a real app is certain. Building a web phone app first would mean building every phone screen twice.
- There is no hurry for a stopgap: Jobber's app keeps running the days until you switch.
- The prototype you reviewed is the specification: same screens, same words, same rules. The app talks to the same backend as the office.
- It is built with the tool that covers iPhone and Android from one codebase and supports Stripe's Tap to Pay.

**What it needs first:** sign-in that works for an app, notifications to a phone, photo upload from the app, and behaviour with no signal (keep working, catch up later). Then Tap to Pay: Stripe's card reader on the phone, recorded as a payment the same single way as every other payment.

**Lead time:** Apple's developer account for a business takes days to approve, and Tap to Pay needs Apple's permission on top. Starting the Apple enrollment now costs nothing in build time.

**Done when:** Ryan and Aaron can run a whole practice day on their own phones, including taking a card by tap, and the walk-throughs for the app pass.

### Stage 6. Connect the doors, one at a time. Your call for each.

Only after everything above is built and you are satisfied:
1. Book Online switches from Jobber's form to the new one. Jobber's form stays in the code as the way back.
2. The Season Pass page's button goes to the new checkout.
3. Then the pieces of the business move off Jobber one at a time (reminders, invoices, payments, the customer account), each with a way to move it back the same day. The audit has the draft checklist.

## How testing works, at every layer

| Layer | How it is tested |
|---|---|
| A rule (prices, times, who may see what) | small fast tests, hundreds of them |
| A backend action | tests against a real throwaway database |
| A screen | its examples run in a real browser, with accessibility checks |
| The whole thing | the seven walk-throughs on the practice copy |
| Money | Stripe's test mode, never a real card |
| Safety | a test that fails if anything in practice tries to text, email or charge a real person |

## What I need from you

1. **A practice copy.** It needs a second database and settings on your hosting account. It may add a small monthly cost. Yes?
2. **One careful merge** of the reviewed work (Stage 1), not screen by screen. Yes?
3. **The phone app built once, as a real app** (Stage 5), and **Apple enrollment started now.** Yes?
4. **An error-reporting service.** Most have a free tier that is enough at your size. Yes?
5. **The deletions in 0.7.** Yes to all, or go through them one by one?
6. **One thing only you or Ryan can check:** open the live admin and look at Customers. If it holds only test people, nothing in the new system can contact anyone. If real customers are in there, tell me, because the 5 am job could text them the day before a visit.

## What this plan does not decide

- The order inside Stage 4 (which office page first).
- Whether the phone app is on Android as well as iPhone at first.
- When any piece moves off Jobber. That is always yours.
