import type { TimeOffRequest } from "@/components/blocks/time-off-requests"
/**
 * Screen-facing types for the admin dashboard, checkout and pass page.
 * Screens and blocks read only these; they never see Jobber's or Stripe's
 * shapes. Dates are ISO strings. Money is whole dollars.
 */

import type { TimelineLine } from "@/lib/events/timeline"
import type { TaxRule } from "@/lib/jobs/tax"
import type { PhotoItem } from "@/lib/photos/types"

/**
 * The towns a property can be in: the database's `town` enum (src/db/schema.ts), so a seventh town needs a migration. Which of them Trailhead serves, and by which ZIP codes, is
 * Settings data (`settings.serviceArea`, read through `serviceAreaOf`); this list is only what can be stored.
 */
export const TOWN_NAMES = ["Erie", "Longmont", "Louisville", "Lafayette", "Firestone", "Broomfield"] as const
export type Town = (typeof TOWN_NAMES)[number]

export type VisitKind =
  | "turn-on"
  | "inspection"
  | "blowout"
  | "repair"
  | "install"
  | "other"

/**
 * One payment row as the screens hold it (`charge` in the database): whole dollars, negative for a refund. The money words
 * (Paid with how, Unpaid, Invoice sent, Failed) are read from these by `src/lib/money/words.ts` and nowhere else.
 */
export interface AdminPayment {
  id: string
  jobId?: string | null
  visitId?: string | null
  amount: number
  method: string
  status: string
  /** the Mountain day the money arrived */
  paidOn?: string | null
  refundsPaymentId?: string | null
  /** a check number or a Venmo handle; only for the write scope, never for a tech */
  reference?: string | null
}

/**
 * An invoice the office sent (`invoice`): the frozen lines are in the API; the screens need the dates, the amounts and the pay link.
 * Open while it is sent or overdue; a paid or canceled invoice is not carried here.
 */
export interface AdminInvoice {
  id: string
  jobId: string
  number: string
  /** whole dollars: the lines, the tax on them, and what is asked for */
  amount: number
  tax: number
  total: number
  /** Mountain calendar days */
  sentOn: string
  dueOn: string
  /** sent, or overdue once the day after `dueOn` has come */
  status: "sent" | "overdue"
  /** the visits its lines were invoiced after; empty when the lines name none, which means every visit of the job */
  visitIds: string[]
  /** the customer's pay link; only for the write scope, never for a tech */
  payUrl?: string
}

/** A job's money in words, from its lines and its payment rows: `words` is "Paid", "$115 unpaid" or "2 of 3 paid, $115 unpaid". */
export interface SoldJobMoney {
  paid: number
  total: number
  owed: number
  words: string
  /** the job owes money and has an open invoice; the words read Invoice sent */
  billSent?: boolean
}

export type VisitStatus = "unscheduled" | "scheduled" | "completed" | "cancelled"

/** `pending` is an unpaid checkout attempt; it expires after an hour and is never a customer. */
export type PassStatus = "pending" | "active" | "cancelled" | "lapsed"

/**
 * When the customer would like a visit, against Trailhead's recommendation:
 * the first to second week of May for the turn-on, the second week of
 * October for the blowout. Ryan (or the scheduler, later) places the day;
 * nothing has a capacity. The words for each value are in ./format.
 */
export type TimingPreference = "earlier" | "recommended" | "later"

export type MarketingChannel = "email" | "sms"

/**
 * What the customer agreed to and where. Terms acceptance is required at
 * checkout; marketing is a separate opt-in. A change appends a new record
 * on the customer rather than editing this one, so the history is auditable.
 */
export interface Consent {
  /** ISO datetime the terms were accepted; absent when only marketing was recorded */
  termsAcceptedAt?: string
  /** `TERMS_VERSION` in src/lib/season-pass.ts at the time, e.g. "2026-11" */
  termsVersion?: string
  marketingOptIn: boolean
  marketingChannels: MarketingChannel[]
  source: "checkout" | "form" | "admin" | "account"
  recordedAt: string
}

/** What is true about a yard, as the property holds it. A field nobody set is absent. Gate code, access note and contact phone come only to a session with the write scope. */
export interface Yard {
  zones?: number
  controller?: string
  backflowLocation?: string
  gateCode?: string
  /** the customer must be there for a visit; the app offers area days to pick instead of placing one */
  mustBeHome: boolean
  accessNote?: string
  contactName?: string
  contactPhone?: string
  /** property notes: the yard's own, not any one visit's */
  notes?: string
}

/** A customer's property: the yard's nine facts and where it is. `address` only for a session with the write scope. */
export interface Property extends Yard {
  id: string
  address?: string
  town: Town
}

export interface Client {
  id: string
  /** the customer's story (events and messages), newest first; set for a customer of the app, absent in the fixtures */
  timeline?: TimelineLine[]
  firstName: string
  /** absent for customers the app has not asked a last name */
  lastName?: string
  /** contact details: the admin session sees them, read keys never do */
  email?: string
  phone?: string
  /** the street line of the property */
  address?: string
  town: Town
  jobberUrl: string
  hasPass: boolean
  /** the customer's properties, from the property rows; empty for a customer read from the Jobber mirror */
  properties?: Property[]
  /** a customer of the app (the office can add a visit for them), not only a client read from the Jobber mirror */
  app?: boolean
  lastVisitAt?: string
  /** the current consent record */
  consent?: Consent
  /** every consent record, newest first; it is append-only, so this is the audit trail */
  consentHistory?: Consent[]
  /** the card on file, one per customer; absent when there is none. Fixtures leave it off and the screens read it from the newest pass. */
  card?: ClientCard
  /** when the office archived the customer, ISO; absent when not archived */
  archivedAt?: string
  /** the office's Do not service mark, with its optional staff-only reason; absent when not marked. It warns and blocks nothing. */
  doNotService?: { reason?: string }
  /** how the customer asked to be reached; absent when never asked */
  contactBy?: "text" | "email" | "both"
}

/** The card on file as the Customers panel shows it. */
export interface ClientCard {
  brand?: string
  last4: string
  /** "2028-08" */
  expires?: string
  /** the last charge to it failed and has not been retried since */
  failedAt?: string
}

/**
 * A move Ryan made in Jobber after the app placed the visit. The app accepts
 * it and logs it here instead of treating its own choice as the truth.
 */
export interface VisitException {
  kind: "moved-in-jobber"
  at: string
  note: string
}

export interface Visit {
  id: string
  /** the visit's story (its events and its messages), newest first; set for a visit of the app, absent in the fixtures */
  timeline?: TimelineLine[]
  clientId: string
  /** the customer's full name where the app has it */
  clientName: string
  town: Town
  kind: VisitKind
  /** a visit of kind "other" (a service added in Settings, water efficiency): the name of what it was sold as, from its first line; the kinds with a name of their own leave it out */
  serviceName?: string
  status: VisitStatus
  startAt?: string
  isPass: boolean
  jobberUrl: string
  /** the row behind the job's state (src/lib/admin/jobs.ts): the day, the window start, done, charged, a failed charge */
  passId?: string
  scheduledOn?: string
  startTime?: string
  /** when On my way was pressed for the visit's present day (an instant): the visit is Active from then until it is marked complete (`activeOf` in `jobs.ts`) */
  startedAt?: string
  completedOn?: string
  chargeFailed?: boolean
  /** the visit's own payment rows, oldest first (a charged visit has one succeeded row); absent in the fixtures for a visit nothing was paid for */
  payments?: AdminPayment[]
  /** the visit was skipped (the admin shows Skipped; `status` stays cancelled for the calendar) */
  skipped?: boolean
  /** who the visit is assigned to; absent until the schedule places it */
  personId?: string
  /** that person's name, "Ryan Garner" */
  personName?: string
  /** the yard the visit is at; absent for a visit read from the Jobber mirror */
  property?: Yard
  /** the property row the yard is (what `properties.update` takes); absent for a visit read from the Jobber mirror */
  propertyId?: string
  /** the customer must be there and has not yet picked a day; the visit waits in the tray for them (scheduling flow, 2026-11-12) */
  awaitingPick?: boolean
  /** a time the customer has been promised (a told window, or a time on a one-off): moving it always texts them, so Move has no "without texting" (`timeBooked`) */
  timeBooked?: boolean
  /** Ryan moved it and asked the customer to reply YES (a property that must be home): Waiting on customer until they answer or the office clears it (`waitingVisitIds`); read from events, no column */
  waiting?: boolean
  /** a canceled visit's day before the cancel cleared it (YYYY-MM-DD), read from the `visit.cancelled` event; absent when it never had one */
  cancelledWas?: string
  /** 1-based position in the person's day; from Jobber's route tool while Jobber is the field display */
  stopOrder?: number
  /** the property's point, geocoded once when the customer is created */
  lat?: number
  lng?: number
  exception?: VisitException
  /** the job (pass or booked work) this visit belongs to */
  jobId?: string
  /** whole dollars the visit is worth, read from the visit's own line; 0 until priced */
  price?: number
  /** how long the stop takes */
  minutes?: number
  notes?: string
  /** why the last attempt did not happen, until the visit gets a day again */
  notDoneReason?: string
  /** the open invoice this visit's lines are on; its money reads Invoice sent */
  invoice?: AdminInvoice
  /** @deprecated alias for the fixtures: an invoice was sent and is not yet paid; live data reads `invoice` */
  billSent?: boolean
}

/** One sold line on a job: what the customer bought, copied from the service at the sale. */
export interface JobLine {
  id: string
  name: string
  /** what the visit includes, from the service at the sale */
  description?: string
  quantity: number
  /** whole dollars */
  unitPrice: number
  taxable: boolean
  /** set once the line is canceled; it then counts nothing */
  cancelledAt?: string
  /** the visit the line is invoiced after; absent for a line on the job as a whole */
  visitId?: string
  /** the catalogue row the line was sold from (`ServiceItem.id`); absent when none was */
  serviceId?: string
}

/** The sold work a visit belongs to: a Season Pass (kind pass) or booked work. A visit is the stop; a job is what was sold. */
export interface SoldJob {
  id: string
  /** the job's story (its events: the sale, the visits, the pass, the notes), newest first; absent in the fixtures */
  timeline?: TimelineLine[]
  customerId: string
  /** the property the job is at, on the job's own row: a job has one before it has a visit; absent in the fixtures */
  propertyId?: string
  /** derived (`jobKindOf`): a Season Pass is the job with a season, other work takes its first line's service kind */
  kind: "pass" | "repair" | "install" | "other"
  /** the job's stage, read from its facts (`stageOf`): never typed */
  status: "needs-a-quote" | "quoted" | "open" | "done" | "cancelled"
  /** whole dollars: the job total, absent while it is 0 */
  price?: number
  source: "checkout" | "office" | "site" | "renewal"
  /** the text of the newest note event about the job */
  notes?: string
  passId?: string
  /** the id the job's pass had before the pass became the job; an old link or alert key still opens it */
  legacyPassId?: string
  passNumber?: string
  /** a Season Pass carried on from an earlier season: that season's pass job (`renews_job_id`) */
  renewsJobId?: string
  /** the Mountain day the job was sold (`sold_on`), "2026-11-03"; absent while a pass is pending or a quote has not been accepted */
  soldOn?: string
  /** the days a quote went out and was accepted, when they have */
  quoteSentOn?: string
  quoteAcceptedOn?: string
  visitIds: string[]
  /** what was sold, oldest first; the lines are the truth for what the job costs */
  lines?: JobLine[]
  /** whole dollars: the lines added up, cancelled lines left out */
  total?: number
  /** every payment row on the job, oldest first, refunds included; absent in the fixtures */
  payments?: AdminPayment[]
  /** Paid, or the number owed, read from the lines and the payments; absent in the fixtures */
  money?: SoldJobMoney
  /** the invoice that is open on this job (sent or overdue), if there is one; its money reads Invoice sent */
  invoice?: AdminInvoice
}

export interface Quote {
  id: string
  clientName: string
  town: Town
  total: number
  sentAt: string
  status: "awaiting" | "approved" | "declined"
  jobberUrl: string
}

export interface Invoice {
  id: string
  clientName: string
  total: number
  issuedAt: string
  dueAt: string
  status: "paid" | "unpaid" | "overdue"
  jobberUrl: string
}

export interface PassVisit {
  kind: Exclude<VisitKind, "repair" | "install" | "other">
  /** the month the visit lands in: "May", "July", "October"; the preference on the pass carries the rest */
  window: string
  scheduledAt?: string
  /** the Mountain day and start time behind `scheduledAt`, for the calendar links */
  scheduledOn?: string
  startTime?: string
  /** when On my way was pressed for the visit's present day (staff's data only; the customer's pass never carries it) */
  startedAt?: string
  /** `startTime` is a time the customer (or the office) chose, not the stack the day was ordered in: the customer's screens state it at once (docs/review/2026-12-03-time-at-once). Absent means unknown, so a screen states the day only. */
  timeChosen?: boolean
  /** how long the window runs from `startTime`, in minutes; two hours when the row says nothing */
  windowMinutes?: number
  /** the newest charge attempt for this visit did not go through */
  chargeFailed?: boolean
  /** the signed link to the visit's .ics file, from the API */
  calendarUrl?: string
  /** Google's "Add to calendar" link, built where the visit's street and length are known; the customer's pass page reads it */
  googleCalendarUrl?: string
  id?: string
  /** the name of the person who has the visit, "Ryan Garner"; the pass page shows it beside the date */
  personName?: string
  completedAt?: string
  /** whole dollars, read from the visit's own line */
  amount: number
  /** what the visit includes, from the service at the sale (the visit's line) */
  description?: string
  /** the visit's own payment rows, oldest first (a charged visit has one succeeded row); absent in the fixtures for a visit nothing was paid for */
  payments?: AdminPayment[]
  notDoneReason?: string
  /** the open invoice this visit's lines are on; its money reads Invoice sent */
  invoice?: AdminInvoice
  /** @deprecated alias for the fixtures: an invoice was sent and is not yet paid */
  billSent?: boolean
}

export interface Pass {
  /** the season dates and timing numbers Settings holds, handed with the pass so the month words of a preference follow them ("Early May"); absent (stories) reads the seed */
  timing?: import("@/lib/settings/season-windows").SeasonTiming
  id: string
  number: string
  season: number
  clientId: string
  /** the home the pass is for: a customer may hold one pass per home (`src/lib/pass/current.ts`); absent in sample data */
  propertyId?: string
  /** "480 Briggs St, Erie": the pass's home, said only when the customer has passes for more than one */
  at?: string
  firstName: string
  lastName?: string
  town: Town
  zones: number
  turnOnPreference: TimingPreference
  blowoutPreference: TimingPreference
  /** the July inspection's timing, when it was added with a preference (the add-on rule: a day only within 14 days of July) */
  inspectionPreference?: TimingPreference
  status: PassStatus
  visits: PassVisit[]
  stripeUrl: string
  /** kept for the data's sake; no admin screen shows it any more */
  jobberUrl: string
  cardLast4?: string
  /** Stripe's brand ("mastercard"); null when it did not say; absent on sample data */
  cardBrand?: string | null
  cardExpires?: string
  /** the consent recorded with the purchase */
  consent?: Consent
  /** the last charge on the card failed and has not been retried since; the pass page puts it first */
  cardFailedAt?: string
  /** the customer must be there for a visit; the app offers area days to pick instead of placing one */
  needsCustomerHome?: boolean
  /** gate code, dog, where the controller is */
  accessNote?: string
  /** when the pass was started; a pending pass expires an hour after it */
  createdAt?: string
}

export interface MonthTotal {
  year: number
  /** 1 to 12 */
  month: number
  revenue: number
  visits: number
}

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"

/** The visit kinds a person's capacity is counted in; install rides under "other". */
export type CapacityKind = "turn-on" | "inspection" | "blowout" | "repair" | "other"

/** What a person is here: an admin or a tech (`docs/ROLES.md`). A legacy stored "owner" is read as admin by `normalizeRole`. */
export type PersonRole = "admin" | "tech"

/**
 * A person who works here: a row on the schedule when they have a truck to drive, with the days they work and how
 * many visits of each kind fit in their day. The truck is a label on them ("Truck 1"); an email lets them sign in.
 */
export interface Person {
  id: string
  name: string
  /** "RG" */
  initials: string
  email?: string
  phone?: string
  role: PersonRole
  /** the truck they usually drive, as a label: "Truck 1"; without one they are not on the schedule */
  truck?: string
  /** the Jobber user their visits are assigned to while Jobber is the field display */
  jobberUserId?: string
  workingDays: Weekday[]
  capacityByKind: Record<CapacityKind, number>
  /** ISO dates; the season they work, when it is shorter than the year */
  seasonStart?: string
  seasonEnd?: string
  /** the weekly working hours, "HH:MM"; absent reads as 09:00 to 17:00 (`hoursOf`) */
  hoursStart?: string
  hoursEnd?: string
  /** where their day starts (Settings, People, "Start point"); staff only, absent for a tech; the scheduler starts their day from Erie without one */
  startAddress?: string
  /** read only: where their picture is read from (`/api/people/<id>/photo`), staff only; absent, their initials stand in */
  photo?: string
  /** read only: the start address has been looked up to a point the scheduler uses */
  startPointFound?: boolean
  /** read only: they have a Jobber calendar link saved, so its busy time blocks theirs; the link itself is a secret and never comes back from the server */
  hasCalendarFeed?: boolean
  /** a Jobber calendar link just typed in Settings, People and not saved yet; "" takes the saved one away. Never set by the server. */
  calendarFeedUrl?: string
}

/** The towns a person works on one day: one town or two or three that sit together. */
export interface AreaGroup {
  id: string
  name: string
  towns: Town[]
}

/** When a season's pass visits may land, and how many weeks ahead the scheduler opens it. */
export interface SeasonWindow {
  kind: "turn-on" | "inspection" | "blowout"
  /** ISO dates */
  opensOn: string
  closesOn: string
  leadWeeks: number
}

/** One customer message the app sends, in Trailhead's voice. The body may carry {firstName}, {visit}, {date}, {who} (the first name of the person on the visit) and {nextVisit}. A placeholder it does not know, such as the old {truck}, is left as written. */
export interface MessageTemplate {
  key: string
  channel: "email" | "sms"
  subject?: string
  body: string
  enabled: boolean
}

export type MessageKind =
  | "purchase-confirmation"
  | "booking-confirmation"
  | "visit-cancelled"
  | "visit-cancelled-by-us"
  | "date-set"
  | "date-moved"
  | "day-before"
  | "on-the-way"
  | "date-confirm"
  | "receipt"
  | "refund"
  | "invoice"
  | "invoice-reminder"
  | "quote"
  | "quote-reminder"
  | "quote-approved"
  | "card-failed"
  | "card-expiring"
  | "cancelled"
  | "renewal"
  | "note"

/**
 * One email or text the app sent a customer and how it went. Messages are
 * one-way, and one per event (Hannah, 2026-11-13): text for timing (date
 * set, date moved, the day-before reminder), email for money and records
 * (confirmation, receipt, card failed, cancelled, renewal); a customer with
 * no mobile gets the timing messages by email. "On the way" is a text only, sent
 * from the visit panel's "On my way" button. Any change the customer wants goes
 * through the link in the message to their Trailhead account.
 */
export interface Message {
  id: string
  clientId: string
  passId?: string
  /** the job an invoice message is about (an invoice text is queued on the job, not a visit) */
  jobId?: string
  /** the visit the message was about, when it was about one */
  visitId?: string
  channel: "email" | "sms"
  kind: MessageKind
  /** the subject for an email, the text itself for an SMS */
  body: string
  at: string
  status: "queued" | "sent" | "delivered" | "failed" | "bounced" | "skipped"
  /** Twilio's last delivery report for a text; absent until one arrives (the words are `deliveryWords`) */
  deliveryStatus?: string
  /** Twilio's error code on an undelivered or failed report */
  deliveryError?: string
  /** a text to a crew member, not the customer ("Tech Two"): the Messages table's To column names them */
  toName?: string
  /** "in": the customer wrote it (a reply to our number); absent: we sent it. Sample data only until two-way texting is built (docs/plans/2026-12-04-messages-two-way-research.md) */
  direction?: "in"
  /** who typed or pressed it, "Ryan"; absent for a message the app sent by itself ("Trailhead" in the thread) */
  sentBy?: string
  /** the live inbox's delivery in the API's own words ("Not delivered: Filtered by the carrier"); when present it is what the thread says, and `status` and `deliveryStatus` are not read for the words */
  delivery?: { line: string; trouble: boolean }
  /** a customer's reply the backend read as STOP or START (it knows more words than the two spelled out) */
  keyword?: "stop" | "start"
}

/** How invoices are due and taxed (Settings › Billing). With the switch on, sales tax is part of every job's total, its visits' prices and its invoice. */
export interface BillingSettings {
  /** an invoice is due this many days after it is sent */
  dueDays: number
  /** whether an invoice adds Colorado sales tax to its taxable lines */
  collectsSalesTax: boolean
  /** percent, one decimal at most; used only while `collectsSalesTax` is on */
  salesTaxPercent: number
}

/** Jev's own settings (docs/JEV.md): dollars a month, 0 to 100; 0 stops it. */
export interface JevSettings {
  monthlyUsd: number
}

/** Everything the Settings page edits; the scheduler reads it on its next run. */
export interface OrganizationSettings {
  /** everyone who works here, owners first; the ones with a truck are the schedule's rows */
  people: Person[]
  areas: AreaGroup[]
  windows: SeasonWindow[]
  /** percent of a person's day held back for repairs and weather in a season's first two weeks */
  bufferPercentEarly: number
  /** the same after the first two weeks */
  bufferPercentLate: number
  /** fall runs north and high first, where the first hard freeze lands */
  fallTownOrder: Town[]
  /** spring runs the other way */
  springTownOrder: Town[]
  messages: MessageTemplate[]
  billing: BillingSettings
  /** Season Pass timing (Settings › Services); absent in a row that never saved it, which reads the defaults (`seasonTiming`) */
  seasonPass?: SeasonPassSettings
  /** how long before a visit the customer may still change it online (Settings › Services, "Changes online"); absent in a row that never saved it, which reads the default (`cutoffDaysOf`) */
  changeOnline?: ChangeOnlineSettings
  /** how many days before a visit the advance reminder goes (`reminderDaysOf`, 7 when absent); on no Settings screen yet */
  visitReminder?: { daysBefore: number }
  /** the business's own details (Settings, Company settings): what every text, email and customer page says for the name, phone, email and address; absent in a row that never saved it, which reads the defaults (`companyOf`) */
  company?: CompanySettings
  /** the ZIP codes Trailhead serves, each with its town (Settings, Service area); absent in a row that never saved it, which reads the seed (`serviceAreaOf`) */
  serviceArea?: ServiceAreaSettings
  /** how many Google reviews the business has (the review schema's `reviewCount`); absent in a row that never saved it, which reads the seed (`reviewCountOf`). On no screen yet. */
  reviewCount?: number
  /** how many bookings and requests the website takes in an hour and a day (`bookingLimitsOf`); absent in a row that never saved it, which reads the seed. On no screen yet. */
  bookingLimits?: BookingLimitsSettings
  /** what Jev, the scheduling helper, may spend in a month; absent in a row that never saved it, which reads the seed (`jevSettingsOf`). On no screen yet. */
  jev?: JevSettings
  /** the days the whole company is closed: whole dates and days that come back every year ("12-25"); nothing is offered on them (`closedDatesOf`). On no screen yet. */
  closedDates?: { dates: string[]; yearly: string[] }
  /** how many days ahead the first day a customer may book is, 1 being tomorrow; the office is never held to it (`bookingNoticeOf`). On no screen yet. */
  bookingNotice?: { days: number }
  /** how old a person's Jobber calendar may be before an offer reads it again, and how long it may fail before Home says so (`jobberCalendarOf`). On no screen yet. */
  jobberCalendar?: { refreshMinutes: number; alertHours: number }
  /** minutes between the offered start times of a kind of visit (`startEveryOf`); a kind not named is every 30. On no screen yet. */
  startEvery?: Partial<Record<VisitKind, 10 | 15 | 20 | 30 | 60>>
}

/** The most the website takes from callers with no sign-in. "Site" is everyone together; a "caller" is one client address. */
export interface BookingLimitsSettings {
  siteBookingsPerHour: number
  siteBookingsPerDay: number
  bookingsPerEmailPerHour: number
  bookingsPerAddressPerHour: number
  siteRequestsPerHour: number
  siteRequestsPerDay: number
  requestsPerEmailPerHour: number
  requestsPerAddressPerHour: number
  /** how long a start time stays held while someone finishes booking; the checkout renews inside it (`holdRenewMs`) */
  holdMinutes: number
  /** the longest one booking may keep renewing a hold, from its first */
  holdLifetimeMinutes: number
  /** the most start times one caller holds at once; at least 3, a Season Pass's three visits */
  heldTimesPerCaller: number
  /** the most start times every caller with no sign-in holds together */
  heldTimesSite: number
  /** the brake on calls with no sign-in, per client address and per email, counted in each instance's memory */
  callsPerCallerPerMinute: number
  callsPerEmailPerMinute: number
  /** the booking form's "have we been here before" lookups */
  addressLookupsPerCallerPerHour: number
  emailChecksPerCallerPerHour: number
  emailChecksPerAddressPerHour: number
  /** every request to the public endpoint for agents, per client address */
  publicRequestsPerCallerPerMinute: number
}

/** The service area: the ZIP codes Trailhead serves ("80516"), each with the town it is in. The ZIP decides whether a yard is served (Hannah, Nov 22 2026). */
export interface ServiceAreaSettings {
  zips: Record<string, Town>
}

/**
 * The business's own details, shaped after Jobber's Company settings: the company name, phone number, email address and address. `contactName` is the first name in the
 * customer's "Text Ryan" and "Call Ryan" (on no screen yet). `phone` is the one Call Ryan dials; the one Text Ryan opens is `Company.textPhone`. It is stored in E.164 ("+19706927270") and printed through `formatPhone`.
 */
export interface CompanySettings {
  name: string
  phone: string
  email: string
  street: string
  city: string
  state: string
  zip: string
  contactName: string
  /** the business's own website, stored whole with https (Settings, Company settings, "Website URL"); nothing a customer reads takes it yet */
  website: string
  /** a different name for the opening of a text, only when one was saved; left out, a text says `name` (on no screen yet) */
  textsName?: string
}

/** The whole days before a visit's day on which the customer may no longer change or cancel it online: 1 closes the day before (a Wednesday visit changes until Monday 11:59 pm). */
export interface ChangeOnlineSettings {
  closedDays: number
}

/** How the Season Pass books a visit: a visit whose window opens within this many days takes an exact day, and the turn-on's "Our recommended" part of its window ("MM-DD", repeating every year). */
export interface SeasonPassSettings {
  exactWithinDays: number
  recommendedFrom: string
  recommendedTo: string
  /** the fall blowout's "Our recommended" span, MM-DD; absent reads the seed. On no screen yet. */
  blowoutRecommendedFrom?: string
  blowoutRecommendedTo?: string
  /** from this day, MM-DD, a pass is sold for next season; absent reads the seed. On no screen yet. */
  nextSeasonFrom?: string
}

/** One edit to the settings: who, when, which field, and the value before and after, as words. */
export interface SettingsChange {
  id: string
  at: string
  who: string
  field: string
  from: string
  to: string
}

/** Busy time on a person from their Jobber calendar feed; the scheduler and the pass page's day picker subtract it. */
export interface BusyBlock {
  personId: string
  /** ISO instants */
  startAt: string
  endAt: string
  title: string
}

/** A person's time off on one day (`time_off`): the whole day when both times are null. Staff only. */
export interface TimeOffItem {
  id: string
  personId: string
  /** Mountain "YYYY-MM-DD" */
  day: string
  /** "HH:MM"; both null for the whole day */
  startTime: string | null
  endTime: string | null
  note: string | null
}

export interface Attention {
  /** what Dismiss records with `kind`: a stored alert's key, or the pass, visit or task the row is worked out from */
  key?: string
  kind: "new-pass" | "pending-pass" | "owed" | "charge-not-pressed" | "overdue" | "charge-failed" | "no-card" | "jobs-failed" | "card-expiring" | "not-closed" | "pass-cancelled" | "scheduled" | "unplaced" | "customer-changed" | "text-undelivered" | "text-reply" | "texts-paused" | "provider-limit" | "quote-request" | "quote-decided" | "quote-deposit" | "waiting" | "time-off-request"
  passId?: string
  /** a customer's unread reply: the conversation the row opens in the Messages drawer (`customer:<id>` or `phone:<number>`) */
  conversationId?: string
  /** the visit an unplaced alert is about; Home links to it on the Schedule. An owed row names the job's done visit, which opens its panel */
  visitId?: string
  /** the job an owed row, or an overdue invoice's row, is about */
  jobId?: string
  /** whole dollars the row is about: what a Card not charged row's button will charge; the grouped list (`needsView`) adds a kind's rows up when every one carries it */
  amount?: number
  /** the invoice an overdue row is about: what Remind sends the reminder of */
  invoiceId?: string
  /** the customer an overdue row's invoice is to: the row opens their panel on Customers, where the invoice is */
  customerId?: string
  message: string
  since: string
  /** the row shows no "3 days ago": what it waits on is a date ahead (a card that expires), and `since` only orders it */
  noAge?: boolean
  /** a queue failure: the task kind, and the queue rows Retry puts back in line */
  queueKind?: string
  queueIds?: string[]
  /** a grouped row (several failures with one cause): the rows it stands for, which Dismiss clears together */
  members?: Attention[]
}

/** One service in the catalogue, as `services.list` sends it (inactive ones too; the New job sheet offers the active ones). Absent from the fixtures, where the screens read the catalogue in `src/lib/services.ts`, which has no id and none of the three flags. */
export interface ServiceItem {
  /** the database row; what `services.update` takes. Absent from the site's own catalogue */
  id?: string
  key: string
  /** read as not taxable when absent */
  taxable?: boolean
  /** read as active when absent; false once deactivated */
  active?: boolean
  bookable?: boolean
  name: string
  description: string | null
  kind: string
  minZones?: number
  maxZones?: number
  includedZones?: number
  /** whole dollars; absent when the service is quoted */
  price?: number
  extraZonePrice?: number
  /** how the price is charged, "fixed" or "hour" (`PriceUnit`, src/lib/services.ts); read as fixed when absent */
  priceUnit?: "fixed" | "hour"
  slotMinutes: number
  quoteOnly: boolean
  /** the span of the year a visit's day may fall in, "MM-DD" each, repeating yearly; both empty is all year (`src/lib/services-window.ts`) */
  bookableFrom?: string | null
  bookableTo?: string | null
  /** the visit's checklist template, item labels in order: the saved one, else the default (`service.checklist_template`); a visit copies it the first time its checklist is opened or at Mark complete */
  checklist?: readonly string[]
}

export interface AdminData {
  /** Trailhead is organization one; every row is scoped for a second branch later */
  organizationId: string
  syncedAt: string
  clients: Client[]
  visits: Visit[]
  /** the sold work, with its visits; absent in the fixtures */
  jobs?: SoldJob[]
  quotes: Quote[]
  invoices: Invoice[]
  passes: Pass[]
  monthTotals: MonthTotal[]
  attention: Attention[]
  settings: OrganizationSettings
  /** the sales tax rule (`settings.billing`) every total on a screen carries; absent in the fixtures, where nothing is taxed */
  billing?: TaxRule
  settingsChanges: SettingsChange[]
  /** every message to or from a customer, newest last */
  messages: Message[]
  /** busy time read from the people's Jobber calendar feeds; absent in the fixtures */
  blocks?: BusyBlock[]
  /** a person's time off (one row a day) from a week ago on, as the caller may read it (a tech: their own); absent in the fixtures */
  timeOff?: TimeOffItem[]
  /** time off as requests from today on (waiting, approved, declined), as the caller may read them; absent in the fixtures */
  timeOffRequests?: TimeOffRequest[]
  /** every service in the catalogue, by key, inactive ones included; absent in the fixtures */
  services?: ServiceItem[]
  /** the photos the caller may see, oldest first (a tech's only for the visits they had); the panels group them by visit; absent in the fixtures */
  photos?: PhotoItem[]
  /** whether the photo store is connected; false says "Photos are not set up yet."; absent means connected */
  photosConfigured?: boolean
  /** `TEXTS_PAUSED` is on: every text goes by email until the number is registered with the carriers (Twilio error 30034); absent in the fixtures */
  textsPaused?: boolean
  /** the number customers text when it is not the company's phone (`textingPhone`, read on the server), for the Messages preview in Settings */
  textPhone?: string
  /** the latest delivery reports say the sending number is blocked (Twilio 30034 or 30032), switch or no switch; absent in the fixtures */
  /** for a tech only: the customers on one of their own visits, the same rule `messages.send` holds them to; Send a text and On my way show only for these */
  ownCustomerIds?: string[]
  numberBlocked?: boolean
}
