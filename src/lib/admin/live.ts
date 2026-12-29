import "server-only"
import { and, asc, eq, isNotNull, isNull, or, sql } from "drizzle-orm"
import { composedRead, readWithin } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { areasList } from "@/api/v1/areas/handlers"
import { allCustomers, customersList, gateYard } from "@/api/v1/customers/handlers"
import { payLinkOf } from "@/api/v1/invoices/queries"
import { loadEvents } from "@/api/v1/events/queries"
import { loadAdminPhotos } from "@/api/v1/photos/access"
import { photosConfigured } from "@/lib/photos/store"
import { textsPaused } from "@/lib/messaging/paused"
import { textingPhone } from "@/lib/settings/server/texting-phone"
import { numberBlocked } from "./undelivered"
import { windowTold } from "@/lib/portal/window-told"
import { allMessages, messagesList } from "@/api/v1/messages/handlers"
import { allPasses, passesList } from "@/api/v1/passes/handlers"
import { allSettingsChanges, settingsChangesList, settingsGet } from "@/api/v1/settings/handlers"
import { timeOffRequestOf } from "./time-off-request-of"
import { scheduleTimeOffList, scheduleTimeOffRequests } from "@/api/v1/schedule/time-off"
import { servicesList } from "@/api/v1/services/handlers"
import { dayOf } from "./calendar"
import { TIME_ZONE } from "./format"
import { addDays } from "./calendar"
import { peopleList, type PersonOut } from "@/api/v1/people/handlers"
import { allVisits, visitsList } from "@/api/v1/visits/handlers"
import { today as todayOf } from "@/api/v1/shared"
import * as s from "@/db/schema"
import { loadBlocks } from "@/lib/jobber-feed"
import { closedDaysBetween, closedDatesOf } from "@/lib/settings/scheduling"
import { blocksOfTimeOff } from "@/lib/scheduling/time-off"
import { loadJobKinds } from "@/lib/jobs/kind-load"
import { ctxFromSession } from "./api-ctx"
import { canSeeContact, canSeeYard } from "@/api/v1/shared"
import { sees, seesRow, type VisibleScope } from "@/lib/auth/visible-visits"
import { failedChargeVisits, shapeAdminData, type ApiCustomer, type ApiMessage, type ApiPass, type ApiVisit } from "./shape"
import type { AdminData, Person, ServiceItem, Town } from "./types"

/** The API's person as the screens hold it: a null field is left out. */
const personFromApi = (p: PersonOut): Person => ({
  id: p.id, name: p.name, initials: p.initials, role: p.role, workingDays: p.workingDays, capacityByKind: p.capacityByKind,
  ...(p.email ? { email: p.email } : {}), ...(p.phone ? { phone: p.phone } : {}), ...(p.truck ? { truck: p.truck } : {}), ...(p.jobberUserId ? { jobberUserId: p.jobberUserId } : {}),
  ...(p.seasonStart ? { seasonStart: p.seasonStart } : {}), ...(p.seasonEnd ? { seasonEnd: p.seasonEnd } : {}),
  ...(p.hoursStart ? { hoursStart: p.hoursStart } : {}), ...(p.hoursEnd ? { hoursEnd: p.hoursEnd } : {}),
  ...(p.startAddress ? { startAddress: p.startAddress, startPointFound: p.startPointFound === true } : {}),
  ...(p.hasCalendarFeed ? { hasCalendarFeed: true } : {}),
})
/** How many of the organization's newest events the panels' stories are built from (decision 8 of the step 5 plan). */
const EVENT_LOAD = 5000

/** A whole list as its list handler's own output schema leaves it (so a field the schema does not name never reaches a screen), with no page. */
const whole = <T>(handler: { output: { parse: (value: unknown) => unknown } }, data: unknown[]): T[] => (handler.output.parse({ data, next_cursor: null }) as { data: T[] }).data

const serviceItem = (r: { id: string; taxable: boolean; active: boolean; bookable: boolean; key: string; name: string; description: string | null; kind: string; minZones: number | null; maxZones: number | null; includedZones: number | null; price: number | null; extraZonePrice: number | null; priceUnit: "fixed" | "hour"; slotMinutes: number; quoteOnly: boolean; bookableFrom: string | null; bookableTo: string | null; checklist: string[] }): ServiceItem => ({
  id: r.id, taxable: r.taxable, active: r.active, bookable: r.bookable, key: r.key, name: r.name, description: r.description, kind: r.kind, priceUnit: r.priceUnit, slotMinutes: r.slotMinutes, quoteOnly: r.quoteOnly, bookableFrom: r.bookableFrom, bookableTo: r.bookableTo, checklist: r.checklist,
  ...(r.minZones !== null ? { minZones: r.minZones } : {}), ...(r.maxZones !== null ? { maxZones: r.maxZones } : {}), ...(r.includedZones !== null ? { includedZones: r.includedZones } : {}),
  ...(r.price !== null ? { price: r.price } : {}), ...(r.extraZonePrice !== null ? { extraZonePrice: r.extraZonePrice } : {}),
})

/**
 * `AdminData` from the database, composed from the API's own handlers (so the caller's scopes and a tech's narrowing apply, and what a
 * handler's schema does not name never reaches a screen) plus direct reads of the Jobber mirror and the append-only consent table,
 * which have no handler. Needs a principal with the read scope.
 *
 * It is ONE composed read (`composedRead`): the caller is admitted once, a tech's scope is read once, and one `api_call` row says who
 * loaded the admin's data (it was one row per handler call and per page of a list; nothing but the API keys' rate limit reads that table).
 * Every read below is independent of the others and runs at once; a list is read whole, in one pass, by its list handler's own loader
 * (`allCustomers`, `allVisits`, `allPasses`, `allMessages`, `allSettingsChanges`: the same rows and shaping as the paged handler), so the
 * number of round trips does not grow with the number of rows. Each list is its newest `WHOLE_LIST_CAP` (10,000) rows, which is what the
 * paged walk reached; the events are the newest 5,000 and the photos the newest 3,000, as before.
 */
export async function getLiveAdminData(given: Ctx): Promise<AdminData> {
  return composedRead(given, "/admin/data", loadAdminData)
}

/**
 * The reads, for the caller as they are today (a demoted admin is narrowed like any tech, a person out of service was refused before this ran).
 * A tech sees only their own visits and what belongs to them (`src/api/v1/visible.ts`): the list loaders narrow themselves, and the direct
 * reads below are narrowed with the same `scope`. It is null for everyone else, who read the whole organization.
 */
async function loadAdminData(ctx: Ctx, scope: VisibleScope | null): Promise<AdminData> {
  const org = ctx.organizationId
  const office = scope === null
  const db = ctx.db
  const contact = canSeeContact(ctx)
  // the visits, then which of them have had their window told (the day-before text for their present day), so Move knows a time is booked
  const visitsAndTold = async () => {
    const visits = whole<ApiVisit>(visitsList, await allVisits(ctx))
    return { visits, told: await windowTold(db, org, visits.map((v) => ({ id: v.id, scheduledOn: v.scheduledOn }))) }
  }
  // the jobs the caller sees, then each one's derived kind
  const jobsAndKinds = async () => {
    const all = await db.select({ id: s.job.id, customerId: s.job.customerId, propertyId: s.job.propertyId, season: s.job.season, soldOn: s.job.soldOn, quoteSentOn: s.job.quoteSentOn, quoteAcceptedOn: s.job.quoteAcceptedOn, cancelledAt: s.job.cancelledAt, legacyPassId: s.job.legacyPassId, renewsJobId: s.job.renewsJobId, source: s.job.source, passNumber: s.job.passNumber, createdAt: s.job.createdAt }).from(s.job).where(eq(s.job.organizationId, org))
    const jobRows = all.filter((j) => sees(scope, "job", j.id))
    return { jobRows, kinds: await loadJobKinds(db, org, jobRows) }
  }
  const [
    customers, { visits, told }, passes, messages, people, areas, settings, changes, serviceRows, timeOffRows, requestRows,
    allConsents, allLinks, allClients, allMirrorVisits, allMirrorJobs, allQuotes, allMirrorInvoices, allProblems, blocks, synced, allAlerts, allCharges, allDismissed, { jobRows, kinds }, allLineRows, allPropertyRows, allBillRows, events, photos,
  ] = await Promise.all([
    allCustomers(ctx).then((rows) => whole<ApiCustomer>(customersList, rows)),
    visitsAndTold(),
    allPasses(ctx).then((rows) => whole<ApiPass>(passesList, rows)),
    allMessages(ctx).then((rows) => whole<ApiMessage>(messagesList, rows)),
    readWithin(ctx, peopleList, { active: "true" }),
    readWithin(ctx, areasList, {}),
    readWithin(ctx, settingsGet, {}),
    // the settings change log is the office's (it names who changed what): a tech reads none of it
    office ? allSettingsChanges(ctx).then((rows) => whole<{ id: string; at: string; who: string; field: string; from: string; to: string }>(settingsChangesList, rows)) : [],
    readWithin(ctx, servicesList, {}),
    // time off from a week ago on (the Schedule draws it, Settings, People lists it); a tech is given only their own
    readWithin(ctx, scheduleTimeOffList, { from: dayOf(new Date(ctx.now.getTime() - 7 * 86_400_000).toISOString(), TIME_ZONE) }),
    readWithin(ctx, scheduleTimeOffRequests, { from: todayOf(ctx) }),
    db.select({ customerId: s.consent.customerId, termsAcceptedAt: s.consent.termsAcceptedAt, termsVersion: s.consent.termsVersion, marketingOptIn: s.consent.marketingOptIn, marketingChannels: s.consent.marketingChannels, source: s.consent.source, recordedAt: s.consent.recordedAt }).from(s.consent).where(eq(s.consent.organizationId, org)),
    db.select({ id: s.customer.id, jobberClientId: s.customer.jobberClientId }).from(s.customer).where(and(eq(s.customer.organizationId, org), isNotNull(s.customer.jobberClientId))),
    db.select({ id: s.jobberClient.id, firstName: s.jobberClient.firstName, lastName: s.jobberClient.lastName, email: s.jobberClient.email, phone: s.jobberClient.phone, town: s.jobberClient.town, jobberUrl: s.jobberClient.jobberUrl }).from(s.jobberClient).where(eq(s.jobberClient.organizationId, org)),
    db.select({ id: s.jobberVisit.id, clientId: s.jobberVisit.clientId, kind: s.jobberVisit.kind, town: s.jobberVisit.town, startAt: s.jobberVisit.startAt, completedAt: s.jobberVisit.completedAt, jobberUrl: s.jobberVisit.jobberUrl }).from(s.jobberVisit).where(and(eq(s.jobberVisit.organizationId, org), eq(s.jobberVisit.isBlock, false))),
    db.select({ id: s.jobberJob.id, clientId: s.jobberJob.clientId, jobberUrl: s.jobberJob.jobberUrl }).from(s.jobberJob).where(and(eq(s.jobberJob.organizationId, org), eq(s.jobberJob.hasVisit, false), eq(s.jobberJob.status, "open"))),
    db.select().from(s.jobberQuote).where(eq(s.jobberQuote.organizationId, org)),
    db.select().from(s.jobberInvoice).where(eq(s.jobberInvoice.organizationId, org)),
    db.select({ id: s.queueItem.id, kind: s.queueItem.kind, lastError: s.queueItem.lastError, updatedAt: s.queueItem.updatedAt, status: s.queueItem.status }).from(s.queueItem).where(and(eq(s.queueItem.organizationId, org), isNotNull(s.queueItem.lastError), or(eq(s.queueItem.status, "pending"), eq(s.queueItem.status, "failed")))),
    loadBlocks(db, org, new Date(ctx.now.getTime() - 7 * 86_400_000)),
    db.select({ at: sql<Date | null>`max(${s.jobberClient.syncedAt})` }).from(s.jobberClient).where(eq(s.jobberClient.organizationId, org)),
    db.select({ kind: s.adminAlert.kind, key: s.adminAlert.key, passId: s.adminAlert.jobId, message: s.adminAlert.message, createdAt: s.adminAlert.createdAt }).from(s.adminAlert).where(and(eq(s.adminAlert.organizationId, org), isNull(s.adminAlert.resolvedAt))),
    // every payment row of the organization, oldest first: the money words, the month totals and the owed rows are read from these
    db.select({ id: s.charge.id, jobId: s.charge.jobId, visitId: s.charge.visitId, amount: s.charge.amount, method: s.charge.method, status: s.charge.status, paidOn: s.charge.paidOn, refundsPaymentId: s.charge.refundsPaymentId, reference: s.charge.reference, attempt: s.charge.attempt, createdAt: s.charge.createdAt })
      .from(s.charge).where(eq(s.charge.organizationId, org)).orderBy(asc(s.charge.createdAt), asc(s.charge.id)),
    db.select({ kind: s.adminAlert.kind, key: s.adminAlert.key }).from(s.adminAlert).where(and(eq(s.adminAlert.organizationId, org), isNotNull(s.adminAlert.resolvedAt))),
    jobsAndKinds(),
    db.select({ id: s.lineItem.id, jobId: s.lineItem.jobId, visitId: s.lineItem.visitId, name: s.lineItem.name, description: s.lineItem.description, quantity: s.lineItem.quantity, unitPrice: s.lineItem.unitPrice, taxable: s.lineItem.taxable, cancelledAt: s.lineItem.cancelledAt, serviceId: s.lineItem.serviceId }).from(s.lineItem).where(eq(s.lineItem.organizationId, org)).orderBy(asc(s.lineItem.createdAt), asc(s.lineItem.id)),
    db.select().from(s.property).where(eq(s.property.organizationId, org)).orderBy(asc(s.property.createdAt), asc(s.property.id)),
    // the organization's own invoices (not the Jobber mirror's): the open ones make a job's money read Invoice sent
    db.select().from(s.invoice).where(eq(s.invoice.organizationId, org)).orderBy(asc(s.invoice.sentOn), asc(s.invoice.id)),
    // the organization's newest events, loaded once like the messages and grouped by customer, job and visit; a caller without the write scope gets only the kinds `techEvent` allows
    loadEvents(ctx, {}, { limit: EVENT_LOAD }),
    loadAdminPhotos(ctx),
  ])
  const { termsVersion: _terms, ...rest } = settings
  void _terms

  // the tech's narrowing of the direct reads: their customers' consents, their jobs, lines, payments, properties and invoices, and none of the
  // office's own rows (the Jobber mirror, the queue's problems, Home's alerts)
  const consents = allConsents.filter((c) => sees(scope, "customer", c.customerId))
  const links = allLinks.filter((l) => sees(scope, "customer", l.id))
  const [mClients, mVisits, mJobs, mQuotes, mInvoices, problems, alerts, dismissed] = office
    ? [allClients, allMirrorVisits, allMirrorJobs, allQuotes, allMirrorInvoices, allProblems, allAlerts, allDismissed]
    : [[], [], [], [], [], [], [], []]
  const charges = allCharges.filter((c) => seesRow(scope, c))
  const lineRows = allLineRows.filter((l) => seesRow(scope, l))
  const propertyRows = allPropertyRows.filter((p) => sees(scope, "property", p.id))
  const billRows = allBillRows.filter((b) => sees(scope, "job", b.jobId))
  // the company's closed days are drawn as everyone's time off, a year ahead
  const closed = closedDaysBetween(closedDatesOf(settings), addDays(todayOf(ctx), -7), addDays(todayOf(ctx), 400))
  const busy = [...blocks, ...blocksOfTimeOff(people.data.flatMap((p) => closed.map((day) => ({ personId: p.id, fromDay: day, toDay: day, startTime: null, endTime: null }))))]

  const shaped = shapeAdminData({
    organizationId: org,
    now: ctx.now,
    today: todayOf(ctx),
    syncedAt: synced[0]?.at ? new Date(synced[0].at) : ctx.now,
    customers,
    jobberClientOf: new Map(links.map((l) => [l.id, l.jobberClientId!])),
    consents,
    visits,
    passes,
    messages,
    people: people.data.map(personFromApi),
    areas: areas.data.map((a) => ({ id: a.id, name: a.name, towns: a.towns as Town[] })),
    settings: rest as never,
    settingsChanges: changes,
    failedChargeVisitIds: failedChargeVisits(charges),
    // a check number or a Venmo handle is a contact detail: only for the write scope, like the gate code
    paymentRows: contact ? charges : charges.map((c) => ({ ...c, reference: null })),
    mirror: { clients: contact ? mClients : mClients.map((c) => ({ id: c.id, firstName: c.firstName, lastName: c.lastName, town: c.town, jobberUrl: c.jobberUrl })), visits: mVisits, jobsWithoutVisit: mJobs, quotes: mQuotes, invoices: mInvoices },
    queueProblems: problems,
    alerts,
    dismissed,
    // a job's kind is derived (a pass by its season, else its first line's service, else its first visit); its stage, price and notes are worked out in the shaping
    jobRows: jobRows.map((j) => ({ id: j.id, customerId: j.customerId, propertyId: j.propertyId, kind: kinds.get(j.id)!, legacyPassId: j.legacyPassId, renewsJobId: j.renewsJobId, source: j.source, passNumber: j.passNumber, soldOn: j.soldOn, quoteSentOn: j.quoteSentOn, quoteAcceptedOn: j.quoteAcceptedOn, cancelledAt: j.cancelledAt, createdAt: j.createdAt })),
    lineRows,
    // the pay link is a bearer link: only for the write scope, like the gate code (a tech's screens never carry it)
    invoiceRows: billRows.map((r) => ({ id: r.id, jobId: r.jobId, number: r.number, amount: r.amount, tax: r.tax, total: r.total, sentOn: r.sentOn, dueOn: r.dueOn, paidOn: r.paidOn, cancelledAt: r.cancelledAt, lines: r.lines, ...(contact && payLinkOf(r.id) ? { payUrl: payLinkOf(r.id) } : {}) })),
    // the same gate as `properties`: the street line, gate code, access note and on-site phone with the write scope, and for a tech on their own visit's property
    propertyRows: propertyRows.map((p) => ({
      id: p.id, customerId: p.customerId, town: p.town as Town, zones: p.zones, controller: p.controller, backflowLocation: p.backflowLocation, mustBeHome: p.mustBeHome, contactName: p.contactName, notes: p.notes,
      address: canSeeYard(ctx, p.id) ? p.address : null, gateCode: null, accessNote: null, contactPhone: null, ...gateYard(ctx, p),
    })),
    events: events.data,
    windowToldIds: [...told],
    photos,
    photosConfigured: photosConfigured(),
    techView: !contact,
    // a colleague's busy time is part of their schedule: a tech reads only their own
    blocks: scope ? busy.filter((b) => scope.personIds.has(b.personId)) : busy,
    services: serviceRows.data.map(serviceItem),
    timeOffRequests: requestRows.data.map(timeOffRequestOf),
    timeOff: timeOffRows.data.map(({ id, personId, fromDay, startTime, endTime, note }) => ({ id, personId, day: fromDay, startTime, endTime, note })),
  })
  // a tech's own customers are the ones inside their scope (the visits they have had and what they made); main's rule, read from the one scope
  const own = scope ? scope.customerIds : null
  const textPhone = textingPhone()
  return { ...shaped, ...(textPhone ? { textPhone } : {}), ...(own ? { ownCustomerIds: [...own] } : {}), ...(textsPaused() ? { textsPaused: true } : {}), ...(numberBlocked(messages) ? { numberBlocked: true } : {}) }
}

/** The live branch of `getAdminData`: the signed-in person's own context. */
export async function loadLiveAdminData(): Promise<AdminData> {
  return getLiveAdminData(await ctxFromSession())
}
