# Field app teardown: what the best mobile apps actually show (Dec 1 2026)

Why this exists: the earlier field-app research was help-page text and recalled claims. This one is built from screenshots I opened and looked at. Every "Saw" line below is something visible in a saved image under `docs/review/2026-12-01-field-teardown/` (69 files, 4.9 MB). Anything I could not see is marked **INFERENCE**.

## What I could and could not see

Sources that worked: the Apple App Store listings (screenshots pulled through Apple's public iTunes search feed, then downloaded), Jobber's and Housecall Pro's own mobile-app marketing pages (real UI renders), and two Jobber help articles (text only, no screenshots on those pages).

| App | Seen | Not seen (login-gated or not in any public image) |
|---|---|---|
| Jobber | 7 App Store panels + 5 website UI renders: Home, Schedule (Day/List/Map, team picker), visit page with Start Timer / Complete Visit, job checklist, On my way sheet, Collect Payment, the "+" menu, close-and-invoice choice, quote approval. Help text: On my way, offline | Real photo flow screens, notes screen, the Map view itself, offline banner, empty states |
| Housecall Pro | 6 App Store panels + 4 website renders: Schedule list with month strip and tab bar, estimate page with street photo, invoice, payment method choice, mobile tech dashboard, activity feed (on the way, checklist with before/after photos), offline dialog, proposal tool | Job page in progress state, On my way sheet itself (only the resulting message), Done flow |
| ServiceTitan | Old Mobile app (2019 shots: dashboard, All Jobs, Book Job, Job with side rail, completion checklist) and the current **ServiceTitan Field** (Today list with current-job card, job page with Contact / Directions / Close Out) | Payment, photos, invoice screens |
| Workiz | 4 panels: home with "Needs Attention", upcoming-work cards, week list with FAB, job screen with Start / ETA / Pay / Add Note / Attach, payment sheet, on-my-way text | Quote, done, empty/error |
| FieldPulse | 4 panels: dashboard ring, Team Schedule List/Calendar/Map, job and invoice tabs | Payment, photos |
| Service Fusion | 4 panels: tile home with clock in, My Work with On the way / Dispatched / Estimate states, completed job with info / map / photo / sign buttons | Payment, quote |
| Fieldwire, Procore | 3 + 3 panels: plan with pins, task with checklist and photo thread, camera. Construction, not service, so used for photos/notes/camera only | Everything else |
| Square POS, Square Appointments | 3 + 3 panels: take-payment sheet (tap, cash app, cash, check, invoice, card on file), balance, appointments day view, current sale | Tips screen, receipts, error states |
| Uber Driver, DoorDash Dasher | Accept card (3 min away, big Accept), onboarding checklist "Recommended next step", Dash map with busy zones, Schedule | The in-trip next-stop hero and the "arrived" screen (not in any store image). **INFERENCE** only for those |
| Google Maps | 3 panels: turn banner, ETA bar with Exit, real-time traffic, "Ask Maps" | Arrival state |
| Things 3, Fantastical | 2 + 2 panels: Inbox/Today list, Today with calendar block above to-dos, Fantastical week strip + day list | Motion and haptics (static images cannot show them: **INFERENCE** from reputation) |

Not reachable: Mobbin, Refero, Dribbble and ScreenFlows are paywalled or need login; I did not try to get around that. YouTube transcripts were not used. All claims below about "what the screen leads with" are from the images.

## Image index (all relative to `docs/review/2026-12-01-field-teardown/`)

Jobber: `jobber/jobber-1..7.jpg` (App Store), `jobber/web-monitorbusiness.jpg`, `web-scheduling.jpg`, `web-doneright.jpg`, `web-createquotesinvoices.jpg`, `web-communicate.jpg`.
Housecall Pro: `housecallpro/housecall-1..6.jpg`, `web-tech-dash.jpg`, `web-hero.jpg`, `web-offline.jpg`, `web-pricebook.jpg`.
ServiceTitan: `servicetitan/servicetitan-1..6.jpg` (old), `field-1..3.jpg` (current Field).
Workiz `workiz/workiz-1..4.jpg`. FieldPulse `fieldpulse/fieldpulse-1..4.jpg`. Service Fusion `servicefusion/service-1..4.jpg`.
Fieldwire `fieldwire/fieldwire-1..4.jpg`, Procore `procore/procore-1..3.jpg`.
Square `square/square-pos-1..3.jpg`, `square-appointments-1..3.jpg`. Uber `uber/uber-driver-1..3.jpg`, `doordash-dasher-1..3.jpg`. Maps `maps/google-maps-1..3.jpg`. iOS craft `ios-craft/things-3-1..2.jpg`, `fantastical-1..2.jpg`.

Source for every App Store image is that app's public App Store listing (marketing screenshots); website renders are from getjobber.com/features/field-service-management-app and housecallpro.com/features/mobile-app. Marketing screenshots show the best case, not an empty or failed state.

## Moment by moment

Table columns: app, what the screen leads with, primary action, what is hidden, steal, avoid.

### (a) Planning the day / My day list

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([home](../review/2026-12-01-field-teardown/jobber/web-monitorbusiness.jpg), [schedule](../review/2026-12-01-field-teardown/jobber/web-scheduling.jpg)) | Dark header: "5 visits worth $6.2K", a progress bar "2 visits completed", then horizontal visit cards with time, length, price | Tap a card | Requests and quotes pipeline sits below as a sectioned timeline | A one-line day summary with a progress bar above the list | The pipeline (requests, quotes) on a field person's Home; that is the owner's job |
| ServiceTitan Field ([field-2](../review/2026-12-01-field-teardown/servicetitan/field-2.jpg)) | "Good morning, Andrew", tabs Today / Upcoming 4 / Previous, **Current Job** card at top with status "Working" | Tap the current job | Upcoming and previous behind tabs; "Last refreshed 15m ago" shown quietly | Today first, current job set apart from the rest, honest "last refreshed" | Three-tab bottom bar is fine; badges (9 year equipment, Heat pump) are dense for a lawn route |
| Housecall Pro ([hcp-6](../review/2026-12-01-field-teardown/housecallpro/housecall-6.jpg), [tech dash](../review/2026-12-01-field-teardown/housecallpro/web-tech-dash.jpg)) | Month strip with dots on days that have work, then "Today" and day-grouped rows with time, length, name, address | Tap a row; "+" top right | Dashboard is a separate tab; clock-in tile with a running timer is prominent | Dots under days that have visits; one blue "Clocked in 02:30:25" tile | Five-tab bar plus a "Get started" checklist on the tech dashboard |
| Workiz ([w-1](../review/2026-12-01-field-teardown/workiz/workiz-1.jpg), [w-2](../review/2026-12-01-field-teardown/workiz/workiz-2.jpg)) | "Hey Ryan, here is your upcoming day", a "Needs Attention (10)" bar, then cards with address big, price, time pill, mileage | Tap a card; floating yellow "+" | Everything else in 5 tabs | Greeting line plus one alert bar; mileage on the card | Yellow header text on dark is hard in sun; a price chip on every card is office data |
| FieldPulse ([fp-1](../review/2026-12-01-field-teardown/fieldpulse/fieldpulse-1.jpg), [fp-2](../review/2026-12-01-field-teardown/fieldpulse/fieldpulse-2.jpg)) | Big progress ring "1/3 Jobs Completed Today", then Today's Jobs list; schedule has List / Calendar / Map | Tap a job; Create Customer/Job/Estimate/Invoice row | Four create shortcuts at equal weight | The ring ("1 of 3 done") as the day's one glance | Four equal create buttons above the work; wrong priority for a tech |
| Things 3 ([t-2](../review/2026-12-01-field-teardown/ios-craft/things-3-2.jpg)) | A "Today" list with the day's calendar events in a quiet grey block above the checkable to-dos | Tick a to-do; blue "+" | Whole tree of projects is one tap away (back arrow) | Time-fixed things in one calm block, then the list; plain checkboxes | n/a |
| Fantastical ([f-1](../review/2026-12-01-field-teardown/ios-craft/fantastical-1.jpg)) | Week strip with dots, then a grouped day list "TODAY 9/15/25" with times in one column, location in grey | Tap an event; "Join" button on the next meeting | Weather per day is small, right side | Times in a fixed column, a single blue button only where an action exists | n/a |

### (b) Next stop hero and the way in (address, gate/access, call/text, directions)

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| ServiceTitan Field ([field-3](../review/2026-12-01-field-teardown/servicetitan/field-3.jpg)) | Status pills "Scheduled" "Confirmed", job number, date and time window, then **Contact** and **Directions** as two outline buttons side by side | Contact / Directions; black "Close Out" pinned at the bottom | Job summary and Special Instructions below in a scroll; tabs Job / Location Info / Equipment / Forms | Contact and Directions as equals right under the time; the pinned bottom bar with Close Out, Add, more | Tabs that bury Location Info (gate and access should not be a tab) |
| Jobber ([doneright](../review/2026-12-01-field-teardown/jobber/web-doneright.jpg)) | Truck icon, "Today", "Visit for Joe Flores", service, address with a small directions arrow, time, then three green buttons: Start Timer, Complete Visit, "..." | Start Timer / Complete Visit | Instructions, Job Checklist and Attach Files below; tabs Visit / Details / Notes | The state buttons live right under the address and time; Instructions is the first block below | The directions arrow is tiny and unlabeled |
| Housecall Pro ([hcp-2](../review/2026-12-01-field-teardown/housecallpro/housecall-2.jpg)) | A row of action icons (Approve, Estimate, Copy to Job, More), then a **Google Street View photo of the house** in the Customer card, phone and chat icons and a map pin beside the address | Top icon row | Status, line items below | The street photo helps find the house on arrival; call, text, pin as three icons on one line | Top actions are about the sale, not the visit |
| Service Fusion ([sf-4](../review/2026-12-01-field-teardown/servicefusion/service-4.jpg)) | Red header with a big "Completed" circle, date, start, end, length, then four round buttons: info, map, photo, sign | The four round buttons | Fields list below, each with a chevron | The four round verbs (info / map / photo / sign) as the whole job vocabulary | Red header reads as an error |
| Workiz ([w-3](../review/2026-12-01-field-teardown/workiz/workiz-3.jpg)) | A map strip with pin, then a row of five round actions: Start, ETA, Pay, Add Note, Attach | The round row | Job status as a list row | One row of five verbs in the order of a visit, under a map | The map is more height than a field person needs |
| FieldPulse job page ([fp-4](../review/2026-12-01-field-teardown/fieldpulse/fieldpulse-4.jpg)) | Title "Leaky Toilet" with a green PAID stamp, then rows: customer with phone and chat icons, date and time, address with chevron, crew | Phone icon, address row | Status segmented control (New / In Progress / Pending / Completed / Canceled) at the bottom | Phone and text icons at the right of the customer row | A PAID stamp is good; five-way status control is not for a tech |
| Uber ([ub-1](../review/2026-12-01-field-teardown/uber/uber-driver-1.jpg)) | The only thing in the sheet is "3 min away" in huge type, rating and distance in small grey chips, one full-width blue Accept with a timer fill | Accept | Everything else | One number big, one button big | n/a (offer, not a stop) |
| Google Maps ([gm-1](../review/2026-12-01-field-teardown/maps/google-maps-1.jpg)) | Green turn banner "0.1 mi Newell Rd, Then (arrow)", bottom bar "6 min, 2 mi, 7:27 AM", red Exit | Exit | Controls are small round buttons at the right | Arrival time as a clock time next to the duration; one red end button | n/a |

### (c) On my way / customer notification

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([communicate](../review/2026-12-01-field-teardown/jobber/web-communicate.jpg)) | A bottom sheet "Send on my way text": callback number chips (My number / Office number), "Be there in (minutes)" chips 5 10 15 30 45 60 with 5 selected, the **full message previewed**, a wide green "Send Text" | Send Text | The visit page is dimmed behind it | Minutes as one-tap chips remembered from last time (help text says the choice is the next default); show the exact words and the callback number | Three decisions (contact, number, minutes) when one would do |
| Workiz ([w-4](../review/2026-12-01-field-teardown/workiz/workiz-4.jpg)) | A yellow bubble: "Hi Matt! This is Ryan from Junk-B-Gone. I just wanted to update you that I am about 15 minutes away" with a "View Job" button; below, quick-reply chips (Price inquiry, Scheduling inquiry) | Send | Customer reply in grey below | The message is in the tech's own first-name voice | Quick-reply chips are office-side categorising |
| Housecall Pro ([hero](../review/2026-12-01-field-teardown/housecallpro/web-hero.jpg)) | Activity feed card "Rob from Home Services Inc. is on the way. 1:16 pm", then "Rob completed a checklist" with before/after photos, then "Tom Riley paid invoice #32 $1,100" | n/a (this is what the office sees) | The tech's send button is not in any image I could see. **INFERENCE** | The office sees one line per event, in order | n/a |
| Service Fusion ([sf-3](../review/2026-12-01-field-teardown/servicefusion/service-3.jpg)) | In My Work, each job shows a status icon with its verb: ON THE WAY (arrow), DISPATCHED (person), ESTIMATE | Tap the status icon | The state doubles as the button | The state *is* the control; a label under the icon | Icons without a pressed state shown |
| Uber / DoorDash | Not seen in a store image. **INFERENCE:** the customer sees a live map with a car and an ETA, the driver sends nothing | n/a | n/a | n/a | n/a |

### (d) At the visit: checklist, photos, notes, a problem

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([jobber-6](../review/2026-12-01-field-teardown/jobber/jobber-6.jpg), [doneright](../review/2026-12-01-field-teardown/jobber/web-doneright.jpg)) | Checklist card: big tick boxes, then a **photo strip** with a big "+ image" square at the end of the row; checklist page opens with "Before you start" (Clocked in?, Is homeowner on site? Which lights are on/off?) | Tick; add photo | Detailed checklist text | Questions *before* the work ("homeowner on site?") are answers a tech gives in 2 seconds; photos live in the checklist | A checklist that is a form |
| ServiceTitan old ([st-6](../review/2026-12-01-field-teardown/servicetitan/servicetitan-6.jpg)) | "Job Completion Checklist" form: Job Info with date, technician, customer, phone, address all prefilled; each row has a camera, pencil and star icon at the right; checkboxes "Clean up work area", "Take Payment", "Email customer the invoice" | Save; Email | Rows of prefilled fields | A checklist that ends with "take payment" and "email invoice" so the end of the visit is on the list | Prefilled fields repeated (name, phone, address) turn it into a paper form; three icons per row is noise |
| Fieldwire ([fw-4](../review/2026-12-01-field-teardown/fieldwire/fieldwire-4.jpg), [fw-2](../review/2026-12-01-field-teardown/fieldwire/fieldwire-2.jpg)) | Task with tri-state checklist (done, failed, open), then a message thread with photos, and a circled/arrowed photo markup | Photo, markup | Related tasks | Draw on the photo (a red circle and the word "move") so the photo says its own point; one thread per task | Plan sheets and punch lists are construction scale |
| Procore ([pr-3](../review/2026-12-01-field-teardown/procore/procore-3.jpg)) | Full-screen camera: album name "Excavation" on top, zoom ruler, last-shot thumbnail with count badge "7", modes 360 / Markup / Photo | Shutter | Album and tags icons at the right | Shutter in the thumb zone, a thumbnail with a count so you know it saved | Too many modes |
| Service Fusion ([sf-4](../review/2026-12-01-field-teardown/servicefusion/service-4.jpg)) | Completion Notes as a row with a value ("Issue with a capacitor. Replaced. Cooling properly now.") | Tap to edit | Custom fields | Notes as a plain row, text visible without opening | Long list of rows with chevrons |
| Housecall Pro ([hero](../review/2026-12-01-field-teardown/housecallpro/web-hero.jpg)) | Checklist items "Clock in", "Take photos" with **Before / After** labels on the photos | Photo | n/a | Before / After labels, automatically | n/a |
| A problem | None of the images show a "report a problem" path. **INFERENCE:** all of them rely on free-text notes or "Add" (ServiceTitan's bottom "Add" menu, [field-3](../review/2026-12-01-field-teardown/servicetitan/field-3.jpg)) | n/a | n/a | An "Add" menu next to Close Out so a problem can become a repair or a quote | n/a |

### (e) Mark done / complete

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([jobber-3](../review/2026-12-01-field-teardown/jobber/jobber-3.jpg)) | After Complete Visit: a three-way choice card "Leave job open / Close job & invoice later / **Close job & invoice now**" with the last one lit lime | Close job & invoice now | The invoice preview is the next screen | Done branches into "and what happens to the money" on one card; the offline article says offline "the app doesn't offer to create an invoice" | Three options is one too many for a season pass visit |
| ServiceTitan Field ([field-3](../review/2026-12-01-field-teardown/servicetitan/field-3.jpg)) | Black "Close Out" button with a caret, pinned bottom-left | Close Out | Caret hides the choices | The one dark button that is always at the bottom | Caret hides what Close Out will do |
| ServiceTitan old ([st-5](../review/2026-12-01-field-teardown/servicetitan/servicetitan-5.jpg)) | Outline pill "DONE FOR NOW" top right of the job page | Done for now | Rest of the job | The phrase "done for now" (it admits a visit may not finish the job) | Hidden at the top, far from the thumb |
| Service Fusion ([sf-4](../review/2026-12-01-field-teardown/servicefusion/service-4.jpg)) | Big circle "COMPLETED" with a tick | Set status | Edit | The finished state is a large, calm badge | Status as a header colour |
| FieldPulse ([fp-4](../review/2026-12-01-field-teardown/fieldpulse/fieldpulse-4.jpg)) | Segmented control New / In Progress / Pending / Completed / Canceled | Tap Completed | n/a | n/a | One tap with no guard for a status that may text or charge |
| Housecall Pro ([hcp-6](../review/2026-12-01-field-teardown/housecallpro/housecall-6.jpg)) | List row shows "IN PROGRESS" tag under the time | n/a | n/a | Status visible on the day list | n/a |

### (f) Collect payment

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([jobber-5](../review/2026-12-01-field-teardown/jobber/jobber-5.jpg)) | "Collect Payment", the amount big with a pencil, a huge black **Tap to Pay** button, the default card "VISA 4242 Default", Manual Card Entry, then "OR RECORD PAYMENT": Cash, Other Payment Record | Tap to Pay | Cash and other below the fold | The method list has the one likely method as the huge button, card on file next, manual entry after, "record payment" (cash, check) as a lower, quieter group | No tips in the image I saw |
| Square POS ([sq-2](../review/2026-12-01-field-teardown/square/square-pos-2.jpg)) | "$25.00" huge, a black "Tap to Pay on iPhone" button, then a plain list: Cash App Pay, Bitcoin, Cash, Check, Invoice, **Card on File**, Pay with QR Online; "Split payment" link top right | Tap to Pay | Everything else is one tap into a list | The cleanest payment screen: amount, one big button, a flat list of the rest | Bitcoin, Cash App; not our business |
| Housecall Pro ([hcp-5](../review/2026-12-01-field-teardown/housecallpro/housecall-5.jpg)) | Four tiles: CREDIT CARD big, then CASH / CHECK / OTHER | Credit card | Card form with Scan Card | Cash and check as peers of card in one row | Card entry fields first; no card-on-file option shown |
| Workiz ([w-3](../review/2026-12-01-field-teardown/workiz/workiz-3.jpg)) | Bottom sheet "Select payment method": Credit card, Cash, Check, Other payment methods; a banner "Pay as low as $83.90/mo" | Credit card | Other methods behind a chevron | Sheet, not a page | A financing banner in the middle of a lawn visit |
| ServiceTitan old ([st-6](../review/2026-12-01-field-teardown/servicetitan/servicetitan-6.jpg)) | "Take Payment for services in ServiceTitan" as a checklist line | n/a | n/a | n/a | Payment as a checkbox, not a screen |
| Uber | Tips not seen in any store image. **INFERENCE** only | n/a | n/a | n/a | n/a |

Note: no app image showed a tip. Tips in the screens I saw: none. So there is no pattern to steal; for a lawn crew, a tip option is a new decision for us (see recommendations).

### (g) Book a job from the field

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([createquotes](../review/2026-12-01-field-teardown/jobber/web-createquotesinvoices.jpg)) | The "+" button opens a vertical fan of coloured circles with labels: Client, Expense, Invoice, **Job**, Request, Quote, Task | Pick one | Behind a dim overlay | One "+" everywhere, labels beside circles, grouped by one colour per object | Seven choices; we need two |
| ServiceTitan old ([st-4](../review/2026-12-01-field-teardown/servicetitan/servicetitan-4.jpg)) | "Book job" tab with a switch Existing Customers / Add New, Refine Search, a list of name then address rows with chevrons | Tap a customer | Add New form | Search an existing customer first, new second | Tab at the end of a scrolling tab bar |
| Workiz ([w-2](../review/2026-12-01-field-teardown/workiz/workiz-2.jpg)) | Yellow round "+" floating over the schedule | "+" | n/a | Floating "+" in the thumb zone | n/a |
| Square Appointments ([sa-1](../review/2026-12-01-field-teardown/square/square-appointments-2.jpg)) | Day calendar with "+" at top right and a red now-line at 9:45 | "+" | Month picker | A visible "now" line | n/a |
| Housecall Pro ([hcp-6](../review/2026-12-01-field-teardown/housecallpro/housecall-6.jpg)) | "+" at top right next to "Today" | "+" | n/a | n/a | n/a |

### (h) Send a quote / estimate from the field

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([jobber-2](../review/2026-12-01-field-teardown/jobber/jobber-2.jpg), [jobber-4](../review/2026-12-01-field-teardown/jobber/jobber-4.jpg)) | Voice: "Hey Jobber, I need to start a quote for a furnace repair" returns a card "Quote #7 for Joe Flores" with two green buttons, Review & Send, Approve; customer side "Approve & Pay Deposit" over a signature | Review & Send | Line items | Quote starts from a sentence; deposit on approval | Voice assistant is beta and not for us now |
| Housecall Pro ([pricebook](../review/2026-12-01-field-teardown/housecallpro/web-pricebook.jpg), [hcp-2](../review/2026-12-01-field-teardown/housecallpro/housecall-2.jpg)) | "Sales Proposal Tool": swipeable cards Option #1/#2/#3, each with a photo, three grey lines, **a price and one blue button**; estimate page has Approve / Estimate / Copy to Job | Choose an option | n/a | Good / better / best as three cards with one button each; Copy to Job converts the estimate | Four top icons with unclear words |
| ServiceTitan old ([st-5](../review/2026-12-01-field-teardown/servicetitan/servicetitan-5.jpg)) | Rail item "Recommended estimates 0", "Pinned notes", "Add Purchase Order" | n/a | n/a | "Recommended" (the app suggests the option) | Purchase order on a lawn visit |

### (i) Schedule / team view for the owner on a phone

| App | Leads with | Primary action | Hidden | Steal | Avoid |
|---|---|---|---|---|---|
| Jobber ([scheduling](../review/2026-12-01-field-teardown/jobber/web-scheduling.jpg)) | Day view with one **column per person** (Lewis 2/3, Sofia 2/5 where the fraction is jobs done over total), segmented Day / List / 3 Day / Week / Map, a Team Members tick list with a green Apply; long-press an empty slot for New job / New request / Add task | Drag a visit to another slot; pick people | Filter sheet from the sliders icon | The "2/3" count under each person; a people ticker in one sheet; the Day / List / Map switch | Time grid columns get tight past two people |
| FieldPulse ([fp-2](../review/2026-12-01-field-teardown/fieldpulse/fieldpulse-2.jpg)) | Week strip, then List / Calendar / Map pills, rows with a **status colour edge** (grey done, blue new), PAID / PARTIALLY PAID stamps, names of crew | Tap | n/a | Colour edge plus stamp tell state at a glance | A stamp rotated 15 degrees is hard to scan |
| Workiz ([w-2](../review/2026-12-01-field-teardown/workiz/workiz-2.jpg)) | List by date with lead / task / job in one stream, tags (Estimate, Call back) in colour | Tap | n/a | n/a | Mixes tasks with jobs |
| Square Appointments ([sa-1](../review/2026-12-01-field-teardown/square/square-appointments-2.jpg)) | Week strip, then a day column with the current time in red | Tap | n/a | n/a | n/a |

### (j) Navigation structure

| App | Bar | What the "+" does | Search | Inbox |
|---|---|---|---|---|
| Jobber ([monitorbusiness](../review/2026-12-01-field-teardown/jobber/web-monitorbusiness.jpg)) | Home, Schedule, Timesheet, Search, Messages (5), floating green "+" over the bar's right; settings gear top-left, bell top-right | Fan of 7 creates | A tab | Messages with a badge |
| Housecall Pro ([hcp-6](../review/2026-12-01-field-teardown/housecallpro/housecall-6.jpg)) | Dashboard, Schedule, Messages, Customers, More | "+" top-right | Not seen | Messages tab |
| ServiceTitan Field ([field-2](../review/2026-12-01-field-teardown/servicetitan/field-2.jpg)) | **Three** tabs: Jobs, Time, More | None; "Add" lives in the job page | Not seen | None seen |
| Workiz ([w-2](../review/2026-12-01-field-teardown/workiz/workiz-2.jpg)) | Home, Schedule, Messages, Calls, Clients; floating "+" | "+" | Magnifier at the top | Messages, Calls |
| FieldPulse ([fp-1](../review/2026-12-01-field-teardown/fieldpulse/fieldpulse-1.jpg)) | Schedule, Work, Customers, Sales, Timesheets, Full Menu (6) | Create row on the dashboard | Magnifier | n/a |
| Service Fusion | Tiles in a grid, not a bar | Create New tile | n/a | n/a |
| Things 3 ([t-1](../review/2026-12-01-field-teardown/ios-craft/things-3-1.jpg)) | No tab bar at all; a list of Inbox, Today (with a red badge 1), Upcoming, Anytime, Someday, Logbook, Quick Find on top, blue "+" bottom-right | Capture to Inbox | "Quick Find" bar at top | Inbox is the first row |
| Uber Driver ([ub-1](../review/2026-12-01-field-teardown/uber/uber-driver-1.jpg)) | Map only; a round menu button with a red "2" badge top-left, search top-right | n/a | Round | Menu badge |
| DoorDash ([dd-2](../review/2026-12-01-field-teardown/uber/doordash-dasher-2.jpg)) | Map; menu, earnings pill "$42.60 This week", bell, chat on top; one huge red "Dash" | Dash | n/a | Bell, chat |

### (k) Empty, offline, error states

| App | What I saw | Steal | Avoid |
|---|---|---|---|
| Housecall Pro ([offline](../review/2026-12-01-field-teardown/housecallpro/web-offline.jpg)) | Grey bar "Last updated 4:14PM" with a cloud-off icon and an alert, the page greyed, a dialog "Limited functionality is available while working in offline mode." with OK | The time of the last update in one bar | Greying the whole page and a modal |
| ServiceTitan Field ([field-2](../review/2026-12-01-field-teardown/servicetitan/field-2.jpg)) | "Last refreshed 15m ago" with a small cloud icon above the list, no alarm | Quiet honesty | n/a |
| Jobber (help text only, no image seen) | A banner at the top shows how long you have been offline; tapping it opens a Syncing and Failed tab; an unsynced note says "Waiting to sync"; you can finish a visit offline but are not offered an invoice | Pending vs failed lists; "Waiting to sync" on the item itself | Not being able to bill offline |
| Empty and error states | No store image shows an empty day or an error. **INFERENCE:** I could not compare them | n/a | n/a |

## The 10 patterns the best apps share

1. **The day is one list with one "now".** Jobber, ServiceTitan Field and Fantastical put today first, set the current item apart (ServiceTitan's "Current Job" card, Fantastical's red line and Join button) and push everything else to tabs.
2. **A one-line day summary.** "5 visits worth $6.2K" with a progress bar (Jobber), a ring "1/3 completed" (FieldPulse), "Hey Ryan, here is your upcoming day" (Workiz). It is the first glance and it is not a dashboard.
3. **Contact and Directions are two big, labelled equals** right under the time (ServiceTitan Field). The weaker apps use small icons (Jobber's arrow, Housecall Pro's pin).
4. **A verb row, in the order of the visit.** Workiz: Start, ETA, Pay, Add Note, Attach. Service Fusion: info, map, photo, sign. Jobber: Start Timer, Complete Visit, more.
5. **A pinned bottom action bar.** ServiceTitan Field: Close Out, Add, more. Jobber's sheets pin one wide green button (Send Text, Tap to Pay).
6. **Bottom sheets for the quick jobs** (on my way, payment method). The page behind stays visible but dimmed (Jobber, Workiz, Square).
7. **Show the exact words before they are sent.** Jobber's On my way previews the full text and the callback number, with minutes as chips that remember the last choice.
8. **The likely payment is one huge button; the rest is a flat list.** Square and Jobber: amount, Tap to Pay, then card on file, cash, check, invoice.
9. **One "+" with labelled choices**, and the choices are grouped by one colour per object (Jobber). Floating "+" in the thumb zone (Workiz, Jobber, Things 3).
10. **Quiet honesty about data age.** "Last refreshed 15m ago" (ServiceTitan), "Last updated 4:14PM" (Housecall Pro), "Waiting to sync" (Jobber text). None of them hide that the data may be old.

## 5 mistakes common to the weaker apps

1. **The first screen is the owner's dashboard.** FieldPulse's four Create buttons and ServiceTitan old's revenue tiles (Avg Ticket, Close Rate) come before the work.
2. **Forms that look like paper.** ServiceTitan old's checklist repeats technician, customer, phone, address with three icons per row ([st-6](../review/2026-12-01-field-teardown/servicetitan/servicetitan-6.jpg)).
3. **Six tabs or a "Full Menu"** (FieldPulse), or tiles instead of a bar (Service Fusion), so the way back is not a thing you can learn.
4. **Status as colour or a stamp only**: a red header for "Completed" (Service Fusion), a tilted PAID stamp (FieldPulse). Hard in sun, and nothing says what the status will do.
5. **Money offers in the work flow**: a "Pay as low as $83.90/mo" banner (Workiz) and Bitcoin (Square) in front of a person standing at a lawn.

## What this means for Trailhead's field app

Constraints: JTBD first, brand orange primary, one design system shared with the office admin, one-handed outdoor use, a tech sees only their own schedule, Ryan can switch people. Most of this is inference from the images above, applied to our product; the admin already has `RecordPanel`, `ConfirmDialog` and `SplitButton` to build on.

**(a) My day.** One list of today's visits, a one-line summary on top ("5 visits, 2 done") with a thin progress bar (Jobber, FieldPulse), then the current visit as a larger card set apart (ServiceTitan). Under a week strip with dots for days that have visits (Housecall Pro). Ryan gets a person chip at the top to switch whose day he sees (Jobber's team picker, one sheet, one tap). No money on the cards, no pipeline.

**(b) Next stop and the way in.** The card shows time, service, street, then two large equals: **Directions** and **Call** (a third, **Text**, beside them), as ServiceTitan Field does. Gate code and access note are the first block below, open by default, not a tab. If the property has a street photo or the last visit's photo, show it (Housecall Pro's street view idea).

**(c) On my way.** A bottom sheet like Jobber's: minutes as chips (5 10 15 30), last choice remembered, the full text shown, one wide orange "Send text". Use the visit's own copy, which already says who is coming. A property that must be home is asked, not told (existing rule).

**(d) At the visit.** Photos first: a big "+" square at the end of a photo strip, camera opens straight away, a count badge on the last thumbnail (Procore), Before / After as labels (Housecall Pro). Notes are one plain text row. "A problem" is an Add menu next to Done (ServiceTitan) with two entries only: note for the office, and a repair needed. A checklist only if Ryan wants one; start without.

**(e) Mark done.** A pinned bottom bar with one filled orange button, "Mark done", and a More. Done opens the existing two beats: first the done fact, then "How is this paid?" (Jobber's "close and invoice now" idea, narrowed to our rules). Undo for a few seconds, not a confirm.

**(f) Collect payment.** Square's layout: amount, then card on file as the one huge button when there is a card, otherwise Send an invoice. Under it a flat list: Check, Venmo, Cash. No financing, no offers. Tip: no image showed a tip; do not add one until Hannah decides.

**(g) Book from the field.** A "+" in the thumb zone with two choices, New job and New customer, not seven. Pick an existing customer first (ServiceTitan Book job), new second.

**(h) Quote from the field.** Three option cards (Housecall Pro's Good / Better / Best), each with a price and one button; send by text. Build only if Ryan quotes in the yard; installs are quoted by him already.

**(i) Owner on a phone.** Day view with one column per person and a "done over total" under each name (Jobber's 2/3), a people ticker in one sheet, Day / List / Map. Moves use the same Move dialog as the office.

**(j) Navigation.** Four things: Today, Schedule, Customers, More, and one "+" . ServiceTitan Field proves three tabs is enough for a tech; Ryan gets one more. Search is Cmd+K's phone twin: a magnifier in the top bar. No inbox tab until two-way texting needs it; texts that arrive show as a badge on Today.

**(k) Empty, offline, error.** From the images: a quiet "Updated 8:14 am" line above the list, items marked "Waiting to sync" in place, and a list of what is pending. Not seen anywhere: designed empty days. Design ours ourselves ("Nothing booked today") and test with Hannah.

## Open items for review

- Tips: no image showed one; need a decision before building.
- Uber/DoorDash arrival, Google Maps arrival and all empty/error states were not visible; plan an in-person walk of Jobber's free trial and ServiceTitan Field to see them (login required).
- The App Store screenshots are marketing panels; spacing, touch-target sizes and motion cannot be measured from them.
