// The one list the review guide draws (ReviewGuide.tsx) after the customer's journeys (journeys.ts): the admin, the tech view, the messages and the empty states, each link with ONE sentence
// on what to look at. A story id is its group and export name (`/?path=/story/<id>`). review-steps.test.ts fails when an id here or in a journey no longer exists in a stories file, so
// renaming or deleting a story forces these lists to follow.

/** What the customer journeys audit found on a screen (docs/audit/2026-11-30/customer-journeys.md): Fixed in the prototype, or Open for a decision or new words. */
export interface JourneyNote {
  state: "Fixed" | "Open"
  text: string
}

export interface ReviewStep {
  /** The story id, e.g. "admin-walkthrough-clickable--laptop" */
  id: string
  /** The link text */
  label: string
  /** One sentence: what to look at */
  look: string
  /** a finding of the journeys audit on this screen */
  note?: JourneyNote
}

export interface ReviewPart {
  title: string
  intro: string
  steps: ReviewStep[]
}

/** One customer journey: its numbered title, one sentence on what the customer is doing, and its screens in the order the customer meets them. */
export interface Journey {
  title: string
  doing: string
  steps: ReviewStep[]
}

export const REVIEW_PARTS: ReviewPart[] = [
  {
    title: "Part 2: the admin",
    intro: "Start with the walkthrough, then check these in order.",
    steps: [
      { id: "admin-walkthrough-who-are-you--empty-states", label: "Messages and empty states in the walk", look: "At the top pick Ryan or Tech Two and Desktop or Phone; the steps run from Requests to Payment, then Customers, Messages, Empty states and Settings, and the place is kept between Desktop and Phone." },
      { id: "admin-walkthrough-clickable--laptop", label: "Walk the admin", look: "Click from Jobs through a job, its flow, the customer, Invoices and back; Start over resets it." },
      { id: "admin-walkthrough-clickable--new-job-from-customer", label: "New job from a customer", look: "Her property and last job sit under her name, the zones are filled in, and the job opens as Unscheduled." },
      { id: "admin-job-page-one-visit--scheduled-ahead", label: "The job's states", look: "Step through Unscheduled, Scheduled, Today, On the way, Active, Late and Canceled; each has one primary action." },
      { id: "screens-movedialog--phone", label: "Move, on the calendar", look: "The same calendar as the booking form: any day from today, Any time first among the starts. The title and the buttons stay in view while the calendar scrolls." },
      { id: "blocks-dayfield--optional-day-with-time", label: "A day in a form", look: "New job, Add a visit, a pass's visits and Done on show the answer in one field (No day yet, Tuesday, November 24 at 9:30 am); it opens the same calendar under itself. In Settings, bookable from and to and the day hours open the same calendar and the same time chips in a popover." },
      { id: "admin-confirmations--schedule-tech", label: "The Schedule dialog with crew options", look: "Pick Tech Two and the crew-text box, the exact text and the sentence that names both notices appear." },
      { id: "admin-walkthrough-clickable--schedule-week", label: "The Schedule (Nov 26)", look: "Press Schedule in the left column. Click a visit to see it at the right and edit it; Open job goes to its job page. Pick whose schedule shows from People. After a drag, the bar offers Notify the customer or Undo and closes by itself. Day shows the towns, each person's open time and the minutes between stops; Week shows only the day and its visits." },
      { id: "screens-schedule-prototype-nov-25--visit-peek-open", label: "A visit clicked, peek open", look: "Edit, Mark done for today and Open job; there is no menu on the visit any more." },
      { id: "blocks-scheduler-peoplemenu--five-people", label: "The People menu", look: "A list of names and ticks that says Everyone, a name or 3 of 5, the same for two people and for fifteen." },
      { id: "admin-walkthrough-clickable--schedule-week-phone", label: "The Schedule on a phone", look: "A day strip and one day's column with no dragging; tap a visit to open it full screen and press Edit, and Unscheduled and Map open as sheets." },
      { id: "admin-walkthrough-clickable--schedule-new-job-best-times", label: "New job with best times", look: "With the customer and a service chosen, three best times sit under Day; a row fills the Day, the time and Who." },
      { id: "admin-walkthrough-clickable--settings-people-time-off", label: "Time off in Settings", look: "Each person has Time off with Remove and Add time off; the Schedule only draws the band." },
      { id: "screens-schedule-prototype-nov-25--just-moved", label: "Just moved", look: "The bar at the bottom says Moved to a day and time, with Notify the customer and Undo; nothing was sent." },
      { id: "admin-job-page-one-visit--today", label: "On my way and Mark done", look: "On my way is the primary today and Mark done follows; both confirm in words before anything is sent." },
      { id: "admin-job-page-one-visit--done-unpaid", label: "How is this paid?", look: "One dialog with the card first, every way of paying says how the receipt goes out, and a receipt always goes." },
      { id: "admin-walkthrough-clickable--receipt", label: "The receipt", look: "Record a check and open the receipt Andrea gets, with the method and the check number." },
      { id: "admin-invoices--invoice-sent", label: "An invoice", look: "The reminder schedule, the reminders already sent and Collect payment beside Send a payment reminder." },
      { id: "admin-confirmations--reminder-email", label: "The reminder by text or email", look: "Text, Email or Both under the heading, with the preview of exactly what goes out." },
      { id: "admin-job-page-one-visit--refunded", label: "Refunded", look: "A grey Refunded pill and the refund as its own negative row; the job never reads Unpaid." },
      { id: "admin-job-page-season-pass-and-return-visit--one-done", label: "The Season Pass visits", look: "One row per visit, each with its own money word, and the next visit opens by itself." },
      { id: "admin-customer-page--pass-holder-unpaid", label: "The customer page", look: "The status pill, the Consent card with its history, Do not service and Archive (see Archive refused and Consent history next to it)." },
      { id: "admin-walkthrough-clickable--laptop", label: "The Customers list and its Status filter", look: "Open Customers in the rail of the walkthrough: a Status column, a Status filter and Show archived." },
      { id: "admin-walkthrough-clickable--every-customer-opens", label: "Every customer opens", look: "Every name on Customers, every chip and every search hit opens a real customer page; Beth Orr, with only a quote out, reads New and shows empty Billing and Messages." },
      { id: "admin-invoices--list", label: "Invoices", look: "Four tiles that filter the list, past due first, with Remind on the row." },
      { id: "admin-navigation--account-menu-open", label: "The account menu", look: "Bottom left of the rail: your name, Profile, Help and Sign out." },
    ],
  },
  {
    title: "Part 3: requests and quotes, in the admin",
    intro: "Someone who is not a customer asks for work that cannot be booked online. A quote is its own record and a job is made only when it is approved. Start with the walkthrough, then check these in order.",
    steps: [
      { id: "admin-walkthrough-clickable--from-requests", label: "Walk Requests to a quote to a job", look: "Open Rosa Delgado (Christmas lights has no price, so Send a quote is the way out), confirm what it is for, then price the Draft quote, send it, and Mark approved: the job is made at that moment and not before. Open Tom Ellis and Create job for the other way out: an Unscheduled job at once." },
      { id: "admin-requests--list", label: "The Requests list", look: "Requests sits after Schedule in the rail with a count; New comes first, with the customer match, what they asked for and the town." },
      { id: "admin-requests--new-matches", label: "A request that matches a customer", look: "The match panel names Andrea Dalton; the request still waits for you to make a quote or a job of it." },
      { id: "admin-requests--seen-priced", label: "A priced service", look: "A sprinkler repair has a catalogue price, so Create job leads and Send a quote is the outline beside it; a service with no price has Send a quote only." },
      { id: "admin-requests--convert-preselected", label: "Send a quote: the convert sheet", look: "The customer and a required What is this for? from the booking catalogue; the request named Christmas lights, so it is chosen. The sentence says no job is made until the quote is approved and nothing is sent to the person." },
      { id: "admin-requests--convert-empty", label: "The sheet when no service was named", look: "The picker is empty, the button is off and one quiet line says what is missing. The list ends with Something else, which asks for a name." },
      { id: "admin-requests--create-job-no-match", label: "Create job, for a priced service", look: "The one way a request still makes a job at once; Create job on a service with no price says Needs a price and stays off." },
      { id: "admin-requests--became-quote", label: "This request became a quote", look: "An old link opens a plain page with the quote and its status, never a dead end; if the quote was archived it says so and the request reads Archived." },
      { id: "screens-newjob--lights-quote-first", label: "New job: a service with no price", look: "New quote is the only button and the line says the job is made when the quote is approved." },
      { id: "screens-newjob--repair-both-buttons", label: "New job: a priced service", look: "Add job leads and New quote is the outline, which opens the New quote sheet with the customer and the service." },
      { id: "admin-quotes--new-quote", label: "New quote by hand", look: "From the Quotes list, a customer's page or More: a customer (search, or new) and the required What is this for?, then the quote opens as a Draft." },
      { id: "admin-quotes--draft", label: "A quote's own page, Draft", look: "Built like the invoice page: the number as the title with its pill and the customer chip, one Quote card with the steps, what the customer asked, the service as the one line with an empty price box, and Send a quote off with one line saying what is missing." },
      { id: "admin-quotes--ready-to-send", label: "Price a line in its row", look: "Typing the price is the edit: the total follows, the step moves to Send and the button turns on." },
      { id: "admin-quotes--deposit-percent", label: "A deposit in the card", look: "None by default, dollars or percent, the dollars it comes to, never above the total; a deposit above the total turns Send off and the line beside it says why." },
      { id: "admin-quotes--install-after-design-visit", label: "An installation after its design visit", look: "The design visit is on the quote and done, and you price the line in the Quote card and send it from there." },
      { id: "admin-quotes--change-service-dialog", label: "Change service", look: "Under More while the quote is a Draft: the same picker as the convert sheet; the service line is replaced and the notes and other lines stay." },
      { id: "admin-quotes--send-percent", label: "The send dialog", look: "The channel, the exact sentence naming the deposit, the preview and Send without telling under the caret." },
      { id: "admin-quotes--after-send", label: "After Send", look: "The same card becomes the sent quote with its pill, and the lines are locked below it; no job exists." },
      { id: "admin-quotes--quote-sent", label: "Sent", look: "The lines are locked; send a reminder, Mark approved or Revise." },
      { id: "admin-quotes--revision", label: "A revision", look: "Revise makes the quote Replaced and a new Draft from it, with its lines and the deposit where it was; the page lists the quote it replaces." },
      { id: "admin-quotes--approve-by-hand", label: "Mark approved by hand", look: "Ryan says how the deposit was paid and the sentence says a job is created, ready to schedule; a receipt always goes out and he chooses whether to tell the customer." },
      { id: "admin-quotes--approved-by-customer", label: "Approved: the job is created", look: "The quote says Job created with the job's chip, and the deposit shows as paid." },
      { id: "admin-quotes--job-from-quote", label: "The job made from a quote", look: "No quote status on the job: it is Unscheduled, says which quote it came from with that quote's chip, and holds the approved lines and Billing with the deposit." },
      { id: "admin-quotes--approved-edit-line", label: "Changing a price after approval", look: "On the job, each line has Edit and the card has Add a line; a line is canceled, never removed, and the quote itself stays as it was approved." },
      { id: "admin-quotes--tell-the-customer", label: "Tell the customer the new total", look: "Saving a price that moves the total opens a dialog with the new total and the old one, Text, Email or Both, the exact words, and a caret that keeps the change without telling." },
      { id: "admin-quotes--price-changed-and-told", label: "After the price change", look: "The job's Total tile says Was $1,200, Billing shows the new total with the deposit credited, and Notes and history records the change and the telling." },
      { id: "admin-quotes--final-invoice-after-change", label: "The invoice after a price change", look: "Its lines are the new ones, the total is the new total, and the deposit already paid is credited as its own line." },
      { id: "admin-quotes--declined", label: "Declined", look: "No job was made; the quote can be archived." },
      { id: "admin-quotes--archive-dialog", label: "Archive a quote", look: "Asks why and says the request it came from is archived too, with the same reason." },
      { id: "admin-requests--list-with-archived-quote", label: "The request comes back, Archived", look: "A request whose quote was archived is in the list again, Archived." },
      { id: "admin-requests--home-rows", label: "Home rows", look: "New requests, each quote waiting with its age and Remind, and a decided quote." },
      { id: "admin-quotes--list", label: "Quotes", look: "Every quote with its status, Drafts too, as a pipeline with tiles, status tabs and a Next action; New quote is the one filled button; make one and watch it appear in the tiles, the tab counts and the rail." },
      { id: "admin-customer-page--pass-holder-unpaid", label: "A customer's quotes", look: "The Quotes card on the customer page has New quote, and More has it too; a customer with only a quote is New." },
    ],
  },
  {
    title: "Part 4: records as pages",
    intro: "The job and customer pages as they would replace the side panels: the prototype features with no backend yet are hidden, and what only the panels had is in place. Storybook only; nothing is wired.",
    steps: [
      { id: "admin-records-as-pages--job-page-shipped", label: "The job page as it ships", look: "No Checklist and no Delete job; the buttons are the visit panel's own, so today reads Mark done first with Move and Not done beside it." },
      { id: "admin-records-as-pages--job-page-shipped-phone", label: "The job page on a phone", look: "The crumb back to Jobs on top and the buttons in one bar pinned above the tab bar." },
      { id: "admin-records-as-pages--customer-page-shipped", label: "The customer page as it ships", look: "Call beside Send a message, Last visit at the top of Jobs, Check delivery on Messages and Record phone opt-out in Consent, with no Archive, Merge, Delete, Do not service, Quotes or Photos." },
      { id: "admin-records-as-pages--customer-page-shipped-phone", label: "The customer page on a phone", look: "The crumb back to Customers on top and New job, Send a message and Call in the pinned bar." },
      { id: "admin-records-as-pages--lines-editable", label: "Changing the lines", look: "Add a line in the card's title bar and Edit on each line, with Cancel line inside it; a canceled line stays struck through and the total follows." },
      { id: "admin-records-as-pages--lines-refused-paid", label: "Lines that cannot change", look: "PROPOSAL: a job paid in full shows its lines with the server's own sentence under them; see the canceled job and the Season Pass beside it." },
      { id: "admin-records-as-pages--visit-actions", label: "The visit's buttons on the job page", look: "Not done and Edit open the visit panel's own dialogs, and Mark done turns the page to Collect payment." },
      { id: "admin-records-as-pages--visit-in-focus", label: "A job opened on one visit", look: "The Season Pass with the spring visit open, the one the link named, rather than the next one." },
      { id: "admin-records-as-pages--job-not-found", label: "A job that is not there", look: "PROPOSAL: the crumb, That page is not here. and Back to Jobs." },
      { id: "admin-records-as-pages--page-loading", label: "A page loading", look: "Grey shapes in the page's own frame, so nothing jumps when it arrives." },
      { id: "admin-records-as-pages--home-peek", label: "A visit clicked on Home", look: "It opens the same slim peek as the Schedule over Home, and Open job goes to the job's page." },
      { id: "admin-records-as-pages-tech--tech-job-today-phone", label: "A tech on their own visit", look: "The gate code shows, Mark done and On my way lead, and every other action an admin has is there too (Edit, Cancel job, Refund, lines)." },
      { id: "admin-records-as-pages-tech--tech-not-theirs", label: "A tech on someone else's job", look: "It reads as not found." },
      { id: "admin-records-as-pages-tech--tech-customer", label: "A tech on a customer's page", look: "Every action an admin has, and no gate code." },
    ],
  },
  {
    title: "Part 5: the tech view",
    intro: "Tech Two's Thursday on a phone: one screen per question (where next, I'm here, done and paid). Storybook only; nothing is wired.",
    steps: [
      { id: "admin-walkthrough-who-are-you--tech-two", label: "Tech Two in the admin walk", look: "Pick Tech Two at the top: My day, At the visit, Paid?, My week and the tech's own job and customer pages, on Desktop or Phone." },
      { id: "admin-tech-view-walkthrough--phone", label: "Walk a stop", look: "Press On my way, Send text, Open visit, Mark done and Charge $95; the next visit is then one press away, Open visit." },
      { id: "admin-tech-view-walkthrough--tech-navigation", label: "The tech's bottom bar", look: "Only Home (the tech's day) and Schedule (the next days); everything else is the office's. Decided Nov 30 2026." },
      { id: "admin-tech-view-my-day--next-stop", label: "My day", look: "The next visit first, with the street large, the gate line right above Directions, Call and Text, and one big On my way." },
      { id: "admin-tech-view-my-day--next-stop-laptop", label: "My day on a laptop", look: "The same screen as one calm column in the middle of the page." },
      { id: "admin-tech-view-my-day--on-my-way-sent", label: "After On my way", look: "It is confirmed once in the visit panel's words, then the card reads Active and its button is Open visit." },
      { id: "admin-tech-view-my-day--past-window", label: "Past its window", look: "At 12:30 pm the 10 to 12 visit is still next and says Past its window in gold." },
      { id: "admin-tech-view-my-day--day-finished", label: "Every visit done", look: "The line Every visit is done. over the list of what was done, each with its money word." },
      { id: "admin-tech-view-my-day--nothing-today", label: "Nothing booked today", look: "The admin's own words and nothing else." },
      { id: "admin-tech-view-my-day--after-payment", label: "After a payment", look: "One line at the top says Paid, card and who got the receipt, and the repair at Any time is next." },
      { id: "admin-tech-view-at-the-visit--at-the-visit", label: "At the visit", look: "Directions, Call, Text and On my way in one row, the gate code large under it, what's included, photos, a note, and Mark done pinned with Not done beside it." },
      { id: "admin-tech-view-at-the-visit--at-the-visit-laptop", label: "At the visit on a laptop", look: "The same visit as a centred column, the bottom bar the same width." },
      { id: "admin-tech-view-at-the-visit--must-be-home", label: "A visit where someone must be home", look: "Must be home and the contact on site in the access block, with no gate code." },
      { id: "admin-tech-view-at-the-visit--not-done", label: "Not done", look: "The four reasons as big chips to tap; Something else opens one box." },
      { id: "admin-tech-view-at-the-visit--after-mark-done", label: "After Mark done", look: "The visit turns to How is this paid? with the card on file chosen." },
      { id: "admin-tech-view-paid--card-on-file", label: "Paid? with a card on file", look: "The amount large, Charge the card as agreed chosen, the cash ways behind Paid another way, and Charge $95 pinned." },
      { id: "admin-tech-view-paid--no-card", label: "Paid? with no card", look: "Check, Venmo and Cash in one row, Send an invoice and Pay later each a whole row; the check number is optional." },
      { id: "admin-tech-view-paid--card-failed", label: "The card did not go through", look: "The panel's words, and the card is not offered again." },
      { id: "admin-tech-view-paid--paid", label: "Paid", look: "Paid, card and who got the receipt, then Open visit for the next one." },
      { id: "admin-tech-view-schedule-search-offline--tech-schedule", label: "Schedule", look: "The office phone Schedule over your own visits: Day, Week, Month and List, Unscheduled, and no People control. A tap opens the visit." },
    ],
  },
  {
    title: "Part 6: the messages",
    intro: "Every text and email a customer gets, Current beside Proposed. Start with the Overview.",
    steps: [
      { id: "messages-overview--table", label: "Every message in one table", look: "Every message in the order of the customer's journey, with when each is sent, text or email, transactional or marketing, and a link to each." },
      { id: "messages-booking-and-visits--day-set", label: "Booking and visits", look: "The day set, moved, two weeks out, day before, on my way and the two cancels: the text in a phone bubble, then the live email beside the proposed one." },
      { id: "messages-billing--invoice", label: "Billing", look: "The invoice puts the amount and the due day in one block above the Pay button; the receipt comes for card, check, Venmo and cash, each with what we did, and the refund is a prototype." },
      { id: "messages-archive-of-every-live-email--receipt-with-visit-report", label: "The receipt email with what we did", look: "The checked items and the photos under the money; an unchecked item is never shown, and with the invoice's Include the visit report box left unchecked the section is absent." },
      { id: "messages-season-pass--purchase-confirmation", label: "Season Pass", look: "The purchase confirmation, the renewal offer with its Unsubscribe link and the cancel message." },
      { id: "messages-season-pass--preference-request", label: "The Preference request", look: "A prototype: the text and the email ask when you would like the visit, with the three choices and one sentence about scheduling, and a link to that visit's page." },
      { id: "messages-marketing--tips-email", label: "Marketing", look: "The layout of the tips email with its Unsubscribe footer; the words are placeholders for Ryan to write." },
      { id: "messages-account--sign-in", label: "Account", look: "The sign-in link with the address to copy if the button fails." },
      { id: "messages-to-the-crew--not-marked-done", label: "To the crew, not the customer", look: "The notes the office and crew get, kept apart from what a customer receives." },
      { id: "messages-design-rules--rules", label: "The design rules", look: "The anatomy of every email, ten rules with the page each comes from, and the colour and type tables." },
    ],
  },
  {
    title: "Part 7: the empty states in the admin",
    intro: "What each admin screen shows when there is nothing to show yet. The customer's empty and error states are journey 9, each with its small drawing that plays once and never loops.",
    steps: [
      { id: "admin-requests--list-empty", label: "Admin Requests, nothing yet", look: "The empty Requests list." },
      { id: "admin-quotes--list-empty", label: "Admin Quotes, nothing yet", look: "The empty Quotes list." },
      { id: "admin-invoices--list-empty", label: "Admin Invoices, nothing yet", look: "The empty Invoices list." },
      { id: "screens-jobs--empty", label: "Admin Jobs, nothing yet", look: "The empty Jobs list, with the way to add one." },
      { id: "admin-customer-page--nothing-yet", label: "A customer with nothing yet", look: "A customer page before any job, quote or invoice exists." },
      { id: "screens-home--nothing-needs-you", label: "Admin Home, nothing needs you", look: "The Needs action area when there is nothing to do." },
      { id: "screens-schedule--empty-week", label: "Schedule, an empty week", look: "A week with no visits on it." },
      { id: "screens-schedule--unscheduled-empty", label: "Schedule, nothing unscheduled", look: "The Unscheduled panel when every visit has a day." },
      { id: "admin-jobs-grid--jobs-grid-no-match", label: "Jobs, a search that finds nothing", look: "The no-match state with Clear filters, kept apart from the empty list." },
      { id: "admin-quotes--list-no-match", label: "Quotes, a search that finds nothing", look: "The same no-match pattern on Quotes." },
      { id: "admin-invoices--list-no-match", label: "Invoices, a search that finds nothing", look: "The same no-match pattern on Invoices." },
      { id: "screens-customers--empty", label: "Admin Customers, nothing yet", look: "The empty Customers list on a laptop, the same block the phone shows." },
      { id: "screens-jobs--panel-nothing-yet", label: "A job with no visits, lines or payments", look: "The job panel with No visits yet., No lines yet. and No payments yet. as quiet lines under their headings." },
      { id: "screens-home--today-groups-empty", label: "Admin Home, a group with no visits", look: "Past its window and Done today each say No visits yet. as one quiet line." },
      { id: "screens-settings--empty", label: "Settings, a new account", look: "Settings with no people, no catalogue and no changes." },
      { id: "screens-reports--no-data", label: "Reports, no data", look: "The figures, charts and the upcoming list with nothing to draw." },
      { id: "blocks-admin-error-pages--load-failed", label: "Admin, a page that could not load", look: "One line and Try again, in place of the browser's default error." },
      { id: "blocks-admin-error-pages--not-found", label: "Admin, an address that is not a page", look: "One line and Back to Home." },
    ],
  },
]

export const CHANGED_SINCE_LAST_REVIEW: string[] = [
  "Nov 30: Start here opens with the customer's journeys, 1 to 9, each screen in the order a customer meets it, with what the journeys audit fixed and what is still open; the page Journeys / Customer journeys draws the same journeys as numbered steps.",
  "Season Pass booking: the pass is a setup, not an order. It holds each kind's next visit; a visit that is open now gets an exact day and time and every other visit, next season's too, gets Early, Mid or Late with the real dates, scheduled about two weeks before and kept for every season. Nothing is charged at sign-up; each visit shows what it costs and that it is charged after the visit, the card is required, and the button reads Reserve my Season Pass. Customer account: the invoice to pay is still the first thing on Home.",
  "Price change after approval, on the job the quote made: Ryan can add a line, change a price or cancel a line. When the total moves, a dialog tells the customer the new total (Text, Email or Both, or keep it without telling), Notes and history records \"Price changed from $1,200 to $1,500\", and Billing and the invoice show the new total with the deposit credited. There is no second approval.",
  "The Schedule (Nov 26): click a visit to see it and edit it, with Mark done for today and Open job; pick whose schedule shows from People; after a move you can notify the customer or undo, and nothing else is tracked; the week's day header is the day and its visits; driving between stops shows in the Day view only; new words (Reorder stops, No room today, +3 min driving, 3 visits scheduled, Move anyway); the customer's recommended time says Recommended; the map is the quiet grey style.",
  "Customer forms (Nov 26 to 30): the best time of the chosen day says Recommended in the booking form and Pick another day; errors sit under their own field with no summary box; Text and email is the default way to reach you and Tips and offers by email starts on; Preference (never Preferred) and Pick (never Choose) everywhere; the pass page and Visits rows are calmer; the July inspection is an add-on, so the sample pass has two visits; a known address says We have worked at this address before and the contact step greets by first name only once the email matches. Every empty state has its own place: the customer's in journey 9, the admin's in Part 7.",
  "Nov 30: the tech phone views (Part 5: My day, At the visit, Paid, My week); a tech sees only their own visits and, on those, the gate code and On my way; prices, descriptions, on or off and book or quote are read from Settings by the booking form, the Season Pass checkout, the pricing page, the service pages and the structured data (water efficiency defaults to We quote); one wording pass (Booked, Cancel, Reserved, Collect payment, Pick, Preference); error and loading screens for the customer routes and the admin; every empty state is in journey 9 or Part 7; the design system documents each pattern and a gate enforces the cheap ones. The audit of this round is its own page, Audit / Nov 30 2026.",
]
