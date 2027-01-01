import "server-only"
import { randomUUID } from "node:crypto"
import { and, asc, eq, inArray, isNotNull, ne, sql, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { HHMM, TEXT_MAX, hoursInOrder, hoursOf, initialsOf, isCalendarLink } from "@/lib/admin/people"
import { cleanEmail } from "@/lib/format/contact"
import { isAdminRole, normalizeRole } from "@/lib/roles"
import { ApiError, notFound } from "../../core/errors"
import type { Ctx as ApiCtx } from "../../core/context"
import { defineHandler } from "../../core/handler"
import { Day, Id, idInput } from "../shared"
import { logSettingsChanges } from "../settings/log"
import { personLeaves } from "./log"
import { canSeePerson, isTech } from "../visible"
import { enqueuePersonStartGeocode } from "@/lib/geocode"
import { forgetFeed } from "@/lib/jobber-feed"
import { enqueue } from "@/lib/queue"
import { personPhotoUrl } from "@/lib/photos/rules"

// A person who works here: an admin or a tech. The truck is a label on them, and an email
// lets them sign in. The label puts them on the schedule; the functions exported here are what the
// other handlers and the settings screen's save read and write people through.

export const Weekday = z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"])
export const Capacity = z.object({ "turn-on": z.number().int().min(0).max(40), inspection: z.number().int().min(0).max(40), blowout: z.number().int().min(0).max(40), repair: z.number().int().min(0).max(40), other: z.number().int().min(0).max(40) })
// The API takes owner for one season and means admin; it answers admin or tech only (a stored legacy owner reads as admin).
export const RoleIn = z.enum(["owner", "admin", "tech"]).transform((r) => normalizeRole(r))
export const Role = z.enum(["admin", "tech"])
const WEEKDAYS_DEFAULT: z.infer<typeof Weekday>[] = ["mon", "tue", "wed", "thu", "fri"]
const CAPACITY_DEFAULT: z.infer<typeof Capacity> = { "turn-on": 8, inspection: 8, blowout: 10, repair: 4, other: 2 }
const Email = z.string().trim().max(254).refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "Use an email address").transform(cleanEmail)

export const PersonOut = z.object({
  id: Id, name: z.string(), initials: z.string(), email: z.string().nullable(), phone: z.string().nullable(), role: Role,
  truck: z.string().nullable().describe("The truck they usually drive, as a label: \"Truck 1\"."),
  jobberUserId: z.string().nullable(),
  hasCalendarFeed: z.boolean().describe("Whether the person reads a Jobber calendar feed for busy time. The URL itself is private and never returned."),
  workingDays: z.array(Weekday), capacityByKind: Capacity.describe("Visits of each kind that fit in the person's day."),
  seasonStart: Day.nullable(), seasonEnd: Day.nullable(),
  hoursStart: z.string().nullable().describe("The weekly working hours, \"HH:MM\"; null reads as 09:00."), hoursEnd: z.string().nullable().describe("The end of the working day, \"HH:MM\"; null reads as 17:00."),
  active: z.boolean(),
  photo: z.string().nullable().describe("Where their picture is read from (the app's own route, staff only), or null: their initials stand in. Set with people.setPhoto."),
  canSignIn: z.boolean().describe("True when the person has an email and is active."),
  startAddress: z.string().nullable().optional().describe("Where their day starts, as typed or picked (Settings, People, Start point). Staff data: never in a tech's answer. Null: the scheduler starts their day from Erie."),
  startPointFound: z.boolean().optional().describe("True once the start address has been looked up to a point the scheduler can use; false while it waits or when it was not found (their day is then costed from Erie). Never in a tech's answer."),
})
export type PersonOut = z.infer<typeof PersonOut>

// The fields a person has. `fields` (create) fills the defaults in; `changes` (update) is every field
// optional with none of the defaults, since zod 4's `.partial()` keeps a `.default()` and would reset
// the role, days and capacity on every update. Optional text fields take null on update to clear them.
const Name = z.string().trim().min(1).max(80)
const Initials = z.string().trim().min(1).max(3).describe("Derived from the name when not given.")
const Phone = z.string().trim().min(1).max(40)
const Truck = z.string().trim().min(1).max(40).describe("The truck they usually drive, as a label: \"Truck 1\".")
const JobberUserId = z.string().max(80)
const CalendarFeedUrl = z.string().trim().max(TEXT_MAX.calendarFeedUrl).refine(isCalendarLink, "That value is not valid").nullable().describe("The person's Jobber calendar subscription (iCal) URL; null clears it. Private: it is never returned, logged or shown again.")
const WorkingDays = z.array(Weekday).min(1)
const Hours = z.string().regex(HHMM, "Use a time like 09:00")
const StartAddress = z.string().trim().min(1).max(200).describe("Where the person's day starts (Settings, People, Start point): an address. Looked up to a point after saving; until then, and when it cannot be found, the scheduler starts their day from Erie.")
const fields = {
  name: Name, initials: Initials.optional(),
  email: Email.optional().describe("Lets the person sign in; unique in the organization, ignoring case."),
  phone: Phone.optional(), role: RoleIn.default("tech"), truck: Truck.optional(), jobberUserId: JobberUserId.optional(), calendarFeedUrl: CalendarFeedUrl.optional(),
  workingDays: WorkingDays.default(WEEKDAYS_DEFAULT), capacityByKind: Capacity.default(CAPACITY_DEFAULT),
  seasonStart: Day.optional(), seasonEnd: Day.optional(), hoursStart: Hours.optional(), hoursEnd: Hours.optional(), startAddress: StartAddress.optional(),
}
const changes = {
  name: Name.optional(), initials: Initials.optional(),
  email: Email.nullable().optional(), phone: Phone.nullable().optional(), role: RoleIn.optional(), truck: Truck.nullable().optional(), jobberUserId: JobberUserId.nullable().optional(), calendarFeedUrl: CalendarFeedUrl.optional(),
  workingDays: WorkingDays.optional(), capacityByKind: Capacity.optional(),
  seasonStart: Day.nullable().optional(), seasonEnd: Day.nullable().optional(), hoursStart: Hours.nullable().optional(), hoursEnd: Hours.nullable().optional(),
  startAddress: StartAddress.nullable().optional(),
}

export type PersonRow = typeof s.person.$inferSelect
type Ctx = { db: import("@/db/types").Database; organizationId: string }

/**
 * A person as the API answers. The start address (where their day starts) is the office's: `staff` false (a tech, who reads only themselves) leaves
 * `startAddress` and `startPointFound` out of the answer altogether.
 */
export const personOut = (r: PersonRow, opts: { staff: boolean } = { staff: true }): PersonOut => ({
  id: r.id, name: r.name, initials: r.initials, email: r.email, phone: r.phone, role: normalizeRole(r.role), truck: r.truck, jobberUserId: r.jobberUserId,
  hasCalendarFeed: Boolean(r.calendarFeedUrl), workingDays: r.workingDays, capacityByKind: r.capacityByKind,
  seasonStart: r.seasonStart, seasonEnd: r.seasonEnd, hoursStart: r.hoursStart, hoursEnd: r.hoursEnd, active: r.active, photo: personPhotoUrl(r.id, r.photoKey), canSignIn: r.email !== null && r.active,
  ...(opts.staff ? { startAddress: r.startAddress, startPointFound: r.startLat !== null && r.startLng !== null } : {}),
})

export { initialsOf }

/** The words every surface uses for the rule, the screen included (settings-save.ts, settings-people.ts). */
export const LAST_ADMIN = "Keep at least one admin."

const inOrg = (ctx: Ctx) => eq(s.person.organizationId, ctx.organizationId)

/** The person with this id in the organization, or not found. */
export async function loadPerson(ctx: Ctx, id: string): Promise<PersonRow> {
  const [row] = await ctx.db.select().from(s.person).where(and(eq(s.person.id, id), inOrg(ctx)))
  if (!row) throw notFound("Person")
  return row
}

/** On the schedule: in service and with a truck to drive. Visits are assigned to these people and to no one else. */
export const isRoutePerson = (p: Pick<PersonRow, "active" | "truck">): boolean => p.active && p.truck !== null

/** The people a visit can be assigned to, admins first then by name; the first is the default assignee for a new visit. */
export async function routePeople(ctx: Ctx): Promise<PersonRow[]> {
  return (await listPeople(ctx, { active: true })).filter(isRoutePerson)
}

/** The person behind an id: their own, or for one season the old truck id ("truck-1"), which is the person's id without the `person_` prefix (how migration 0010 named people). The one lookup every old-id site goes through. */
export async function personByAnyId(ctx: Ctx, id: string): Promise<PersonRow | undefined> {
  const [exact] = await ctx.db.select().from(s.person).where(and(inOrg(ctx), eq(s.person.id, id)))
  if (exact) return exact
  const [twin] = await ctx.db.select().from(s.person).where(and(inOrg(ctx), eq(s.person.id, `person_${id}`)))
  return twin
}

/** `personByAnyId`'s id, or not found. */
export async function resolvePersonId(ctx: Ctx, id: string): Promise<string> {
  const row = await personByAnyId(ctx, id)
  if (!row) throw notFound("Person")
  return row.id
}

/** Owners first, then by name; `active` narrows to the people in or out of service. */
export async function listPeople(ctx: Ctx, filter: { active?: boolean } = {}): Promise<PersonRow[]> {
  return ctx.db
    .select()
    .from(s.person)
    .where(and(inOrg(ctx), filter.active === undefined ? undefined : eq(s.person.active, filter.active)))
    .orderBy(sql`case when ${s.person.role} in ('owner', 'admin') then 0 else 1 end`, asc(s.person.name))
}

/** Refuses an email another person in the organization already has, in any case. */
async function assertEmailFree(ctx: Ctx, email: string, exceptId?: string) {
  const [taken] = await ctx.db
    .select({ name: s.person.name })
    .from(s.person)
    .where(and(inOrg(ctx), sql`lower(${s.person.email}) = ${email}`, exceptId ? ne(s.person.id, exceptId) : undefined))
  if (taken) throw new ApiError("conflict", `That email already belongs to ${taken.name}`)
}

/** The words for hours that end before they start (or not at all), the screen's own too. */
export const HOURS_ORDER = "A day ends after it starts."

const readFeedSoon = (ctx: Ctx, personId: string) => enqueue(ctx.db, ctx.organizationId, "jobber-feed-sync", `${personId}:saved-${randomUUID()}`, { personId })

/** What a person who comes back does not keep unless it is typed again: only the row itself, with its visits and history, is the old one. */
const CLEARED = { phone: null, truck: null, jobberUserId: null, calendarFeedUrl: null, seasonStart: null, seasonEnd: null, hoursStart: null, hoursEnd: null, startAddress: null }

export async function createPerson(ctx: Ctx, input: z.infer<z.ZodObject<typeof fields>>): Promise<PersonRow> {
  if (!hoursInOrder(input.hoursStart ?? hoursOf({}).start, input.hoursEnd ?? hoursOf({}).end)) throw new ApiError("unprocessable", HOURS_ORDER)
  // Someone who was removed keeps their row (their visits and history name it) and with it their email: adding them again brings that row back as it is typed now.
  const [gone] = input.email ? await ctx.db.select().from(s.person).where(and(inOrg(ctx), sql`lower(${s.person.email}) = ${input.email}`, eq(s.person.active, false))) : []
  if (input.email && !gone) await assertEmailFree(ctx, input.email)
  const values = { ...input, initials: input.initials ?? initialsOf(input.name) }
  const [row] = gone
    ? await ctx.db.update(s.person).set({ ...CLEARED, ...values, startLat: null, startLng: null, active: true }).where(eq(s.person.id, gone.id)).returning()
    : await ctx.db.insert(s.person).values({ organizationId: ctx.organizationId, ...values }).returning()
  if (gone?.calendarFeedUrl && gone.calendarFeedUrl !== row!.calendarFeedUrl) await forgetFeed(ctx.db, row!)
  if (row!.startAddress) await enqueuePersonStartGeocode(ctx.db, ctx.organizationId, row!.id, row!.startAddress)
  if (row!.calendarFeedUrl) await readFeedSoon(ctx, row!.id)
  return row!
}

/** Refuses when `person` is an active admin and no other active admin exists: they can neither leave nor stop being one. With `signsIn` (they are clearing the email they sign in with) the other must have one. A stored legacy owner counts as an admin. */
async function assertAnotherAdmin(ctx: Ctx, person: PersonRow, signsIn = false) {
  if (!isAdminRole(person.role) || !person.active) return
  const [other] = await ctx.db.select({ id: s.person.id }).from(s.person).where(and(inOrg(ctx), inArray(s.person.role, ["owner", "admin"]), eq(s.person.active, true), ne(s.person.id, person.id), signsIn ? isNotNull(s.person.email) : undefined))
  if (!other) throw new ApiError("unprocessable", LAST_ADMIN)
}

export async function updatePerson(ctx: Ctx, id: string, input: z.infer<z.ZodObject<typeof changes>>): Promise<PersonRow> {
  const person = await loadPerson(ctx, id)
  if (input.role !== undefined && input.role !== "admin") await assertAnotherAdmin(ctx, person)
  if (input.email === null && person.email) await assertAnotherAdmin(ctx, person, true)
  if (input.email) await assertEmailFree(ctx, input.email, id)
  // The hours are checked as they will stand: a null clears one back to its 09:00 or 17:00.
  const now = hoursOf({ hoursStart: input.hoursStart === undefined ? person.hoursStart : input.hoursStart, hoursEnd: input.hoursEnd === undefined ? person.hoursEnd : input.hoursEnd })
  if ((input.hoursStart !== undefined || input.hoursEnd !== undefined) && !hoursInOrder(now.start, now.end)) throw new ApiError("unprocessable", HOURS_ORDER)
  const defined: Record<string, unknown> = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined))
  // A new start address forgets the old point (the scheduler reads Erie until the lookup answers) and is looked up like a property's address.
  const newStart = input.startAddress !== undefined && input.startAddress !== person.startAddress
  if (newStart) Object.assign(defined, { startLat: null, startLng: null })
  if (Object.keys(defined).length) await ctx.db.update(s.person).set(defined).where(eq(s.person.id, id))
  if (newStart && input.startAddress) await enqueuePersonStartGeocode(ctx.db, ctx.organizationId, id, input.startAddress)
  const after = await loadPerson(ctx, id)
  // A new Jobber calendar link is read right away (the queue is drained once the save has answered); a link taken away takes its busy time with it.
  if (after.calendarFeedUrl !== person.calendarFeedUrl) {
    await forgetFeed(ctx.db, after)
    if (after.calendarFeedUrl) await readFeedSoon(ctx, id)
  }
  return after
}

/** Takes the person out of service; their history stays. The last active owner stays in. */
export async function deactivatePerson(ctx: Ctx, id: string): Promise<PersonRow> {
  const person = await loadPerson(ctx, id)
  await assertAnotherAdmin(ctx, person)
  await ctx.db.update(s.person).set({ active: false }).where(eq(s.person.id, id))
  // a request still waiting has nobody to answer: it goes, and so does its Home row
  const waiting = await ctx.db.update(s.timeOff).set({ removedAt: new Date() }).where(and(eq(s.timeOff.organizationId, ctx.organizationId), eq(s.timeOff.personId, id), eq(s.timeOff.status, "pending"), isNull(s.timeOff.removedAt))).returning({ requestId: s.timeOff.requestId })
  const requests = waiting.flatMap((r) => (r.requestId ? [r.requestId] : []))
  if (requests.length) await ctx.db.update(s.adminAlert).set({ resolvedAt: new Date() }).where(and(eq(s.adminAlert.organizationId, ctx.organizationId), eq(s.adminAlert.kind, "time-off-request"), inArray(s.adminAlert.key, requests)))
  return loadPerson(ctx, id)
}

export const peopleList = defineHandler({
  name: "people.list",
  tech: "filtered", method: "GET", path: "/people", scope: "read", summary: "List the people who work here, admins first: role, truck, working days and capacity by visit kind.",
  input: z.object({ active: z.enum(["true", "false"]).optional() }), output: z.object({ data: z.array(PersonOut) }),
  async run(ctx, input) {
    const rows = await listPeople(ctx, { active: input.active === undefined ? undefined : input.active === "true" })
    // People and roles are the office's: a tech reads only the people whose schedules they may open (`schedulePeopleFor`: themselves)
    // and never a start address, their own included (staff data on an admin page)
    return { data: rows.filter((r) => canSeePerson(ctx, r.id)).map((r) => personOut(r, { staff: !isTech(ctx) })) }
  },
})

export const peopleCreate = defineHandler({
  name: "people.create",
  tech: "deny", method: "POST", path: "/people", scope: "admin", status: 201, summary: "Add a person. An email lets them sign in; a truck label puts them on the schedule under it.",
  input: z.object(fields), output: PersonOut,
  async run(ctx, input) {
    const row = await createPerson(ctx, input)
    await logSettingsChanges(ctx, [{ field: row.name, from: "Not on the team", to: "Added" }])
    return personOut(row)
  },
})

export const peopleUpdate = defineHandler({
  name: "people.update",
  tech: "deny", method: "PATCH", path: "/people/{id}", scope: "admin", summary: "Change a person's name, contact, role, truck, Jobber user, working days, hours, most per day by kind or season.",
  input: z.object(changes).extend({ id: idInput.shape.id }), output: PersonOut,
  async run(ctx, { id, ...input }) {
    const before = await loadPerson(ctx, id)
    const after = await updatePerson(ctx, id, input)
    await logSettingsChanges(ctx, personLeaves(before, after))
    return personOut(after)
  },
})

export const peopleDeactivate = defineHandler({
  name: "people.deactivate",
  tech: "deny", method: "DELETE", path: "/people/{id}", scope: "admin", summary: "Take a person out of service. Their history stays; the scheduler stops using them and they can no longer sign in.",
  input: idInput, output: PersonOut,
  async run(ctx, input) {
    const row = await deactivatePerson(ctx, input.id)
    await logSettingsChanges(ctx, [{ field: row.name, from: "On the team", to: "Removed" }])
    return personOut(row)
  },
})

// Profile (docs/plans/2026-12-28-personal-settings-time-off-research.md): the signed-in person's own record. Name, phone and start point are theirs to
// change; the email too for an admin (a tech's is how they sign in, so an admin changes it). Everything else stays in Settings, People.

/** The signed-in person's own row, or not found (a key is nobody). */
export async function loadMe(ctx: ApiCtx): Promise<PersonRow> {
  const email = ctx.principal.kind === "person" ? ctx.principal.email.toLowerCase() : null
  const [row] = email ? await ctx.db.select().from(s.person).where(and(inOrg(ctx), sql`lower(${s.person.email}) = ${email}`, eq(s.person.active, true))) : []
  if (!row) throw notFound("Person")
  return row
}

export const peopleMe = defineHandler({
  name: "people.me",
  tech: "filtered", method: "GET", path: "/people/me", scope: "read", summary: "The signed-in person's own record, their start point included.",
  input: z.object({}), output: PersonOut,
  async run(ctx) {
    return personOut(await loadMe(ctx))
  },
})

export const peopleUpdateMe = defineHandler({
  name: "people.updateMe",
  tech: "filtered", method: "PATCH", path: "/people/me", scope: "write", summary: "Change your own name, phone or start point. An admin may also change their own email; a tech may not.",
  input: z.object({ name: changes.name, phone: changes.phone, email: Email.optional(), startAddress: changes.startAddress }), output: PersonOut,
  async run(ctx, input) {
    const before = await loadMe(ctx)
    if (input.email && input.email !== before.email && isTech(ctx)) throw new ApiError("forbidden", "An admin changes your email.")
    const initials = input.name && before.initials === initialsOf(before.name) ? { initials: initialsOf(input.name) } : {}
    const after = await updatePerson(ctx, before.id, { ...input, ...initials })
    await logSettingsChanges(ctx, personLeaves(before, after))
    return personOut(after)
  },
})
