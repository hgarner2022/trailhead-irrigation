# The phone app, two doors: research (field redesign)

> **Read with the decisions made after it (Dec 2 2026 review).** The pattern tables and sources below stand. Three of the recommendations do not: (1) section 2.1's four-step Book sheet and (2) section 2.2's "flat price, no discount or message on the phone" were replaced by **parity with the office** (the office's New job and quote flow at phone size, every field reachable); (3) section 2.3's "amount not editable on the phone" was replaced by the office's Collect (typed amount, partial payment). Section 4's sizes (56/64, body 18) and the navy primary were replaced by **one design system** (the admin's roles, orange primary, 48 pt hit areas). "Arrived", the Problem sheet and the Tap to Pay "Coming soon" row are gone. The competitor screens here come from help pages; the screenshots are in `docs/plans/2026-12-01-field-teardown.md`. Current truth: `2026-12-01-field-parity-matrix.md`, `2026-12-01-field-flows.md`, `docs/ROLES.md`.

Date: Dec 1 2026. Status: research and design basis. Nothing is wired. Hannah's verdict on the first field screens: "this is soooo bad ... go research then do this right. This isn't even in our design system." Her second instruction: the research must be heavy on how competitors do **booking a job, sending a quote and collecting payment**, because a tech must be able to do all three from a phone now.

"Inference" marks my judgment where no source says it. I could not open the competitors' apps, so the "screens in words" below are built from their help pages and listed as such; tap counts are from the source where it gives the steps and are my count of the steps described otherwise (marked inference). Where a help page returned nothing (Workiz, Housecall Pro estimates) I say so and do not fill the gap.

Read first: `docs/plans/2026-11-30-field-app-tap-to-pay-plan.md` (the native Expo app with Tap to Pay is the target; Storybook is the design), `docs/audit/2026-11-30/field-app.md` (the first audit, whose competitor table and 14-row gap list still stand), `docs/DESIGN.md`.

## 0. One app, two doors

| | **My day** (field door) | **Everything** (office door) |
|---|---|---|
| Question it answers | Where next, how do I get in, did I do it, am I paid | Find any customer, job, quote, invoice; plan the week |
| First screen | The next stop and its one action | Home, then Schedule, Customers, Jobs, Quotes, Invoices, Reports |
| Who | Ryan on his truck; every tech | Ryan and every tech, the same screens; a tech's Schedule shows only their own visits and Ryan's has a people picker |
| Switch | One tap in the header, both ways. Opens on My day when the person has visits today, else Everything | same |

Both doors read the same records and use the same blocks; they differ only in what comes first. Competitors split the same way: Jobber's app opens on the Schedule with a Time Sheet tab and a "+" quick-create; ServiceTitan's Field Mobile App opens on a Home with "your schedule for the day, including your next job", and "View all" opens Today, Upcoming, Previous and Paused tabs ([ServiceTitan](https://help.servicetitan.com/docs/servicetitan-mobile-cheat-sheet)). Non-managed ServiceTitan techs cannot create and sell estimates on mobile, only managed ones ([ServiceTitan estimates](https://help.servicetitan.com/mobile/docs/create-estimates-in-the-servicetitan-field-mobile-app)); we decide that differently: a tech does everything the office does (Hannah, Dec 1).

## 1. Jobs to be done (the person in the yard)

| # | When I am ... | I want to ... | so that ... |
|---|---|---|---|
| 1 | Between stops, in the truck | See my next stop and how to get in (street, gate code, must be home) | I drive there and open the gate without a call |
| 2 | About to arrive | Tell the customer I am coming, once | They are ready; nobody calls me |
| 3 | At the property | Do the work and leave proof (checklist, photos, a note) | The office and the customer can see it was done |
| 4 | Finished | Get paid in the fewest taps, in the way the customer picks | The money is recorded the same minute |
| 5 | Something went wrong | Say not home, can't finish, or needs a quote or a repair, in one tap | The office knows and the customer is told |
| 6 | Talking to a customer or a neighbor | **Book a job** for them | The work is on the calendar before I leave |
| 7 | Looking at a bigger job | **Send a quote** from the spot | They can say yes while I am still there |
| 8 | Waiting for the next one | See the rest of my day and my week | I plan my truck |
| 9 | Ryan, office-minded at night | Flip to Everything, and open Tech Two's day through the people picker | No second app, no laptop |

## 2. The three jobs, pattern by pattern

Reading key: **taps** are counted from a known customer to the finished act. **Sun/one hand** is the field test: big targets, no typing, no tiny menus, readable at arm's length.

### 2.1 Book a job

**What the sources say.** Jobber's mobile app starts a job from (a) a client's profile: "+Create", then New job; (b) a blank spot on the schedule: tap the time, then New job in the bottom menu; (c) the global "+" at the bottom right, then Job; (d) from a job's Scheduled visits, New Visit; and "Schedule later" makes an unscheduled job ([Create a one-off job](https://help.getjobber.com/es/articles/create-a-one-off-job/), [Jobs in the Jobber app](https://help.getjobber.com/en/articles/jobs-in-the-jobber-app/), [New visits](https://help.getjobber.com/es/articles/visits/)). Housecall Pro's job form finds a customer by typing a name, email, phone or address into one search box and shows the service address and notification preferences on the job page; the time is set in a picker and the notification box "will default to the customer profile notification settings" ([How to create a job](https://help.housecallpro.com/en/articles/3181752-how-to-create-a-job)). Housecall Pro also has Online Booking: the customer picks a service and a time from Google, the website or a direct link, and a customer with the same contact details is joined to the existing profile ([Online booking](https://help.housecallpro.com/en/articles/7034474-new-online-booking), [customers book online](https://help.housecallpro.com/articles/1573356-how-can-my-customers-book-a-job-online)). ServiceTitan: I found no page for booking a new job from a customer in the field app.

| Pattern | Who does it | Taps (known customer) | Best when | Risk |
|---|---|---|---|---|
| **A. From the customer card**: Create, New job | Jobber | about 6: card, Create, New job, service, day, save (inference) | The customer is already in hand: standing in their yard | Needs the customer found first; Jobber's form is a long page |
| **B. From a blank spot on the schedule** | Jobber | about 5: tap the slot, New job, customer, service, save (inference) | The office plans from the calendar | Wrong for a tech with no calendar open; thumbs miss a 30-minute slot on a small screen |
| **C. Global "+" quick create** | Jobber | about 6 (inference) | Anywhere in the app | Customer-less start means the first step is a search |
| **D. From a job's "New visit" / repeat** | Jobber | about 3 (inference) | The same customer needs another visit of the same work | Only for work that already has a job |
| **E. Wizard** (customer, service, day, confirm as separate full screens) | Housecall Pro's job form is one long form; wizards are the booking-site pattern | 6 to 8 screens (inference) | A customer doing it alone | Each screen is a thumb trip and a lost state when the signal drops |
| **F. Customer-first search with type-ahead** (name, phone, address in one box) | Housecall Pro | 2 to get the customer (type, pick) | Many customers, bad memory for names | Typing in gloves; needs 3 characters; address type-ahead needs a Places key |
| **G. Service-first** (pick the service, then the customer) | Not found in the sources read | 1 more tap before the customer | Walk-in work from a price list | Customer is the harder step; putting it second hides mistakes until the end (inference) |
| **H. Send the customer a booking link** | Housecall Pro Online Booking | 2 (text the link) | The customer is present and has a phone; they pick the day themselves | Needs signal at the customer's end; the tech cannot see their pick until they finish |
| **I. Schedule later** (job with no day) | Jobber | skips the day: saves 2 taps | The day is not known; the office places it | The customer is told nothing until a day exists |

Screens in words (from the help text, inference): Jobber's New job is one long page, customer at the top, then title, line items, schedule, team, and a Save at the bottom. Housecall Pro's is the same shape with a calendar picker. Both are office forms squeezed onto a phone, which is the thing Hannah objects to in our own admin.

**What the customer is told.** Housecall Pro defaults the notification to the customer's profile settings. Ours already has the words: the date-set text and email with the signed one-visit link, "We'll text your window the day before." (`docs/DESIGN.md`, Messages in Trailhead's voice). The booking is texted the day, never a time, until the day before.

**Recommendation: one "Book a job" bottom sheet, customer-first, four short steps on one scroll, with H as a quiet second door.**
1. **Customer**: one search box (name, phone or street). A hit is one tap; "New customer" asks name, mobile and the address (the Places type-ahead, then ZIP decides the area). Existing property is chosen by one tap when the customer has two.
2. **Service**: the catalogue as a short list with its price in the row ("Spring turn-on $145"); a repair says what it is. Price shown at the point of choosing, no typing.
3. **Day and time**: the one `DayCalendar` with the soonest open day already chosen and "No day yet" as a plain choice (the office places it). Times are `TimeChips`.
4. **Book it**: one sticky button, "Book and text Andrea", with "Book without texting" kept for the office door.

Taps for a known customer: search (1) + pick (1) + service (1) + Book and text (1) = **4**, plus 2 more if the soonest day is wrong. Entry points: the "+" in the header on every Everything screen, "Book a job" on a customer card, and **Another visit** on a done visit (pattern D). Why customer-first: the customer is the hard thing to find, the service is a list of eight, and the wrong customer is the expensive mistake. Why one sheet and not a wizard: a dropped signal loses nothing and the whole booking can be read at once before it is sent. "Text a booking link" (pattern H) sits on the customer step for the customer who wants to choose their own day; it reuses the booking page that exists.

### 2.2 Send a quote

**What the sources say.** Jobber: start from "+" then Quote (choose a template or build from scratch), from the client's profile, or by converting a request; add a discount, tax rate, **required deposit** and a client message by tapping those fields; preview as the client will see it; then **Send by text or by email** (a text sends a link; attachments need email). In the client hub the client selects optional line items, approves, requests changes and pays the deposit when Jobber Payments is on ([Jobber quotes](https://help.getjobber.com/hc/en-us/articles/115009727668)). Jobber follows up itself: up to two automatic reminders for quotes "awaiting response", and an automatic archive after a set number of days ([Jobber automations](https://help.getjobber.com/en/articles/automations/), [how to follow up on a quote](https://getjobber.com/academy/how-to-follow-up-on-quote/)). ServiceTitan: from the job, a proposal template of prebuilt good, better and best options or a custom build, then **Present**, which opens Presentation Mode with each option so the customer selects one on the tech's device; an AI estimate builder exists for HVAC replacement only ([ServiceTitan estimates](https://help.servicetitan.com/mobile/docs/create-estimates-in-the-servicetitan-field-mobile-app)). Housecall Pro: estimates "by text or email for instant customer approval", from scratch or templates, with good, better and best shown on any device (marketing pages only, no help steps found) ([estimating](https://housecallpro.com:443/features/estimating-software)). Workiz: good, better, best proposals and sending from the field; I found nothing on its deposits or signatures ([Workiz vs Housecall Pro](https://www.housecallpro.com/compare/housecall-pro-vs-workiz/)).

| Pattern | Who does it | Taps | Best when | Risk |
|---|---|---|---|---|
| **A. Line-item builder** (add lines, discount, tax, deposit, message) | Jobber | 8+: start, customer, add line x2, deposit, message, preview, send (inference) | Custom work with several parts | Typing prices with a thumb is slow and wrong in the sun; Jobber's own docs hide text lines from the phone |
| **B. Template / price book** (pick a saved quote) | Jobber, Housecall Pro | 4: start, customer, template, send (inference) | The same jobs again and again | Templates must exist and be kept; "which one" is a list to read |
| **C. Good / better / best options** | ServiceTitan, Housecall Pro, Workiz | 4 to 5 once templates exist (inference) | A replacement with real tiers (HVAC) | Invents a menu for a lawn-sprinkler business that sells a visit; more to read on a small screen |
| **D. Flat service price** (one line from the catalogue, price fixed) | What Trailhead already sells: turn-on, blowout, repair visit | 3: customer, service, send (inference) | Most of our work; the price is on the website | Cannot say "$145 plus parts"; needs a way to add a line for the odd job |
| **E. Voice or photo first** (talk or shoot, the app drafts) | ServiceTitan estimate builder (HVAC only); Jobber's AI draft quotes | 3 plus a review (inference) | Dictating in a truck | Drafts are guesses; the person must read every line; not proven for our work |
| **F. Deposit up front** | Jobber (required deposit, paid in the hub) | +1 toggle | Installs and larger work | Needs card payments live; asking for money before a yes can lose the yes |
| **G. Send by text link** | Jobber, Housecall Pro | 1 (needs a mobile number) | The customer is on their phone, now | No attachments; the customer must tap a link |
| **H. Send by email** | Jobber, Housecall Pro | 1 | The customer reads email; attachments | Slow to be seen; bad for "while I am still here" |
| **I. In-person approval** (Present, the customer taps on the tech's phone or signs) | ServiceTitan Presentation Mode; signatures at Housecall Pro | +1 | The customer is at the door | The tech's phone leaves the tech's hand; a signature is a legal feature we have not defined |
| **J. Automatic follow-up** | Jobber (two reminders, then archive) | 0 | Quotes that go quiet | Reminders sent in the tech's name must be approved wording (we have a reminder dialog in the prototypes) |
| **K. State visible on the quote** | Jobber: Draft, Awaiting response, Approved, Converted, Archived | 0 | Always | More states than the person can hold; ours must read like the job states |

Screens in words (inference): Jobber's quote is a vertical stack: client at the top, line items with a "+ Add line item" row, then Deposit, Discount, Tax, Message each a tappable row opening a sheet; a Preview and a Send button at the bottom. ServiceTitan's Present mode is full-screen cards, one per option, with a Select button.

**Our state words** already exist in `design/quotes/quote-model.ts`: Draft, Sent, Declined, Replaced, Approved, and the job that comes from it. The phone shows exactly those, one pill, one line ("Sent today. Not answered yet.", whose wording is existing quote-list copy, not new).

**Recommendation: D first, A as the escape, G as the default send, F only as a toggle, and no good/better/best.**
1. **Pick a service** (the catalogue price is the line, price shown; this is the whole quote 8 times in 10): customer, service, **Send**.
2. **Add a line** (name and amount, two fields, one sheet) for the odd part; lines are a short list with a total pinned at the bottom of the sheet. No discount, tax or message fields on the phone; they sit behind "More" and are office-door tools.
3. **Deposit** is one switch with the amount from the existing `quote-deposit` rule, hidden until the payments are wired.
4. **Send** is one sticky button "Send by text to (970) ..." (default when a mobile exists), "Send by email" under it when only an email exists. After sending the sheet becomes the quote page showing its pill and "Open quote".
5. **In-person approval:** the customer opens the same link on their own phone (the text already did that); a QR code on the sent screen is the cheapest in-person path (decision 1). We do not build Present mode or signatures now.
Why not good/better/best: Trailhead sells a visit at a published price ([pricing](https://www.trailheadirrigation.com/pricing)); tiers would be invented menus. Why text first: a quote sent while the tech is still in the yard is the one that converts (Jobber's own guidance is a follow-up after 1 to 2 days, which is the cost of not being answered on the spot, [Jobber academy](https://getjobber.com/academy/how-to-follow-up-on-quote/)).

### 2.3 Collect payment

**What the sources say.** Jobber: open the invoice, Collect Payment, then choose a method: enter the card details, use the Jobber card reader (tap, swipe, insert), or record an offline method such as cash or check; **Tap to Pay on iPhone** lives under Collect Invoice; after payment a confirmation screen has View Receipt ([Collect payment](https://help.getjobber.com/hc/en-us/articles/115009730148), [Jobber Tap to Pay](https://stripe.com/customers/jobber-ttpoi)). Housecall Pro: save a card on file by text or email request; "after a card is saved, you can charge it when taking a payment through the web browser or mobile app"; texted invoices carry a pay link; card-not-present costs 3.49% there ([card on file](https://help.housecallpro.com/en/articles/6570769-card-on-file), [pay by text](https://help.housecallpro.com/en/articles/2886632-send-customers-pay-by-text-option)). ServiceTitan: Add Payment on the job, pick a type (cash, card, check, mobile), Pay, then email the invoice ([ServiceTitan](https://help.servicetitan.com/docs/servicetitan-mobile-cheat-sheet), [SMS pay links](https://help.servicetitan.com/docs/use-sms-invoice-payment-links.md)). Square: Keypad, enter the amount, Charge, the customer taps; offline mode takes card swipes and dips for up to 24 hours (72 at most) but **not Tap to Pay** ([Square offline](https://squareup.com/help/us/en/article/7777-process-card-payments-with-offline-mode)). Stripe's own rules (already in the Tap to Pay plan) say the same: no offline taps, Apple's tap screen cannot be restyled, amount and a clear success or decline are required.

| Pattern | Who does it | Taps | Best when | Risk |
|---|---|---|---|---|
| **A. Card on file, one tap** | Housecall Pro, Jobber, ours (`payments.chargeCard`) | **2**: Mark done, Charge $95 | Season Pass and returning customers | Customer must have saved a card; a decline needs a second way |
| **B. Tap to Pay on iPhone** | Jobber, Square, Stripe Terminal | about 4: Mark done, Tap to Pay, customer taps, done (inference) | One-off customers at the door; no reader to carry | iPhone XS+ only; signal required, no offline tap; Apple entitlement and organization account first |
| **C. Physical reader** (Square, Stripe Terminal, Jobber reader) | Jobber, Square | about 5 (inference) | Android crews, offline dips and swipes | Hardware to carry, charge and lose |
| **D. Keyed card** | Jobber, ServiceTitan | 8+ with card, expiry, CVC (inference) | Phone orders | Typing sixteen digits with a thumb; card data in a field we do not want to hold |
| **E. Pay link by text, or a QR** | Housecall Pro, ServiceTitan, ours (invoice pay link) | 2 for the tech; the customer's taps are theirs | Customer wants to pay now on their own phone; any card, any signal on their side | Customer must act; "Invoice sent" is not "Paid" |
| **F. Log check, cash, Venmo** | Jobber (offline methods), ours (`payments.record`) | 3: pick, amount shown, Record | The customer hands over money | Recording the wrong amount; check number and Venmo handle are optional |
| **G. Partial, split, tip** | Jobber (partial amount editable; tips on card methods); Square (tips) | +1 to +2 | Split bills, tips | We do not take tips (plan); partial is a rare case, so it stays an office-door tool |
| **H. Receipt** | All: Jobber's View Receipt; Stripe `receipt_email` | 0 | Always | A receipt that names a wrong customer; ours is queued by the app already |
| **I. Invoice now vs later** | Jobber: after Complete Visit, close and invoice now, later, or leave open | +1 | Business customers on terms | "Later" invoices are forgotten; ours puts them on Home as "Done, unpaid" |
| **J. Offline** | ServiceTitan: cash, check, ACH keyed "Deferred Payments" offline; Square: swipes up to 72 hours; Stripe: none for taps | 0 | Dead zones | Money records written offline are the riskiest rows; our outbox is idempotent |

Screens in words (inference): Jobber's Collect Payment is a list of method rows over the amount; Square's is a big number pad. The best of the three: the amount large and prefilled, the methods as large rows, one confirm that names the exact effect. That is already our Paid? design and the visit panel's "How is this paid?", restyled.

**Recommendation: our existing `collectPlan` order, in the field look.** The amount from the lines, large and not editable on the phone (a change is an office-door price change with its record); the card on file preselected, the confirm reading "Charge $95"; check, Venmo and cash as one row of three big choices that record with no typing (check number and Venmo handle optional); "Send an invoice" and "Pay later" as whole rows; **Tap to Pay on iPhone** as a visible but unavailable row reading as the future option ("Coming soon" is new copy and is flagged); a decline offers the other ways and never the same card again. After payment: "Paid, card" with who got the receipt, and **Open visit** for the next stop, never automatic. A tap is never queued offline; the others are.

## 3. Everything else, briefly

| Topic | What the best apps do | What we take |
|---|---|---|
| Day list | Today/Upcoming/Previous (ServiceTitan); a schedule with day, week and map (Jobber) | One list; next stop on top; the rest compact with the money word on done rows |
| Next-job card | ServiceTitan Home shows the next job with key details | The one big card, the one primary action |
| On my way | Housecall Pro: On My Way, Start, Finish, each timestamped, the customer told on the first tap; the on-my-way tap opens navigation ([time tracking](https://help.housecallpro.com/en/articles/2795146-time-tracking-overview)). Jobber: an icon that opens an editable text | One confirm, once per visit per day; Directions stays a separate quiet link so the text and the map are never confused |
| Check in / out | ClockShark: a clock-in timer is the home screen, with geofence prompts ([ClockShark](https://clockshark.com/)); FieldPulse and Service Fusion: time on the job | Not built; we have no time clock. The Arrived step is the visit's Active state |
| Checklist | Housecall Pro puts the checklist "below the action buttons" ([checklists](https://help.housecallpro.com/en/articles/3971521-how-do-field-techs-use-checklists-on-mobile)); ServiceTitan forms must be submitted before payment | A big checkbox row per item; the existing `Checklist` data |
| Photos | Capture bulk, annotate, upload together (ServiceTitan) | A strip of thumbnails and one big Add photo (the camera) |
| Offline | ServiceTitan most core work offline with a "Sync Pending" label; Square 24 to 72 hours for swipes | One banner "No signal" with what is waiting; payments by tap greyed out |
| Targets and text | Apple: controls at least 44 by 44 points with ample contrast ([Apple tips](https://developer.apple.com/design/tips)); Material: 48 dp; field-worker guidance pushes 56 to 72 with gloves (AppFabric, DEV, from the first audit); I found no sunlight standard, so the rule is mine: body 18, the street 28 to 32, near-black on white, never colour alone | Targets 56, primary 64, text 18 and up |
| Thumb reach | Primary action in the bottom third; sheets and bars at the bottom ([Smashing](https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users), [NN/g bottom sheets](https://www.nngroup.com/articles/bottom-sheet/)); the thumb zone alone is contested | One sticky bar; everything else in bottom sheets |
| Glanceable status | Uber: the driver is steering and navigating at once, so the screen must be glanceable ([Uber eng](https://eng.uber.com/blog/corporate-change-bo/)) | One state word per stop; a stop's state is never colour alone |

## 4. Principles

1. **One question per screen** (where next, I'm here, paid?), and the one action the question needs is pinned at the bottom.
2. **Show, don't type.** Prices, amounts, services and times are chosen, not entered; the amount is never typed in the field.
3. **A calm callout, not a box of labels.** The gate code and access are one quiet block with one-tap Copy.
4. **Big, plain and dark.** 56 px targets, 64 px primary, 18 px body, a 28 px street, no muted text for anything read at the gate.
5. **Bottom sheets for everything that is a choice;** one bar for the one action; no tabs inside a task.
6. **Every send is confirmed once and idempotent;** a refusal speaks in its own words.
7. **Offline is normal and shown once:** the banner says what waits; a tap payment is never queued.
8. **The two doors share data and blocks;** a role limits what each door can do, never the look.
9. **The words already exist.** New copy is flagged for Hannah and kept to the fewest words.

## 5. Screen map

| Door | Screen | Question | Primary (the sticky bar) |
|---|---|---|---|
| My day | My day (day, count, next stop, the rest) | Where next? | On my way, then Mark done |
| My day | Visit (street, callout, contact row, checklist, photos, notes) | I'm here | Mark done |
| My day | On my way sent, Working | What state am I in? | Mark done |
| My day | Collect (sheet) then Paid | Paid? | Charge $95 / Record / Send invoice; then Open visit |
| My day | Problem sheet (not home, can't finish, needs a quote or repair) | Something is wrong | Send to the office |
| My day | My week | What is coming? | none |
| My day | Not yours / not found, Loading, Offline, Error, Empty | | |
| Both | **Book a job** (sheet) | Book it for them | Book and text |
| Both | **Send a quote** (sheet) | Quote them | Send by text |
| Both | **Collect** (sheet, from a visit or an invoice) | Take payment | Charge / Record |
| Everything | Home, Schedule, Customers, Jobs (**phone list**), Quotes, Invoices, Reports | Find and plan | per screen |

### What each role can do from each door

Hannah's rule (Dec 1 2026): **the only difference between a tech and Ryan is which schedule they see.** A tech sees their own schedule (own visits, own My day and My week); Ryan sees his own and, from his phone, any other person's, through a compact people picker (Me, each person, All) on the Schedule and My week.

| Action | Tech, My day | Tech, Everything | Ryan (owner/admin), My day | Ryan, Everything |
|---|---|---|---|---|
| See the schedule | Own visits only | Own visits only | Own, or any person's through the picker | Own, any person's, or All |
| Gate code, access, call, text, directions | Yes, own visits | Yes, own visits | Yes | Yes |
| On my way, Mark done, Not done, notes, photos, checklists | Yes | Yes | Yes | Yes |
| Collect payment (card on file, check, Venmo, cash, invoice) | Yes | Yes | Yes | Yes |
| Book a job, add a customer | Yes | Yes | Yes | Yes |
| Send a quote, see its state | Yes | Yes | Yes | Yes |
| Invoices, quotes, customers, jobs | Same screens and words as the office | Same | Same | Same |
| Move or place another person's visit | No (not on their schedule) | No | Via the picker | Yes |
| Refund, change a price, cancel a job | As the office role allows (`write`/`admin` today) | same | Yes | Yes |
| Reports, Settings, People | As the existing admin rules (not on a tech's phone today) | same | Yes | Yes |

The first four rows are Hannah's rule. The last two rows keep the current admin rules and are decision 2 below. Everything a tech does goes through the same handlers as the office, so a tech's quote or invoice reads exactly as Ryan's.

## 6. Decisions for Hannah (judgment calls; the app design doc lists six more)

1. **Approving a quote in person.** (a) the customer taps the text link on their own phone, with a QR on the sent screen (my pick, nothing new to build); (b) "Show on my phone" with a signature (more to build, a legal word to define).
2. **Reports, Settings and refunds on a tech's phone.** The existing admin rules hide them from a tech; Hannah's rule only changes the schedule. (a) Keep the existing rules, so a tech has Reports and Settings off (my pick); (b) open them.
3. **Booking: which days can a tech offer?** (a) only the open days the scheduler offers, soonest chosen (my pick); (b) any day, which can overbook.
4. **Tap to Pay in the prototype:** (a) a visible, unavailable row so Ryan sees where it will live (my pick, needs the words "Coming soon"); (b) hidden until it is real.
5. **Can a tech change a quote's price or add a discount?** (a) Catalogue price plus added lines only, a discount is a second step (my pick); (b) free price, with the change logged.
6. **How the app reaches the team.** (a) TestFlight now, then a Custom App through Apple Business Manager, private to Trailhead (my pick); (b) Unlisted by direct link (anyone with the link can download it); (c) stay on TestFlight (90-day builds).

## 7. Apple's guidance applied (developer.apple.com/business)

Hannah pointed at https://developer.apple.com/business/, Apple's page for apps built for employees. I fetched it and the pages below. Labels: **[fetched]** the page text was read this session; **[not readable]** the page is rendered by JavaScript and the fetch returned only its title, so nothing is claimed from it (the Human Interface Guidelines and Accessibility pages were in this state; the 44 pt rule is cited from Apple's design tips page above and from general knowledge, and is to be confirmed in the HIG before it is a hard rule).

| Apple page | What it says [fetched] | Decision in our Field design system |
|---|---|---|
| [Create custom apps for employees, WWDC20](https://developer.apple.com/videos/play/wwdc2020/10222/) | Interview the employees who do the work, not only managers; mix new and veteran people; ask about the whole day; confirm the real problem; ask why. Use standard views and controls, keep the app focused, beta test with TestFlight, keep employees driving the design. Quick actions from a notification suit mobile workers; offline and location help them. | **Our research is desk research.** Before the Expo build, 30 minutes each with Ryan and one tech, without Hannah in the room, on a typical day (not only the job). Standard controls: tabs, sheets, large titles and swipe actions come from Expo Router and Expo UI, custom controls only where nothing native exists (DayCalendar, TimeChips). A focused first build: My day, the visit, Collect; Book and Quote next. TestFlight from day one with Ryan. Quick actions from a notification (On my way) are the App Intents row of the design doc. |
| [The qualities of great design, WWDC18](https://developer.apple.com/videos/play/wwdc2018/801/) | Considered, simple, polished, earned trust; consistent spacing and alignment; prototype and test in context. | One set of roles and sizes (tokens.ts and the drift test); one primary per screen; the Design system page's states beside each other so inconsistencies show. Test the prototype in a truck and a yard, not at a desk. |
| [The process of inclusive design, WWDC21](https://developer.apple.com/videos/play/wwdc2021/10304/) | Inclusion is a process, not a final check; design for the extremes and the context (bright, dark, noisy); test with VoiceOver and the largest text; custom controls need extra accessibility work; fewer features great for everyone. Bright sun and one hand are my extrapolation, not Apple's words. | Sun and one hand are our context axes: 7:1 for what is read outdoors, 56 pt controls, one pinned primary. Every custom control (ChoiceRows, ChecklistRow, the chips) is a native radio or checkbox role in the web and an `accessibilityRole` in the app. Dynamic Type tested at the accessibility sizes; VoiceOver labels on every icon-only control. |
| [Accessibility](https://developer.apple.com/accessibility/) | [not readable] | Required by the design doc regardless: Differentiate Without Color (a dot and a word on every chip), Reduce Motion, Bold Text, VoiceOver order. |
| [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) | [not readable] | The second research doc's HIG rows stay tagged [recalled]; nothing here relies on them being exact. |
| [Apple Design Resources](https://developer.apple.com/design/resources/) | The iOS and iPadOS UI kit (Figma and Sketch), the app icon template, SF Symbols (over 7,000, nine weights, three scales, aligned with text), SF Pro, and templates for **Tap to Pay on iPhone**, **Live Activities**, **Siri and App Shortcuts** and **TipKit**. I did not open the UI kit files. | SF Symbols are the app's one icon family (weights match the text). Before the Expo build, a designer checks the Field blocks against the real iOS kit's measurements (tab bar, large title, sheet, list row) and the Tap to Pay template before that row is built; the Siri template for the three intents. |
| App Intents and Siri (the page names the Siri and App Shortcuts template) | The template exists. [Not readable beyond that.] | Mark done, On my way and What's next as intents, after the first build. |
| [Custom Apps via Apple Business](https://developer.apple.com/support/volume-purchase-and-custom-apps/) | A developer picks Private in App Store Connect and enters the organization's ID; the app then appears in that organization's Custom Apps section, distributed by MDM or redemption codes; the organization needs an Apple Business Manager account; testers can be invited before distribution. | **Recommended for a team-only app.** Private to one organization, no public listing, no link that anyone can open. |
| [Unlisted app distribution](https://developer.apple.com/support/unlisted-app-distribution/) | On the public App Store but reachable only by a direct link; **anyone with the link can get it**; it must be submitted to App Review first and Apple recommends a sign-in mechanism to stop unauthorized use. | Not recommended: Hannah wants the app only on her own team's phones, and a link can be forwarded. Our sign-in (an email on the admin list) would hold, but the app would still be publicly downloadable. |
| TestFlight | Named only in the nav of the business page; the WWDC20 session recommends it for employee betas. Internal testers must be App Store Connect users on our team (the Tap to Pay plan, section 2). | **Now through launch**, then Custom App for the steady state. Builds expire after 90 days, so a Custom App also removes the quarterly rebuild. |
| In-house (Apple Developer Enterprise Program, MDM) | Linked from the page as a separate program. The Tap to Pay plan and common knowledge say it is for large organizations; I did not verify the eligibility rules this session. | **Not used.** Heavier program, and not needed for a crew this size. |

**Recommendation.** Distribute through TestFlight while it is built and Ryan and one tech use it, then publish once as a **Custom App through Apple Business Manager** with Trailhead's organization ID, so only Trailhead's account can see and download it. It needs an Apple Business Manager account for the LLC (a D-U-N-S number, which the Tap to Pay plan already asks for) and an App Store review of the build. Hannah's team then installs it by redemption code or MDM. Decision 6 below.

**What "mirror Apple's user-led process" means here.** Apple's five steps against what this research did: (1) interview the people who do the work, **not done** (I read the competitors' help pages; Ryan and a tech have not been asked); (2) a range of perspectives, **not done**, ask Ryan, a new tech and Hannah; (3) the whole day, **partly**, the audit's day list covers the visit, not the night work in Everything; (4) confirm the real problem, **not done**, the three jobs (book, quote, collect) are Hannah's brief, not yet verified against what Ryan does most; (5) dig into the details, **not done**. These are the first tasks before the Expo build, with interview questions: "walk me through yesterday", "what did you do on your phone", "where did you lose signal", "what did you write on paper", "what did you do after dark".

## Sources

- Jobber quotes: https://help.getjobber.com/hc/en-us/articles/115009727668 ; automations: https://help.getjobber.com/en/articles/automations/ ; follow-ups: https://getjobber.com/academy/how-to-follow-up-on-quote/
- Jobber jobs: https://help.getjobber.com/es/articles/create-a-one-off-job/ ; https://help.getjobber.com/en/articles/jobs-in-the-jobber-app/ ; https://help.getjobber.com/es/articles/visits/
- Jobber payments: https://help.getjobber.com/hc/en-us/articles/115009730148 ; Tap to Pay: https://stripe.com/customers/jobber-ttpoi
- Housecall Pro: https://help.housecallpro.com/en/articles/3181752-how-to-create-a-job ; https://help.housecallpro.com/en/articles/7034474-new-online-booking ; https://help.housecallpro.com/articles/1573356-how-can-my-customers-book-a-job-online ; https://help.housecallpro.com/en/articles/2795146-time-tracking-overview ; https://help.housecallpro.com/en/articles/3971521-how-do-field-techs-use-checklists-on-mobile ; https://help.housecallpro.com/en/articles/6570769-card-on-file ; https://help.housecallpro.com/en/articles/2886632-send-customers-pay-by-text-option ; https://housecallpro.com:443/features/estimating-software ; https://www.housecallpro.com/compare/housecall-pro-vs-workiz/
- ServiceTitan: https://help.servicetitan.com/mobile/docs/create-estimates-in-the-servicetitan-field-mobile-app ; https://help.servicetitan.com/docs/servicetitan-mobile-cheat-sheet ; https://help.servicetitan.com/docs/use-sms-invoice-payment-links.md ; https://help.servicetitan.com/docs/servicetitan-field-mobile-app-offline-capabilities
- Square offline: https://squareup.com/help/us/en/article/7777-process-card-payments-with-offline-mode
- ClockShark: https://clockshark.com/ ; FieldPulse: https://www.fieldpulse.com/solutions/tech
- Apple tips: https://developer.apple.com/design/tips ; thumb zone: https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users ; bottom sheets: https://www.nngroup.com/articles/bottom-sheet/ ; Uber: https://eng.uber.com/blog/corporate-change-bo/
- Stripe Tap to Pay and the first field audit sources: see `docs/plans/2026-11-30-field-app-tap-to-pay-plan.md` and `docs/audit/2026-11-30/field-app.md`
