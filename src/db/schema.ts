import { sql } from "drizzle-orm"
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  unique,
} from "drizzle-orm/pg-core"
import type {
  AreaGroup,
  BillingSettings,
  CapacityKind,
  MarketingChannel,
  OrganizationSettings,
  VisitException,
  Weekday,
} from "@/lib/admin/types"

// Conventions (wiring plan): every table has organization_id; money is whole
// dollars; timestamps are timestamptz; `date` columns are Mountain-time
// calendar days and come back as YYYY-MM-DD strings. Jobber ids are nullable:
// Jobber is read-only for the app, so they are filled by the mirror or never.

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" })
const day = (name: string) => date(name, { mode: "string" })
const newId = () => crypto.randomUUID()

const id = () => text("id").primaryKey().$defaultFn(newId)
const orgId = () => text("organization_id").notNull().references(() => organization.id)
const createdAt = () => ts("created_at").notNull().defaultNow()
const updatedAt = () => ts("updated_at").notNull().defaultNow().$onUpdateFn(() => new Date())

// Enums, named after the screen types in src/lib/admin/types.ts.
export const townEnum = pgEnum("town", ["Erie", "Longmont", "Louisville", "Lafayette", "Firestone", "Broomfield"])
/** A person's role: the owner, a manager (admin) or a tech. */
export const personRoleEnum = pgEnum("person_role", ["owner", "admin", "tech"])
export const visitKindEnum = pgEnum("visit_kind", [
  "turn-on",
  "inspection",
  "blowout",
  "repair",
  "install",
  "consult",
  "rachio-install",
  "aeration",
  "lights",
  "other",
])
export const visitStatusEnum = pgEnum("visit_status", [
  "unscheduled",
  "scheduled",
  "completed",
  "cancelled",
  "skipped",
  "not-closed",
])
export const timingPreferenceEnum = pgEnum("timing_preference", ["earlier", "recommended", "later"])
export const chargeStatusEnum = pgEnum("charge_status", ["pending", "succeeded", "failed", "refunded"])
export const quoteStatusEnum = pgEnum("quote_status", ["awaiting", "approved", "declined"])
export const invoiceStatusEnum = pgEnum("invoice_status", ["paid", "unpaid", "overdue"])
export const queueKindEnum = pgEnum("queue_kind", [
  "jobber-webhook",
  "stripe-webhook",
  "pass-onboard",
  "booking-onboard",
  "pass-charge",
  "pass-cancel",
  "message",
  "renewal-email",
  "schedule-run",
  "outbound-webhook",
  "geocode",
  "jobber-feed-sync",
])
export const messageChannelEnum = pgEnum("message_channel", ["email", "sms"])
export const messageStatusEnum = pgEnum("message_status", ["queued", "sent", "delivered", "failed", "bounced", "skipped"])
export const consentSourceEnum = pgEnum("consent_source", ["checkout", "booking", "admin", "reply", "account"])
export const principalKindEnum = pgEnum("principal_kind", ["person", "api-key", "public"])

/** What the last text attempt said about Twilio: working, no credentials set, or credentials Twilio rejected. */
export interface TwilioHealthRow {
  state: "ok" | "not-set" | "rejected"
  at: string
}
/** `billing` is optional in the stored row: an organization that has not saved Settings › Billing has none, and readers fall back to the defaults. */
export type OrganizationSettingsRow = Omit<OrganizationSettings, "people" | "areas" | "billing"> & { billing?: BillingSettings; integrations?: { twilio?: TwilioHealthRow } }

export const organization = pgTable("organization", {
  id: text("id").primaryKey().$defaultFn(newId),
  name: text("name").notNull(),
  jobberAccountId: text("jobber_account_id"),
  jobberPassFieldId: text("jobber_pass_field_id"),
  jobberPassTag: text("jobber_pass_tag"),
  settings: jsonb("settings").$type<OrganizationSettingsRow>().notNull(),
  termsVersion: text("terms_version").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const settingsChange = pgTable("settings_change", {
  id: id(),
  organizationId: orgId(),
  byEmail: text("by_email").notNull(),
  field: text("field").notNull(),
  fromValue: text("from_value").notNull(),
  toValue: text("to_value").notNull(),
  at: ts("at").notNull().defaultNow(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** A person who works here: the owner, a manager or a tech. Visits are assigned to a person; the truck is a label on them. An email makes them able to sign in. */
export const person = pgTable(
  "person",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    initials: text("initials").notNull(),
    email: text("email"),
    phone: text("phone"),
    role: personRoleEnum("role").notNull().default("tech"),
    /** the truck they usually drive, as a label: "Truck 1" */
    truck: text("truck"),
    jobberUserId: text("jobber_user_id"),
    /** their Jobber calendar subscription (iCal) URL; private, never returned by the API */
    calendarFeedUrl: text("calendar_feed_url"),
    workingDays: jsonb("working_days").$type<Weekday[]>().notNull().default(["mon", "tue", "wed", "thu", "fri"]),
    capacityByKind: jsonb("capacity_by_kind").$type<Record<CapacityKind, number>>().notNull().default({ "turn-on": 8, inspection: 8, blowout: 10, repair: 4, other: 2 }),
    seasonStart: text("season_start"),
    seasonEnd: text("season_end"),
    /** the weekly working hours, "HH:MM"; null reads as 09:00 to 17:00 (docs/DATA_MODEL.md, person) */
    hoursStart: text("hours_start"),
    hoursEnd: text("hours_end"),
    /** where their day starts (Settings, People, "Start point"): an address as typed or picked; staff only, never shown to a tech or a customer */
    startAddress: text("start_address"),
    /** the start address's point, looked up like a property's (the `geocode` task); both null until found, and the scheduler then starts their day from Erie */
    startLat: real("start_lat"),
    startLng: real("start_lng"),
    /** their picture's key in the private photo store (`person-photos/<id>/...`); staff only, served through `/api/people/<id>/photo`; null shows their initials */
    photoKey: text("photo_key"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("person_org_idx").on(t.organizationId), uniqueIndex("person_org_email_unique").on(t.organizationId, sql`lower(${t.email})`).where(sql`${t.email} is not null`)],
)

export const area = pgTable(
  "area",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    towns: jsonb("towns").$type<AreaGroup["towns"]>().notNull(),
    springOrder: integer("spring_order").notNull().default(0),
    fallOrder: integer("fall_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("area_org_idx").on(t.organizationId)],
)

export const service = pgTable(
  "service",
  {
    id: id(),
    organizationId: orgId(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    /** what the visit includes, in the customer's words, with no price in it */
    description: text("description"),
    kind: visitKindEnum("kind").notNull(),
    bookable: boolean("bookable").notNull().default(true),
    /** sales tax applies to the line (labour is not taxed in Colorado; parts are) */
    taxable: boolean("taxable").notNull().default(false),
    /** an inactive service is kept for its old jobs and offered nowhere */
    active: boolean("active").notNull().default(true),
    minZones: integer("min_zones"),
    maxZones: integer("max_zones"),
    /** zones the price covers; the cost is price + max(0, zones - included_zones) * extra_zone_price */
    includedZones: integer("included_zones"),
    price: integer("price"),
    extraZonePrice: integer("extra_zone_price"),
    /** how the price is charged: "fixed" (the price, with its zones rule) or "hour" (the price is the hourly rate; the hours and parts are lines the office adds) */
    priceUnit: text("price_unit").$type<"fixed" | "hour">().notNull().default("fixed"),
    slotMinutes: integer("slot_minutes").notNull(),
    /** the span of the year a visit's day may fall in, "MM-DD" repeating yearly; both null is all year, a "to" before the "from" wraps New Year */
    bookableFrom: text("bookable_from"),
    bookableTo: text("bookable_to"),
    quoteOnly: boolean("quote_only").notNull().default(false),
    /** the labels a visit of this service is checked against, in order. Null: never saved, readers use the default template (`checklistFor`); a saved empty list is no checklist. One list per service, written to every zone band. */
    checklistTemplate: jsonb("checklist_template").$type<string[]>(),
    jobberProductId: text("jobber_product_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("service_org_key_unique").on(t.organizationId, t.key)],
)

/** One person. Holds the card on file, one per customer, charged after each visit. */
export const customer = pgTable(
  "customer",
  {
    id: id(),
    organizationId: orgId(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name"),
    email: text("email"),
    phone: text("phone"),
    leadSource: text("lead_source"),
    jobberClientId: text("jobber_client_id"),
    stripeCustomerId: text("stripe_customer_id"),
    stripePaymentMethodId: text("stripe_payment_method_id"),
    cardBrand: text("card_brand"),
    cardLast4: text("card_last4"),
    cardExpires: text("card_expires"),
    cardFailedAt: ts("card_failed_at"),
    /** the office archived the customer: off the default Customers list until new work brings them back. Nothing is deleted. */
    archivedAt: ts("archived_at"),
    /** "Do not service": a mark for the office, with an optional staff-only reason. It warns and blocks nothing. */
    doNotServiceAt: ts("do_not_service_at"),
    doNotServiceReason: text("do_not_service_reason"),
    /** how the customer asked to be reached: "text", "email" or "both"; null for a customer who was never asked (read as before) */
    contactBy: text("contact_by").$type<"text" | "email" | "both">(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("customer_org_email_idx").on(t.organizationId, t.email),
    index("customer_org_phone_idx").on(t.organizationId, t.phone),
  ],
)

/** The geocode cache: lat/lng are fetched once and never re-fetched. */
export const property = pgTable(
  "property",
  {
    id: id(),
    organizationId: orgId(),
    customerId: text("customer_id").notNull().references(() => customer.id),
    address: text("address").notNull(),
    town: townEnum("town").notNull(),
    lat: real("lat"),
    lng: real("lng"),
    geocodedAt: ts("geocoded_at"),
    /** the yard: filled by the checkout's zones step, the office, or the backfill from the newest pass */
    zones: integer("zones"),
    controller: text("controller"),
    backflowLocation: text("backflow_location"),
    gateCode: text("gate_code"),
    mustBeHome: boolean("must_be_home").notNull().default(false),
    accessNote: text("access_note"),
    contactName: text("contact_name"),
    contactPhone: text("contact_phone"),
    notes: text("notes"),
    jobberPropertyId: text("jobber_property_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("property_customer_idx").on(t.customerId)],
)

/** Append-only: a trigger (migration 0001) rejects UPDATE; the newest row per customer is the current state. */
export const consent = pgTable(
  "consent",
  {
    id: id(),
    organizationId: orgId(),
    customerId: text("customer_id").notNull().references(() => customer.id),
    termsVersion: text("terms_version"),
    termsAcceptedAt: ts("terms_accepted_at"),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    marketingChannels: jsonb("marketing_channels").$type<MarketingChannel[]>().notNull().default(sql`'[]'::jsonb`),
    source: consentSourceEnum("source").notNull(),
    recordedAt: ts("recorded_at").notNull().defaultNow(),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("consent_customer_idx").on(t.customerId, t.recordedAt)],
)

/** The sold work: a Season Pass (a job with a `season`) or a repair, install or other thing booked by the office or the site. Its visits are its stops; its kind and stage are derived, never stored. */
export const job = pgTable(
  "job",
  {
    id: id(),
    organizationId: orgId(),
    customerId: text("customer_id").notNull().references(() => customer.id),
    propertyId: text("property_id").notNull().references(() => property.id),
    source: text("source", { enum: ["checkout", "office", "site", "renewal"] }).notNull(),
    /** what makes a job a Season Pass */
    season: integer("season"),
    /** what makes a job a Season Pass */
    passNumber: text("pass_number"),
    /** what makes a job a Season Pass: the job this pass renews (no foreign key) */
    renewsJobId: text("renews_job_id"),
    /** the id of the pass row this job replaced; an old pass id keeps opening its job (no foreign key: that table is gone) */
    legacyPassId: text("legacy_pass_id"),
    /** the Mountain day the work was sold; empty while a pass is pending or a quote has not been accepted */
    soldOn: day("sold_on"),
    /** the Mountain day a quote was sent and the day it was accepted (the quote step builds on them) */
    quoteSentOn: day("quote_sent_on"),
    quoteAcceptedOn: day("quote_accepted_on"),
    /** the quote this job was made from at approval (no foreign key: like `event`, a purge of a quote never trips on it) */
    quoteId: text("quote_id"),
    createdAt: createdAt(),
    cancelledAt: ts("cancelled_at"),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("job_org_customer_idx").on(t.organizationId, t.customerId),
    uniqueIndex("job_legacy_pass_id_unique").on(t.legacyPassId).where(sql`legacy_pass_id is not null`),
    uniqueIndex("job_org_pass_number_unique").on(t.organizationId, t.passNumber).where(sql`pass_number is not null`),
    index("job_org_season_idx").on(t.organizationId, t.season),
  ],
)

/** One stop on a job: a day, a time, a person, minutes, a state. `job_id` is always set; the price is its lines and the payment is `charge` rows. */
export const visit = pgTable(
  "visit",
  {
    id: id(),
    organizationId: orgId(),
    jobId: text("job_id").notNull().references(() => job.id),
    customerId: text("customer_id").notNull().references(() => customer.id),
    propertyId: text("property_id").notNull().references(() => property.id),
    serviceId: text("service_id").references(() => service.id),
    kind: visitKindEnum("kind").notNull(),
    window: text("window"),
    status: visitStatusEnum("status").notNull().default("unscheduled"),
    preference: timingPreferenceEnum("preference"),
    awaitingPick: boolean("awaiting_pick").notNull().default(false),
    /** who the visit is assigned to */
    personId: text("person_id").references(() => person.id),
    scheduledOn: day("scheduled_on"),
    startTime: text("start_time"),
    /** who chose the start time: `customer` (picked it from the offered slots) or `office` (a person gave it); null when `start_time` is only the stack the day was ordered in, or empty. Never set by the scheduler, and nothing automatic changes a visit that has it. */
    startChosenBy: text("start_chosen_by"),
    /** the database clock at the moment the time was booked; it orders two bookings that raced for one slot */
    startChosenAt: ts("start_chosen_at"),
    /** when On my way was pressed for the visit's present day: the visit is Active from then until it is marked complete. Null before, and cleared when the visit leaves that day (moved, Not complete, canceled, skipped, another person). Staff only. */
    startedAt: ts("started_at"),
    durationMinutes: integer("duration_minutes"),
    /** why the last attempt did not happen (could-not-get-in, no-water, customer-asked-to-wait, other); cleared when the visit is given a day */
    notDoneReason: text("not_done_reason"),
    stopOrder: integer("stop_order"),
    confirmedAt: ts("confirmed_at"),
    exception: jsonb("exception").$type<VisitException>(),
    jobberJobId: text("jobber_job_id"),
    jobberVisitId: text("jobber_visit_id"),
    jobberJobUrl: text("jobber_job_url"),
    jobberInvoiceId: text("jobber_invoice_id"),
    completedOn: day("completed_on"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("visit_job_pass_kind_unique").on(t.jobId, t.kind).where(sql`${t.kind} in ('turn-on', 'inspection', 'blowout')`),
    index("visit_org_scheduled_idx").on(t.organizationId, t.scheduledOn),
    index("visit_person_day_idx").on(t.personId, t.scheduledOn),
    index("visit_jobber_visit_idx").on(t.jobberVisitId),
  ],
)

/** What a job is made of: one row per sold line, copied from the service at sale so a later catalogue edit never rewrites an old job. A pass line names the visit it is invoiced after. */
export const lineItem = pgTable(
  "line_item",
  {
    id: id(),
    organizationId: orgId(),
    jobId: text("job_id").notNull().references(() => job.id),
    serviceId: text("service_id").references(() => service.id),
    visitId: text("visit_id").references(() => visit.id),
    name: text("name").notNull(),
    description: text("description"),
    quantity: integer("quantity").notNull().default(1),
    /** whole dollars */
    unitPrice: integer("unit_price").notNull(),
    taxable: boolean("taxable").notNull().default(false),
    cancelledAt: ts("cancelled_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("line_item_job_idx").on(t.jobId), index("line_item_visit_idx").on(t.visitId)],
)

/**
 * The payment record: one row per dollar movement on a job. A refund is a negative amount pointing at the payment it
 * reverses (`refunds_payment_id`). `job_id` and `customer_id` are nullable in the schema, as migration 0018 left them
 * (it filled every existing row).
 */
export const charge = pgTable(
  "charge",
  {
    id: id(),
    organizationId: orgId(),
    jobId: text("job_id").references(() => job.id),
    customerId: text("customer_id").references(() => customer.id),
    /** null for a payment on the job as a whole (an invoice paid on the pay page) */
    visitId: text("visit_id").references(() => visit.id),
    /** the Mountain day the money arrived */
    paidOn: day("paid_on"),
    /** the payment a refund row reverses (no foreign key: the row is in this table) */
    refundsPaymentId: text("refunds_payment_id"),
    attempt: integer("attempt").notNull().default(1),
    amount: integer("amount").notNull(),
    status: chargeStatusEnum("status").notNull().default("pending"),
    stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
    failureMessage: text("failure_message"),
    receiptUrl: text("receipt_url"),
    /** how the money came: the pass's card on file, a card paid now, a check, Venmo or cash the office recorded, or an invoice */
    method: text("method", { enum: ["card_on_file", "card_now", "check", "venmo", "cash", "bill"] }).notNull().default("card_on_file"),
    /** a check number or a Venmo handle, when the office wrote one down */
    reference: text("reference"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("charge_visit_attempt_unique").on(t.visitId, t.attempt), index("charge_job_idx").on(t.jobId)],
)

/** A line frozen on an invoice: a copy of the job's line at the moment the invoice was sent. */
export interface InvoiceLineRow {
  name: string
  description: string | null
  quantity: number
  /** whole dollars */
  unitPrice: number
  taxable: boolean
  /** the visit the line was invoiced after, when it had one */
  visitId?: string | null
}

/**
 * An invoice ("Send an invoice"): the job's lines frozen as they were, what they came to, the tax on them, and the days it was sent,
 * due and paid. The number is unique per organization (INV-2026-0001). A job has at most one open invoice (not paid, not
 * cancelled). The Jobber mirror's invoices stay in `jobber_invoice`; this table is only the app's own invoices.
 */
export const invoice = pgTable(
  "invoice",
  {
    id: id(),
    organizationId: orgId(),
    jobId: text("job_id").notNull().references(() => job.id),
    customerId: text("customer_id").notNull().references(() => customer.id),
    number: text("number").notNull(),
    lines: jsonb("lines").$type<InvoiceLineRow[]>().notNull(),
    /** whole dollars: the lines added up, before tax */
    amount: integer("amount").notNull(),
    /** whole dollars; 0 while the organization does not collect sales tax */
    tax: integer("tax").notNull().default(0),
    /** whole dollars: `amount` plus `tax`, what is asked for */
    total: integer("total").notNull(),
    /** Mountain calendar days */
    sentOn: day("sent_on").notNull(),
    dueOn: day("due_on").notNull(),
    paidOn: day("paid_on"),
    /** the payment row that settled the invoice (no foreign key: the row is in `charge`) */
    paymentId: text("payment_id"),
    stripeCheckoutSessionId: text("stripe_checkout_session_id"),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    cancelledAt: ts("cancelled_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("invoice_org_number_unique").on(t.organizationId, t.number),
    uniqueIndex("invoice_job_open_unique").on(t.jobId).where(sql`paid_on is null and cancelled_at is null`),
    index("invoice_org_due_idx").on(t.organizationId, t.dueOn),
    index("invoice_job_idx").on(t.jobId),
  ],
)

/**
 * A request: a message from someone who is not yet a customer (the contact form, or the booking form when the service is quoted or no day is open).
 * Held outside Customers, Jobs and the schedule until a person acts. Its state (New, Seen, Archived) is read from `seen_at` and `archived_at`, never stored.
 * `became_job_id`, `became_quote_id` and `customer_id` are plain text with no foreign key, like `event`.
 */
export const request = pgTable(
  "request",
  {
    id: id(),
    organizationId: orgId(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name"),
    phone: text("phone"),
    email: text("email"),
    /** how the person asked to be reached */
    contact: text("contact", { enum: ["text", "email", "both"] }).notNull().default("both"),
    street: text("street"),
    town: text("town"),
    zip: text("zip"),
    /** the catalogue service asked for; empty for a plain question */
    serviceKey: text("service_key"),
    serviceName: text("service_name"),
    /** what they wrote, kept exactly (at most 2,000 characters) */
    words: text("words"),
    source: text("source", { enum: ["booking-quote", "contact-form"] }).notNull(),
    receivedAt: ts("received_at").notNull().defaultNow(),
    seenAt: ts("seen_at"),
    archivedAt: ts("archived_at"),
    archiveReason: text("archive_reason", { enum: ["spam", "question-answered", "not-a-fit", "duplicate", "no-answer"] }),
    becameJobId: text("became_job_id"),
    becameQuoteId: text("became_quote_id"),
    customerId: text("customer_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("request_org_received_idx").on(t.organizationId, t.receivedAt)],
)

/** A file a request carries, in the private Blob store (same shape as `photo`, without a visit). The upload is a later step: the table is empty until then. */
export const requestPhoto = pgTable(
  "request_photo",
  {
    id: text("id").primaryKey().$defaultFn(() => `rphoto_${crypto.randomUUID()}`),
    organizationId: orgId(),
    requestId: text("request_id").notNull().references(() => request.id),
    blobKey: text("blob_key").notNull(),
    contentType: text("content_type").notNull(),
    bytes: integer("bytes").notNull(),
    addedBy: text("added_by").notNull(),
    createdAt: createdAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [index("request_photo_request_idx").on(t.organizationId, t.requestId), uniqueIndex("request_photo_blob_key_unique").on(t.blobKey)],
)

/** A line on a quote: a copy of a service line, editable while the quote is a Draft and frozen when it is sent (as `InvoiceLineRow`). */
export interface QuoteLineRow {
  name: string
  description: string | null
  quantity: number
  /** whole dollars */
  unitPrice: number
  taxable: boolean
  /** the catalogue service the line is for, when it has one (copied onto the job's line at approval) */
  serviceKey?: string | null
}

/**
 * A quote (docs/plans/2026-12-08-requests-and-quotes-data-model.md): its own record with a number (Q-2026-0007, unique per organization), its lines and what they come to.
 * A job is made only when the customer approves it. The state (Draft, Sent, Approved, Declined, Replaced, Archived) is read from the dates and ids, never stored.
 * Deposits are a later step: there is no deposit column yet.
 */
export const quote = pgTable(
  "quote",
  {
    id: id(),
    organizationId: orgId(),
    customerId: text("customer_id").notNull().references(() => customer.id),
    propertyId: text("property_id").notNull().references(() => property.id),
    number: text("number").notNull(),
    /** the request it came from; none for a quote made by hand (no foreign key) */
    requestId: text("request_id"),
    /** the job made at approval; set at the start only for a quote made from a job that already existed (`quotes.createFromJob`) (no foreign key) */
    jobId: text("job_id"),
    /** the email of the person who made it (the tech-scope rule reads it) */
    createdBy: text("created_by").notNull(),
    serviceName: text("service_name").notNull(),
    /** what the customer asked, copied from the request */
    words: text("words"),
    lines: jsonb("lines").$type<QuoteLineRow[]>().notNull().default(sql`'[]'::jsonb`),
    /** whole dollars: the lines added up, before tax (a Draft is read from its lines; sending fixes the three) */
    amount: integer("amount").notNull().default(0),
    tax: integer("tax").notNull().default(0),
    total: integer("total").notNull().default(0),
    /** Mountain calendar days */
    createdOn: day("created_on").notNull(),
    sentOn: day("sent_on"),
    sentVia: text("sent_via", { enum: ["text", "email", "both", "none"] }),
    decidedOn: day("decided_on"),
    outcome: text("outcome", { enum: ["approved", "declined"] }),
    /** `customer` or the email of the person who marked it */
    decidedBy: text("decided_by"),
    replacedByQuoteId: text("replaced_by_quote_id"),
    replacesQuoteId: text("replaces_quote_id"),
    archivedAt: ts("archived_at"),
    archiveReason: text("archive_reason", { enum: ["no-answer", "not-a-fit", "duplicate", "spam", "question-answered"] }),
    /** the deposit in whole dollars; null for none. A Draft holds what was typed (dollars here, or a percent beside it and nothing here); sending fixes it as dollars */
    depositAmount: integer("deposit_amount"),
    /** the percent the deposit was typed as, kept for display once the dollars are fixed; null when it was typed as dollars */
    depositPercent: doublePrecision("deposit_percent"),
    /** the payment row that paid the deposit (no foreign key: the row is in `charge`) */
    depositPaymentId: text("deposit_payment_id"),
    /** the Checkout Session the customer was last handed for the deposit, and the payment intent that paid it (as on `invoice`) */
    stripeCheckoutSessionId: text("stripe_checkout_session_id"),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("quote_org_number_unique").on(t.organizationId, t.number),
    index("quote_org_customer_idx").on(t.organizationId, t.customerId),
    index("quote_request_idx").on(t.requestId),
  ],
)

/**
 * Every change and every note: one row, about a record, with a name on it.
 * No foreign keys: `about_id` points at six tables, and `customer_id`, `job_id` and `visit_id` are plain text so a purge never trips on them.
 */
export const event = pgTable(
  "event",
  {
    id: text("id").primaryKey().$defaultFn(() => `evt_${crypto.randomUUID()}`),
    organizationId: orgId(),
    /** customer, property, job, visit, payment or invoice */
    about: text("about").notNull(),
    aboutId: text("about_id").notNull(),
    customerId: text("customer_id"),
    jobId: text("job_id"),
    visitId: text("visit_id"),
    /** `record.verb`, from `src/lib/events/kinds.ts` */
    kind: text("kind").notNull(),
    detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    /** the signed-in person's email, `customer`, `system` or `api` */
    who: text("who").notNull(),
    at: ts("at").notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("event_about_idx").on(t.organizationId, t.about, t.aboutId, t.at),
    index("event_customer_idx").on(t.organizationId, t.customerId, t.at),
    index("event_job_idx").on(t.organizationId, t.jobId, t.at),
    index("event_visit_idx").on(t.organizationId, t.visitId, t.at),
  ],
)

/**
 * A photo on a visit (docs/DATA_MODEL.md, photo): the file lives in the private Vercel Blob store under `blob_key`, never at a public address, and is read
 * only through `/api/photos/<id>`, which checks who is asking. A soft delete sets `deleted_at`; the file is removed from the store at the same time.
 */
/** One item of one visit's checklist: a frozen copy of the service's template made the first time the checklist is opened or at Mark complete; never deleted, never shown to the customer. */
export const checklistItem = pgTable(
  "checklist_item",
  {
    id: text("id").primaryKey().$defaultFn(() => `chk_${crypto.randomUUID()}`),
    organizationId: orgId(),
    visitId: text("visit_id").notNull().references(() => visit.id),
    label: text("label").notNull(),
    position: integer("position").notNull(),
    done: boolean("done").notNull().default(false),
    doneBy: text("done_by").references(() => person.id),
    doneAt: ts("done_at"),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("checklist_item_visit_position_unique").on(t.visitId, t.position),
    index("checklist_item_visit_idx").on(t.visitId),
  ],
)

/**
 * The short link in a customer's text: `/l/<id>` sends the browser on to `target`, one of our own signed pages (a visit, an invoice's pay page, a quote). The code is a
 * bearer link, as the token inside the target is. `target` is always a path on this site ("/account/visits/v1?t=..."), never a whole address, so a code can never send anyone elsewhere.
 */
export const shortLink = pgTable(
  "short_link",
  {
    /** the code: 8 characters from `CODE_ALPHABET` (src/lib/messaging/short-link.ts) */
    id: text("id").primaryKey(),
    organizationId: orgId(),
    target: text("target").notNull(),
    createdAt: createdAt(),
    /** when the token in the target ends; null for one that does not (a pay or quote link) */
    expiresAt: ts("expires_at"),
  },
  (t) => [index("short_link_org_target_idx").on(t.organizationId, t.target)],
)

/**
 * What Jev, the scheduling helper, would have chosen beside what our own rule chose (docs/JEV.md, "The log"): one row per New job question and one per Unscheduled visit asked about.
 * Staff only, written in both `shadow` and `on`. It holds times, people and record ids and no words of a customer. The ids are plain text with no foreign key, so a log row never
 * stops a record from being deleted. What the person then chose is not stored: the report reads it from the visit.
 */
export const jevSuggestion = pgTable(
  "jev_suggestion",
  {
    id: text("id").primaryKey().$defaultFn(() => `jevs_${crypto.randomUUID()}`),
    organizationId: orgId(),
    /** the rows of one question to the model share it */
    runId: text("run_id").notNull(),
    /** `time` (New job) or `day` (an Unscheduled visit) */
    question: text("question").notNull(),
    /** `shadow` (nothing was shown) or `on` */
    mode: text("mode").notNull(),
    model: text("model").notNull(),
    visitId: text("visit_id"),
    propertyId: text("property_id"),
    serviceKey: text("service_key"),
    town: text("town"),
    /** false when the model gave no usable answer (slow, down, at its cap, malformed) */
    answered: boolean("answered").notNull(),
    /** our rule's own choice; empty when the run never read it */
    ruleDay: day("rule_day"),
    ruleStart: text("rule_start"),
    rulePersonId: text("rule_person_id"),
    ruleAdded: integer("rule_added"),
    /** Jev's choice, only when it is another time than the rule's and passed every check */
    jevDay: day("jev_day"),
    jevStart: text("jev_start"),
    jevPersonId: text("jev_person_id"),
    jevAdded: integer("jev_added"),
    /** how long the whole question took */
    ms: integer("ms").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("jev_suggestion_org_created_idx").on(t.organizationId, t.createdAt)],
)

/**
 * A person's time off (docs/plans/2026-11-25-scheduler-design.md, 6.1): whole days when `start_time` and `end_time` are null, a span of hours on each
 * day from `from_day` to `to_day` when both are set. Nothing is offered or booked into it. A soft delete (`removed_at`): the row stays.
 */
export const timeOff = pgTable(
  "time_off",
  {
    id: text("id").primaryKey().$defaultFn(() => `off_${crypto.randomUUID()}`),
    organizationId: orgId(),
    personId: text("person_id").notNull().references(() => person.id),
    fromDay: day("from_day").notNull(),
    /** equals `from_day` for one day */
    toDay: day("to_day").notNull(),
    /** "HH:MM", Mountain; both null for whole days */
    startTime: text("start_time"),
    endTime: text("end_time"),
    /** staff only, at most 140 characters */
    note: text("note"),
    /** the signed-in email, or the key's name */
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    removedAt: ts("removed_at"),
    /** "approved" is time off; "pending" is a tech's request nobody has answered and "declined" one refused. Only approved time blocks the Schedule. */
    status: text("status", { enum: ["pending", "approved", "declined"] }).notNull().default("approved"),
    /** the days of one Add or one request share it; null on rows older than requests */
    requestId: text("request_id"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    /** the line an admin gave with Decline, at most 140 characters */
    declineNote: text("decline_note"),
  },
  (t) => [index("time_off_person_day_idx").on(t.organizationId, t.personId, t.fromDay)],
)

/**
 * The Mapbox usage counter (docs/plans/2026-11-25-scheduler-design.md 6.6): one row per organization, product and Mountain month. `used` is added to by one
 * atomic reserve before a call, never past `stop_at` (80 percent of the free allowance). Nothing from Mapbox itself is stored.
 */
export const providerUsage = pgTable(
  "provider_usage",
  {
    id: id(),
    organizationId: orgId(),
    /** `mapbox-matrix` (elements) */
    product: text("product").notNull(),
    /** "YYYY-MM", Mountain */
    month: text("month").notNull(),
    used: integer("used").notNull().default(0),
    stopAt: integer("stop_at").notNull(),
    /** set when a reserve is first refused; the Home row's cue */
    pausedAt: ts("paused_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("provider_usage_org_product_month_unique").on(t.organizationId, t.product, t.month)],
)

export const photo = pgTable(
  "photo",
  {
    id: text("id").primaryKey().$defaultFn(() => `photo_${crypto.randomUUID()}`),
    organizationId: orgId(),
    visitId: text("visit_id").notNull().references(() => visit.id),
    jobId: text("job_id").notNull().references(() => job.id),
    customerId: text("customer_id").notNull().references(() => customer.id),
    /** the pathname in the private store, `photos/<visit id>/<name>-<random>` */
    blobKey: text("blob_key").notNull(),
    contentType: text("content_type").notNull(),
    bytes: integer("bytes").notNull(),
    /** who added it, as `event.who` is: the signed-in person's email, `customer`, or a person id */
    addedBy: text("added_by").notNull(),
    /** a customer's own photo is always theirs to see (true); a staff photo is shown to the customer only when this is true and the visit is Done */
    shownToCustomer: boolean("shown_to_customer").notNull().default(false),
    /** the checklist item this photo was taken for; null for an ordinary visit photo */
    checklistItemId: text("checklist_item_id").references(() => checklistItem.id),
    createdAt: createdAt(),
    deletedAt: ts("deleted_at"),
  },
  (t) => [
    index("photo_visit_idx").on(t.organizationId, t.visitId, t.createdAt),
    index("photo_job_idx").on(t.organizationId, t.jobId, t.createdAt),
    uniqueIndex("photo_blob_key_unique").on(t.blobKey),
  ],
)

export const scheduleRun = pgTable(
  "schedule_run",
  {
    id: id(),
    organizationId: orgId(),
    season: integer("season").notNull(),
    window: text("window").notNull(),
    /** when the run happened; Schedule applies its own result, so there is no second step to record */
    ranAt: ts("ran_at").notNull().defaultNow(),
    /** the email of the person who pressed Schedule, or `system` for the daily run */
    ranBy: text("ran_by").notNull().default("system"),
    counts: jsonb("counts").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("schedule_run_org_idx").on(t.organizationId, t.season)],
)

/** Every message is outbound (Hannah, 2026-11-13); `direction` stays so two-way can return without a migration. */
export const messageLog = pgTable(
  "message_log",
  {
    id: id(),
    organizationId: orgId(),
    customerId: text("customer_id").notNull().references(() => customer.id),
    visitId: text("visit_id").references(() => visit.id),
    direction: text("direction").notNull().default("out"),
    channel: messageChannelEnum("channel").notNull(),
    kind: text("kind").notNull(),
    key: text("key").notNull(),
    to: text("to").notNull(),
    subject: text("subject"),
    body: text("body").notNull(),
    /** the arguments the template renders from (the HTML email is built from these at send time, so a pass image link is signed when it goes out) */
    data: jsonb("data").$type<Record<string, unknown>>(),
    status: messageStatusEnum("status").notNull().default("queued"),
    providerId: text("provider_id"),
    error: text("error"),
    /** Twilio's last delivery report for a text (queued, sending, sent, delivered, undelivered, failed); null until one arrives, and always null for an email */
    deliveryStatus: text("delivery_status"),
    /** Twilio's error code on an undelivered or failed report ("30007"), null otherwise */
    deliveryError: text("delivery_error"),
    sentAt: ts("sent_at"),
    /** the signed-in person's email who typed an office text (kind `note`); null for every automatic message and for rows from before two-way texting */
    sentBy: text("sent_by"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("message_log_kind_customer_key_unique").on(t.kind, t.customerId, t.key), index("message_log_provider_id_idx").on(t.providerId)],
)

/**
 * A start time held for a few minutes while someone finishes booking (docs/plans/2026-12-03-exact-time-backend-changes.md item 9). While a hold has not expired
 * the slot is busy time for everyone except its holder. A hold expires on its own (it is read as gone once `expires_at` has passed; no job removes it), is used up
 * when the booking is saved, and is never a visit. One row per person, day and start, so two callers cannot hold the same slot.
 */
export const slotHold = pgTable(
  "slot_hold",
  {
    id: text("id").primaryKey().$defaultFn(() => `hold_${crypto.randomUUID()}`),
    organizationId: orgId(),
    personId: text("person_id").notNull().references(() => person.id),
    day: day("day").notNull(),
    /** "HH:MM", Mountain */
    startTime: text("start_time").notNull(),
    minutes: integer("minutes").notNull(),
    /** who holds it: the signed-in customer, the checkout's client address, or the key's id */
    holder: text("holder").notNull(),
    /** the holder's own name for the one booking this slot belongs to; a second call with the same key renews the hold */
    bookingKey: text("booking_key").notNull(),
    /** the visit kind the slot is for, to read the right service length back */
    kind: text("kind").notNull(),
    expiresAt: ts("expires_at").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("slot_hold_slot_unique").on(t.organizationId, t.personId, t.day, t.startTime),
    index("slot_hold_holder_idx").on(t.organizationId, t.holder, t.bookingKey),
  ],
)

/**
 * A text a customer (or anyone) sent to the company number (docs/DATA_MODEL.md, inbound_message). Kept apart from `message_log`, which is
 * one row per message we sent and needs a customer: an unknown number has none. One row per Twilio message sid, so a repeated webhook stores nothing twice.
 * The conversation is the customer, or the phone when no customer has that number. Read state is shared by the whole team.
 */
export const inboundMessage = pgTable(
  "inbound_message",
  {
    id: text("id").primaryKey().$defaultFn(() => `in_${crypto.randomUUID()}`),
    organizationId: orgId(),
    /** the customer whose phone it came from; null for a number no customer has */
    customerId: text("customer_id").references(() => customer.id),
    /** the sender's number as E.164 when it is a US number, else as Twilio sent it */
    fromPhone: text("from_phone").notNull(),
    body: text("body").notNull(),
    /** Twilio's MessageSid */
    twilioSid: text("twilio_sid").notNull(),
    /** how many pictures came with it (the pictures themselves are not kept yet) */
    mediaCount: integer("media_count").notNull().default(0),
    /** more than one customer had this number and the text was given to the most recently active one */
    ambiguous: boolean("ambiguous").notNull().default(false),
    /** `stop` or `start` when the whole text was an opt-out or opt-in word; null for any other text */
    keyword: text("keyword"),
    receivedAt: ts("received_at").notNull().defaultNow(),
    /** when a team member opened the conversation; null while nobody has (a STOP or START too, since Dec 23 2026; before that it was stored already read) */
    readAt: ts("read_at"),
    /** who opened it: the person's email, or `system` on an opt-out word from before Dec 23 2026 */
    readBy: text("read_by"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("inbound_message_sid_unique").on(t.organizationId, t.twilioSid),
    index("inbound_message_customer_idx").on(t.organizationId, t.customerId, t.receivedAt),
    index("inbound_message_phone_idx").on(t.organizationId, t.fromPhone, t.receivedAt),
  ],
)

export const apiKey = pgTable(
  "api_key",
  {
    id: id(),
    organizationId: orgId(),
    name: text("name").notNull(),
    prefix: text("prefix").notNull(),
    hash: text("hash").notNull().unique(),
    scopes: jsonb("scopes").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdBy: text("created_by"),
    lastUsedAt: ts("last_used_at"),
    revokedAt: ts("revoked_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("api_key_org_idx").on(t.organizationId)],
)

export const apiCall = pgTable(
  "api_call",
  {
    id: id(),
    organizationId: orgId(),
    principalKind: principalKindEnum("principal_kind").notNull(),
    principalId: text("principal_id").notNull(),
    method: text("method").notNull(),
    path: text("path").notNull(),
    status: integer("status").notNull(),
    durationMs: integer("duration_ms"),
    idempotencyKey: text("idempotency_key"),
    at: ts("at").notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("api_call_org_at_idx").on(t.organizationId, t.at)],
)

export const idempotency = pgTable(
  "idempotency",
  {
    id: id(),
    organizationId: orgId(),
    key: text("key").notNull(),
    principalId: text("principal_id").notNull(),
    requestHash: text("request_hash").notNull(),
    response: jsonb("response"),
    at: ts("at").notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("idempotency_org_key_unique").on(t.organizationId, t.key)],
)

export const webhookEndpoint = pgTable("webhook_endpoint", {
  id: id(),
  organizationId: orgId(),
  url: text("url").notNull(),
  secret: text("secret").notNull(),
  events: jsonb("events").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const outboundEvent = pgTable("outbound_event", {
  id: id(),
  organizationId: orgId(),
  endpointId: text("endpoint_id").notNull().references(() => webhookEndpoint.id),
  event: text("event").notNull(),
  payload: jsonb("payload").notNull(),
  attempts: integer("attempts").notNull().default(0),
  deliveredAt: ts("delivered_at"),
  error: text("error"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const jobberToken = pgTable("jobber_token", {
  id: id(),
  organizationId: orgId(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const syncRun = pgTable("sync_run", {
  id: id(),
  organizationId: orgId(),
  kind: text("kind").notNull(),
  startedAt: ts("started_at").notNull().defaultNow(),
  finishedAt: ts("finished_at"),
  status: text("status", { enum: ["running", "ok", "failed"] }).notNull().default("running"),
  counts: jsonb("counts").$type<Record<string, number>>().notNull().default(sql`'{}'::jsonb`),
  error: text("error"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

/** The claimed queue: a webhook inserts, a drain claims with one atomic UPDATE ... RETURNING. */
export const queueItem = pgTable(
  "queue_item",
  {
    id: id(),
    organizationId: orgId(),
    kind: queueKindEnum("kind").notNull(),
    key: text("key").notNull(),
    payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
    status: text("status", { enum: ["pending", "claimed", "done", "failed"] }).notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    runAfter: ts("run_after").notNull().defaultNow(),
    claimedAt: ts("claimed_at"),
    doneAt: ts("done_at"),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("queue_item_kind_key_unique").on(t.kind, t.key),
    index("queue_item_drain_idx").on(t.status, t.runAfter),
  ],
)

// The read-only Jobber mirror. Ids are Jobber's own.
export const jobberClient = pgTable("jobber_client", {
  id: text("id").primaryKey(),
  organizationId: orgId(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  email: text("email"),
  phone: text("phone"),
  town: townEnum("town"),
  jobberUrl: text("jobber_url"),
  syncedAt: ts("synced_at").notNull().defaultNow(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const jobberJob = pgTable("jobber_job", {
  id: text("id").primaryKey(),
  organizationId: orgId(),
  clientId: text("client_id"),
  title: text("title"),
  status: text("status"),
  hasVisit: boolean("has_visit").notNull().default(false),
  total: integer("total"),
  jobberUrl: text("jobber_url"),
  syncedAt: ts("synced_at").notNull().defaultNow(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const jobberVisit = pgTable(
  "jobber_visit",
  {
    id: text("id").primaryKey(),
    organizationId: orgId(),
    jobId: text("job_id"),
    clientId: text("client_id"),
    title: text("title"),
    kind: visitKindEnum("kind"),
    town: townEnum("town"),
    startAt: ts("start_at"),
    endAt: ts("end_at"),
    assignedUserId: text("assigned_user_id"),
    isBlock: boolean("is_block").notNull().default(false),
    completedAt: ts("completed_at"),
    jobberUrl: text("jobber_url"),
    syncedAt: ts("synced_at").notNull().defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("jobber_visit_org_start_idx").on(t.organizationId, t.startAt)],
)

export const jobberQuote = pgTable("jobber_quote", {
  id: text("id").primaryKey(),
  organizationId: orgId(),
  clientId: text("client_id"),
  clientName: text("client_name"),
  town: townEnum("town"),
  total: integer("total"),
  sentAt: ts("sent_at"),
  status: quoteStatusEnum("status"),
  jobberUrl: text("jobber_url"),
  syncedAt: ts("synced_at").notNull().defaultNow(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const jobberInvoice = pgTable("jobber_invoice", {
  id: text("id").primaryKey(),
  organizationId: orgId(),
  clientId: text("client_id"),
  clientName: text("client_name"),
  total: integer("total"),
  issuedAt: ts("issued_at"),
  dueAt: ts("due_at"),
  status: invoiceStatusEnum("status"),
  jobberUrl: text("jobber_url"),
  syncedAt: ts("synced_at").notNull().defaultNow(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

// Auth.js tables (Phase 4 supplies a small adapter that fills organization_id).
export const authUser = pgTable("auth_user", {
  id: id(),
  organizationId: orgId(),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: ts("email_verified"),
  image: text("image"),
  role: text("role", { enum: ["admin", "customer"] }).notNull().default("customer"),
  customerId: text("customer_id").references(() => customer.id),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const authAccount = pgTable(
  "auth_account",
  {
    organizationId: orgId(),
    userId: text("user_id").notNull().references(() => authUser.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refreshToken: text("refresh_token"),
    accessToken: text("access_token"),
    expiresAt: integer("expires_at"),
    tokenType: text("token_type"),
    scope: text("scope"),
    idToken: text("id_token"),
    sessionState: text("session_state"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
)

export const authSession = pgTable("auth_session", {
  organizationId: orgId(),
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id").notNull().references(() => authUser.id, { onDelete: "cascade" }),
  expires: ts("expires").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const authVerificationToken = pgTable(
  "auth_verification_token",
  {
    organizationId: orgId(),
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: ts("expires").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
)

/** A free-form line for Home: something a person should look at once (a new Season Pass), unique on kind and key so a repeat adds nothing. `resolvedAt` takes it off Home. */
export const adminAlert = pgTable(
  "admin_alert",
  {
    id: id(),
    organizationId: orgId(),
    kind: text("kind").notNull(),
    key: text("key").notNull(),
    /** the job the alert is about; no foreign key, so a purge of an unpaid pass never trips on it */
    jobId: text("job_id"),
    message: text("message").notNull(),
    resolvedAt: ts("resolved_at"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [unique("admin_alert_kind_key_unique").on(t.organizationId, t.kind, t.key)],
)

export type ConsentRow = typeof consent.$inferSelect
