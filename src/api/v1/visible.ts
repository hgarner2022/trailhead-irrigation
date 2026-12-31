import "server-only"
import { cache } from "react"
import { and, asc, eq, gte, inArray, isNull, sql, type Column, type SQL } from "drizzle-orm"
import * as s from "@/db/schema"
import { schedulePeopleFor } from "@/lib/roles"
import { EMPTY_SCOPE, isTechPrincipal, scopeOfVisits, sees, seesRow, type VisibleKind, type VisibleScope } from "@/lib/auth/visible-visits"
import type { Ctx } from "../core/context"
import { resolvePassJob } from "@/lib/pass/server/resolve"
import { notFound } from "../core/errors"
import type { TechRecord, TechRef } from "../core/handler"

// The one rule for what a technician sees and may change (Hannah, Dec 1 2026; `docs/plans/2026-12-02-tech-scope.md`): the visits assigned
// to them, everywhere, and the job, customer, property, lines, payments, invoices, events and messages that belong to those visits, plus what
// they made themselves (a job or a customer whose creation event names them). A record outside it answers not found, the same as a missing
// one, for a read and for a write. `callApi` loads the scope before every handler a tech calls and checks every record the input names
// (`assertTechRefs`), so the sync checks below read a fresh scope; a tech whose scope was never loaded sees nothing (fail closed). Everyone
// else gets a null scope and is not narrowed here.

type MutableScope = { [K in keyof VisibleScope]: Set<string> }
const loaded = new WeakMap<object, MutableScope>()

export const isTech = (ctx: Pick<Ctx, "principal">) => isTechPrincipal(ctx.principal)

/** The event kinds that say a job was made: the office took it (`job.sold`) or it waits for a quote (`job.requested`). */
const JOB_MADE = ["job.sold", "job.requested"]

/**
 * Reads the tech's own visits (the visit's person has their email) and what they made themselves, and keeps the scope for this principal.
 * Null for anyone else. "Made themselves" is read from the events, which carry who did it (there is no created-by column): a job whose
 * first `job.sold` or `job.requested` event is theirs, and a customer whose `customer.edited` event with `created` is theirs. A job they
 * made brings its customer and property, and its visits while nobody else has them (a colleague's visit of that job stays hidden). The
 * tie ends when every visit of the job (or of the customer) belongs to someone else. A canceled, skipped or Not done visit is never theirs,
 * and a job whose visits are all one of those is not either.
 */
export async function loadVisibleScope(ctx: Ctx): Promise<VisibleScope | null> {
  const p = ctx.principal
  if (!isTechPrincipal(p) || p.kind !== "person") return null
  const scope = await scopeInRender(ctx.db, ctx.organizationId, p.email.toLowerCase())
  loaded.set(p, scope)
  return scope
}

/**
 * The scope's read, once per server render for each database, organization and email (React `cache()`): a page that makes ten calls as a tech reads the scope
 * once, where it read it before every call. A render only reads, so nothing in it can make the scope stale. Outside a render (a server action, a route handler,
 * a cron, a test) `cache()` remembers nothing and every call reads again, so a write is always followed by a fresh scope, as before.
 */
const scopeInRender = cache((db: Ctx["db"], org: string, email: string) => readScope(db, org, email))

/** The reads themselves. Independent ones run together: what was twelve round trips one after another is at most five deep, two for a tech who has made nothing. */
async function readScope(db: Ctx["db"], org: string, email: string): Promise<MutableScope> {
  // Whose schedules this person may open is `schedulePeopleFor` (a tech: themselves; a later tech lead: their team too).
  const people = await db.select({ id: s.person.id, role: s.person.role, email: s.person.email, active: s.person.active, createdAt: s.person.createdAt }).from(s.person).where(eq(s.person.organizationId, org))
  const me = people.find((x) => x.active && x.email?.toLowerCase() === email)
  const mine = me ? schedulePeopleFor(me, people).map((x) => x.id) : []
  const visitCols = { id: s.visit.id, jobId: s.visit.jobId, customerId: s.visit.customerId, propertyId: s.visit.propertyId }
  // The tie ends when the work is handed on: a job they made stays theirs while it has no visit yet, or a visit that is theirs or nobody's.
  // Once every visit of it belongs to someone else (the office reassigned it), it is that person's and no longer theirs.
  const handedOn = (visits: { personId: string | null }[]) => visits.length > 0 && visits.every((v) => v.personId !== null && !mine.includes(v.personId))
  // A visit canceled, skipped or marked Not done has gone back to the office: it is nobody's work (the owner, Dec 31 2026), and a job with only such visits is too.
  const dropped = (v: { status: string; notDoneReason: string | null }) => v.status === "cancelled" || v.status === "skipped" || (v.status === "unscheduled" && v.notDoneReason !== null)

  // "Made by me" is read from `event.who`, an email: there is no person id on an event (a real-build column, see the tech-scope doc). An
  // event from before this person row existed is never theirs, so an address handed to a new person brings no one else's records with it.
  const byMe = and(eq(s.event.organizationId, org), sql`lower(${s.event.who}) = ${email}`, me ? gte(s.event.at, me.createdAt) : sql`false`)

  /** Their own visits. */
  const ownVisits = async () => (mine.length ? db.select(visitCols).from(s.visit).where(and(eq(s.visit.organizationId, org), inArray(s.visit.personId, mine))) : [])

  /** The jobs whose FIRST made event is theirs: adding a visit to a job someone else made does not make the job theirs for good. */
  const jobsFromEvents = async () => {
    const touched = await db.selectDistinct({ jobId: s.event.aboutId }).from(s.event).where(and(byMe, eq(s.event.about, "job"), inArray(s.event.kind, JOB_MADE)))
    const candidates = touched.map((r) => r.jobId)
    const firsts = candidates.length
      ? await db.select({ jobId: s.event.aboutId, who: s.event.who }).from(s.event).where(and(eq(s.event.organizationId, org), eq(s.event.about, "job"), inArray(s.event.kind, JOB_MADE), inArray(s.event.aboutId, candidates))).orderBy(asc(s.event.at), asc(s.event.createdAt), asc(s.event.id))
      : []
    const firstWho = new Map<string, string>()
    for (const f of firsts) if (!firstWho.has(f.jobId)) firstWho.set(f.jobId, f.who.toLowerCase())
    return candidates.filter((id) => firstWho.get(id) === email)
  }

  /** A job made at the approval of a quote they created is theirs too (the customer's approval names no tech on the job's own event). */
  const jobsFromQuotes = async () => {
    const myQuotes = await db.select({ id: s.quote.id }).from(s.quote).where(and(eq(s.quote.organizationId, org), sql`lower(${s.quote.createdBy}) = ${email}`))
    const fromQuote = myQuotes.length ? await db.select({ id: s.job.id }).from(s.job).where(and(eq(s.job.organizationId, org), inArray(s.job.quoteId, myQuotes.map((q) => q.id)))) : []
    return fromQuote.map((j) => j.id)
  }

  /** The jobs they made that have not been handed on, with those jobs' visits nobody has yet. */
  const madeWork = async () => {
    const madeIds = [...new Set((await Promise.all([jobsFromEvents(), jobsFromQuotes()])).flat())]
    const madeJobs = madeIds.length ? await db.select({ id: s.job.id, customerId: s.job.customerId, propertyId: s.job.propertyId }).from(s.job).where(and(eq(s.job.organizationId, org), inArray(s.job.id, madeIds))) : []
    const madeVisits = madeJobs.length ? await db.select({ ...visitCols, personId: s.visit.personId, status: s.visit.status, notDoneReason: s.visit.notDoneReason }).from(s.visit).where(and(eq(s.visit.organizationId, org), inArray(s.visit.jobId, madeJobs.map((j) => j.id)))) : []
    const jobs = madeJobs.filter((j) => {
      const visits = madeVisits.filter((v) => v.jobId === j.id)
      const live = visits.filter((v) => !dropped(v))
      return (visits.length === 0 || live.length > 0) && !handedOn(live)
    })
    return { jobs, waiting: madeVisits.filter((v) => v.personId === null && !dropped(v) && jobs.some((j) => j.id === v.jobId)) }
  }

  /** The customers they added, theirs until every visit that customer has belongs to someone else, and those customers' properties. */
  const madeCustomers = async () => {
    const ids = (await db.selectDistinct({ id: s.event.aboutId }).from(s.event).where(and(byMe, eq(s.event.about, "customer"), eq(s.event.kind, "customer.edited"), sql`${s.event.detail}->>'created' = 'true'`))).map((r) => r.id)
    const madeRows = ids.length ? await db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.organizationId, org), inArray(s.customer.id, ids))) : []
    const theirVisits = madeRows.length ? await db.select({ customerId: s.visit.customerId, personId: s.visit.personId }).from(s.visit).where(and(eq(s.visit.organizationId, org), inArray(s.visit.customerId, madeRows.map((c) => c.id)))) : []
    const customers = madeRows.filter((c) => !handedOn(theirVisits.filter((v) => v.customerId === c.id)))
    const yards = customers.length ? await db.select({ id: s.property.id }).from(s.property).where(and(eq(s.property.organizationId, org), inArray(s.property.customerId, customers.map((c) => c.id)))) : []
    return { customers, yards }
  }

  const [rows, { jobs, waiting }, { customers, yards }] = await Promise.all([ownVisits(), madeWork(), madeCustomers()])
  return scopeOfVisits([...rows, ...waiting], { jobs, customerIds: customers.map((c) => c.id), propertyIds: yards.map((y) => y.id), personIds: mine }) as MutableScope
}

/**
 * Lets a tech see what the handler they are in has just made (a customer, a property, a job, a visit), before the event that says so is
 * written, so the handler can read its own new rows back. Only a create handler calls it, with the ids it inserted itself. A no-op for
 * anyone else.
 */
export function admitCreated(ctx: Pick<Ctx, "principal">, made: { visitId?: string; jobId?: string; customerId?: string; propertyId?: string }): void {
  const scope = isTech(ctx) ? loaded.get(ctx.principal) : undefined
  if (!scope) return
  if (made.visitId) scope.visitIds.add(made.visitId)
  if (made.jobId) scope.jobIds.add(made.jobId)
  if (made.customerId) scope.customerIds.add(made.customerId)
  if (made.propertyId) scope.propertyIds.add(made.propertyId)
}

/** The tech's own person row id (the one a visit they book lands on), or undefined for anyone else and for a tech with no person row. */
export function ownPersonId(ctx: Pick<Ctx, "principal">): string | undefined {
  const scope = visibleScope(ctx)
  return scope ? [...scope.personIds][0] : undefined
}

/** The scope `loadVisibleScope` read for this caller: null for anyone who is not a tech, the empty scope for a tech never loaded. */
export function visibleScope(ctx: Pick<Ctx, "principal">): VisibleScope | null {
  if (!isTech(ctx)) return null
  return loaded.get(ctx.principal) ?? EMPTY_SCOPE
}

/** Whether the caller may open this person's schedule and read their row: everyone for the office, a tech only themselves. */
export const canSeePerson = (ctx: Pick<Ctx, "principal">, personId: string | null | undefined) => {
  const scope = visibleScope(ctx)
  return !scope || (Boolean(personId) && scope.personIds.has(personId!))
}

/**
 * The properties of a customer a call may put work on. The office: all of them. A tech: only the ones they already see, so booking for a
 * customer they see never opens that customer's other yards (their address, gate code and access note).
 */
export const ownProperties = <P extends { id: string }>(ctx: Pick<Ctx, "principal">, properties: readonly P[]): P[] => properties.filter((p) => canSee(ctx, "property", p.id))

/**
 * A change to a job or a pass as a whole (cancel it, skip or re-time one of its visits) reaches visits. For a tech every visit it reaches
 * must be their own or nobody's: when one belongs to a colleague the call answers not found, like any record that is not theirs, and the
 * office makes the change. A no-op for anyone else.
 */
export function assertNoColleagueVisit(ctx: Pick<Ctx, "principal">, visits: readonly { personId: string | null }[], label = "Job"): void {
  const scope = visibleScope(ctx)
  if (scope && visits.some((v) => v.personId !== null && !scope.personIds.has(v.personId))) throw notFound(label)
}

/**
 * Offered days as the caller may read them. Who is free when is a schedule: a tech is offered only their own open starts, and a day
 * with none of theirs is not offered. Everyone else (the office, a key, the public checkout) gets the offers as they are.
 */
export function ownOffers<O extends { slots: readonly { personId: string }[] }>(ctx: Pick<Ctx, "principal">, offers: readonly O[]): O[] {
  if (!visibleScope(ctx)) return [...offers]
  return offers.map((o) => ({ ...o, slots: o.slots.filter((x) => canSeePerson(ctx, x.personId)) })).filter((o) => o.slots.length > 0)
}

/** Whether the caller sees this record. */
export const canSee = (ctx: Pick<Ctx, "principal">, kind: VisibleKind, id: string | null | undefined) => sees(visibleScope(ctx), kind, id)

/** Whether the caller sees a row tied to a visit or a job (a payment, a line, an event, a message). */
export const canSeeRow = (ctx: Pick<Ctx, "principal">, row: { visitId?: string | null; jobId?: string | null; customerId?: string | null }, allowCustomerOnly = false) =>
  seesRow(visibleScope(ctx), row, allowCustomerOnly)

const LABEL: Record<VisibleKind, string> = { visit: "Visit", job: "Job", customer: "Customer", property: "Property" }

/** Throws not found (the same answer as a missing record) unless the caller sees it. */
export function assertSees(ctx: Pick<Ctx, "principal">, kind: VisibleKind, id: string | null | undefined, label = LABEL[kind]): void {
  if (!canSee(ctx, kind, id)) throw notFound(label)
}

/** A `where` part keeping a column to the caller's scope: undefined (no narrowing) for anyone but a tech, `false` for an empty set. */
export function inScope(ctx: Pick<Ctx, "principal">, column: Column | SQL, kind: VisibleKind): SQL | undefined {
  const scope = visibleScope(ctx)
  if (!scope) return undefined
  const ids = [...scope[({ visit: "visitIds", job: "jobIds", customer: "customerIds", property: "propertyIds" } as const)[kind]]]
  return ids.length ? inArray(column as Column, ids) : sql`false`
}

/**
 * A `where` part for rows tied to a visit or a job, the SQL form of `canSeeRow` (a row on a colleague's visit of the same job stays out).
 * Given `customerColumn`, a row that names neither a visit nor a job (a note about the customer or the property) is seen for a customer of
 * the tech's own visits, as `canSeeRow(..., true)` does.
 */
export function rowInScope(ctx: Pick<Ctx, "principal">, visitColumn: Column, jobColumn: Column, customerColumn?: Column): SQL | undefined {
  const scope = visibleScope(ctx)
  if (!scope) return undefined
  const visits = [...scope.visitIds]
  const jobs = [...scope.jobIds]
  const customers = [...scope.customerIds]
  // each list may be empty on its own (a tech with a job they made and no visit yet): an empty list matches nothing
  const among = (column: Column, ids: string[]) => (ids.length ? inArray(column, ids) : sql`false`)
  const byCustomer = customerColumn ? sql` or (${visitColumn} is null and ${jobColumn} is null and ${among(customerColumn, customers)})` : sql``
  return sql`((${visitColumn} is not null and ${among(visitColumn, visits)}) or (${visitColumn} is null and ${among(jobColumn, jobs)})${byCustomer})`
}

const RECORD_LABEL: Record<TechRecord, string> = { ...LABEL, pass: "Pass", payment: "Payment", invoice: "Invoice", line: "Line", photo: "Photo", checklistItem: "Checklist item", person: "Person", request: "Request", quote: "Quote" }

/**
 * THE check a tech's call passes before its handler runs: the record is inside what they see, or the call answers not found, the same
 * words whether the record is someone else's or does not exist, for a read and for a write. A payment, an invoice, a line and a photo
 * are resolved to the visit and job they belong to; a pass to its job; a person must be one whose schedule the tech may open (themselves).
 * A no-op for anyone who is not a tech. `callApi` runs it for every record a handler's `tech.refs` names (`assertTechRefs`).
 */
export async function assertWithinTechScope(ctx: Ctx, kind: TechRecord, id: string | null | undefined): Promise<void> {
  const scope = visibleScope(ctx)
  if (!scope) return
  const gone = notFound(RECORD_LABEL[kind])
  if (!id) throw gone
  const org = ctx.organizationId
  if (kind === "visit" || kind === "job" || kind === "customer" || kind === "property") {
    if (!sees(scope, kind, id)) throw gone
  } else if (kind === "request") {
    // a tech sees no request: it is not a customer, a job or one of their visits
    throw gone
  } else if (kind === "quote") {
    // a tech sees only the quotes they made (`quote.created_by` is their email)
    const email = ctx.principal.kind === "person" ? ctx.principal.email.toLowerCase() : ""
    const [row] = await ctx.db.select({ createdBy: s.quote.createdBy }).from(s.quote).where(and(eq(s.quote.id, id), eq(s.quote.organizationId, org)))
    if (!row || row.createdBy.toLowerCase() !== email) throw gone
  } else if (kind === "pass") {
    const job = await resolvePassJob(ctx.db, org, id)
    if (!job || !sees(scope, "job", job.id)) throw gone
  } else if (kind === "payment") {
    const [row] = await ctx.db.select({ visitId: s.charge.visitId, jobId: s.charge.jobId }).from(s.charge).where(and(eq(s.charge.id, id), eq(s.charge.organizationId, org)))
    if (!row || !seesRow(scope, row)) throw gone
  } else if (kind === "invoice") {
    const [row] = await ctx.db.select({ jobId: s.invoice.jobId }).from(s.invoice).where(and(eq(s.invoice.id, id), eq(s.invoice.organizationId, org)))
    if (!row || !sees(scope, "job", row.jobId)) throw gone
  } else if (kind === "line") {
    const [row] = await ctx.db.select({ visitId: s.lineItem.visitId, jobId: s.lineItem.jobId }).from(s.lineItem).where(and(eq(s.lineItem.id, id), eq(s.lineItem.organizationId, org)))
    if (!row || !seesRow(scope, row)) throw gone
  } else if (kind === "photo") {
    const [row] = await ctx.db.select({ visitId: s.photo.visitId }).from(s.photo).where(and(eq(s.photo.id, id), eq(s.photo.organizationId, org), isNull(s.photo.deletedAt)))
    if (!row || !sees(scope, "visit", row.visitId)) throw gone
  } else if (kind === "checklistItem") {
    const [row] = await ctx.db.select({ visitId: s.checklistItem.visitId }).from(s.checklistItem).where(and(eq(s.checklistItem.id, id), eq(s.checklistItem.organizationId, org)))
    if (!row || !sees(scope, "visit", row.visitId)) throw gone
  } else {
    // a person by their id, or for one season by the old truck id (`personByAnyId`)
    if (!scope.personIds.has(id) && !scope.personIds.has(`person_${id}`)) throw gone
  }
}

/** Every record a tech's call names, checked in order; an id the input left out is skipped (the handler's own schema says what is required). */
export async function assertTechRefs(ctx: Ctx, refs: readonly TechRef[]): Promise<void> {
  for (const [kind, id] of refs) if (id !== undefined) await assertWithinTechScope(ctx, kind, id)
}
