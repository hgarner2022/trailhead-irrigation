import "server-only"
import { and, asc, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { cleanTemplate, MAX_LABEL, templateProblem } from "@/lib/checklist/rules"
import { templateOf } from "@/lib/checklist/template"
import { isMonthDay, windowDatesFor } from "@/lib/services-window"
import { DEFAULT_LEAD_WEEKS } from "@/lib/settings/defaults"
import { PRICE_UNITS, type PriceUnit } from "@/lib/services"
import { Id, idInput, mountainDay, VisitKind } from "../shared"
import { logSettingsChanges } from "../settings/log"
import { serviceLeaves } from "./log"
import { revalidateSiteFacts } from "@/lib/site/revalidate"

export const ServiceOut = z.object({
  id: Id, key: z.string(), name: z.string(), description: z.string().nullable().describe("What the visit includes, with no price in it."),
  kind: VisitKind, bookable: z.boolean(), taxable: z.boolean(), active: z.boolean().describe("False once deactivated: kept for its old jobs, offered nowhere."),
  minZones: z.number().int().nullable(), maxZones: z.number().int().nullable(), includedZones: z.number().int().nullable(),
  price: z.number().int().nullable().describe("Whole dollars; null when the service is quoted."),
  extraZonePrice: z.number().int().nullable(),
  priceUnit: z.enum(PRICE_UNITS as [PriceUnit, ...PriceUnit[]]).describe("How the price is charged: \"fixed\" is the price (with its zones rule), \"hour\" is the hourly rate. Hours and parts are lines on the job."),
  slotMinutes: z.number().int(), quoteOnly: z.boolean(),
  bookableFrom: z.string().nullable().describe("The first day of the span a visit may fall in, \"MM-DD\", repeating every year; null with bookableTo null is all year."),
  bookableTo: z.string().nullable().describe("The last day of the span, \"MM-DD\"; before bookableFrom wraps New Year."),
  checklist: z.array(z.string()).describe("The labels a visit of this service is checked against, in order: the saved template, else the default for the service. Empty is no checklist."),
})
// No `.default()` here: zod 4 keeps a default through `.partial()`, so a default on a shared field would reset it on every PATCH that left it out. The create input adds the defaults.
const fields = {
  key: z.string().regex(/^[a-z0-9-]+$/).min(2).max(40), name: z.string().min(1).max(120), kind: VisitKind,
  description: z.string().trim().min(1).max(1000).nullable().optional().refine((v) => v == null || !v.includes("$"), "Prices live on the service, not in its description"),
  bookable: z.boolean(), taxable: z.boolean(), active: z.boolean(),
  minZones: z.number().int().min(1).max(16).optional(), maxZones: z.number().int().min(1).max(16).optional(), includedZones: z.number().int().min(1).max(16).optional(),
  price: z.number().int().min(0).max(100_000).optional(), extraZonePrice: z.number().int().min(0).max(1000).optional(),
  priceUnit: z.enum(PRICE_UNITS as [PriceUnit, ...PriceUnit[]]),
  slotMinutes: z.number().int().min(15).max(480).multipleOf(15), quoteOnly: z.boolean(),
  bookableFrom: z.string().refine(isMonthDay, "Use a month and day like 04-15").nullable().optional(), bookableTo: z.string().refine(isMonthDay, "Use a month and day like 04-15").nullable().optional(),
}
// `bookable` left out is the opposite of `quoteOnly` (Book a day, or We quote), so a quoted service needs no second flag.
const createInput = z.object({ ...fields, bookable: fields.bookable.optional(), taxable: fields.taxable.default(false), active: fields.active.default(true), quoteOnly: fields.quoteOnly.default(false), priceUnit: fields.priceUnit.default("fixed") })
const out = (r: typeof s.service.$inferSelect) => ({
  id: r.id, key: r.key, name: r.name, description: r.description, kind: r.kind, bookable: r.bookable, taxable: r.taxable, active: r.active,
  minZones: r.minZones, maxZones: r.maxZones, includedZones: r.includedZones, price: r.price, extraZonePrice: r.extraZonePrice, priceUnit: r.priceUnit, slotMinutes: r.slotMinutes, quoteOnly: r.quoteOnly, bookableFrom: r.bookableFrom, bookableTo: r.bookableTo,
  checklist: templateOf(r),
})
type Ctx = { db: import("@/db/types").Database; organizationId: string }

/** A row is Book a day, We quote or Off (`onlineModeOf`): never both bookable and quote-only, which Settings and the booking form would read differently. */
const BOTH_ONLINE = "A service is either booked online or quoted, not both: turn off bookable or quoteOnly"
function assertOneOnlineMode(row: { bookable: boolean; quoteOnly: boolean }) {
  if (row.bookable && row.quoteOnly) throw new ApiError("unprocessable", BOTH_ONLINE)
}

/** An hourly price is a rate, with no zone rule: a service priced per extra zone stays fixed. */
const HOURLY_WITH_ZONES = "An hourly price has no price per extra zone: this service is priced by its zones"

async function load(ctx: Ctx, id: string) {
  const [row] = await ctx.db.select().from(s.service).where(and(eq(s.service.id, id), eq(s.service.organizationId, ctx.organizationId)))
  if (!row) throw notFound("Service")
  return row
}

/**
 * Until the engine reads the service's own dates (step 7), the scheduling windows (`settings.windows.<kind>`: schedule.*, openSlots, the
 * checkout and Reschedule) are what the customer meets, so the dates the office sets on a service are written there too. The write is not
 * logged on its own: the service's "bookable from" and "bookable to" lines are the one record of it.
 */
async function mirrorWindow(ctx: Ctx & { now: Date }, service: typeof s.service.$inferSelect) {
  const kind = service.kind
  if (kind !== "turn-on" && kind !== "inspection" && kind !== "blowout") return
  const [org] = await ctx.db.select({ settings: s.organization.settings }).from(s.organization).where(eq(s.organization.id, ctx.organizationId))
  if (!org) return
  const windows = org.settings.windows ?? []
  const existing = windows.find((w) => w.kind === kind)
  const dates = windowDatesFor(service, existing, mountainDay(ctx.now))
  const next = existing ? windows.map((w) => (w.kind === kind ? { ...w, ...dates } : w)) : [...windows, { kind, ...dates, leadWeeks: DEFAULT_LEAD_WEEKS[kind] }]
  await ctx.db.update(s.organization).set({ settings: { ...org.settings, windows: next } }).where(eq(s.organization.id, ctx.organizationId))
}

export const servicesList = defineHandler({
  name: "services.list",
  tech: "open", method: "GET", path: "/services", scope: "read", summary: "List the services: what each includes, prices, zone bands and slot lengths.",
  input: z.object({
    bookable: z.enum(["true", "false"]).optional(),
    active: z.enum(["true", "false"]).optional().describe("Left out, every service is listed, deactivated ones included; true lists only the active ones."),
  }),
  output: z.object({ data: z.array(ServiceOut) }),
  async run(ctx, input) {
    const rows = await ctx.db
      .select()
      .from(s.service)
      .where(
        and(
          eq(s.service.organizationId, ctx.organizationId),
          input.bookable ? eq(s.service.bookable, input.bookable === "true") : undefined,
          input.active ? eq(s.service.active, input.active === "true") : undefined,
        ),
      )
      .orderBy(asc(s.service.key))
    return { data: rows.map(out) }
  },
})

export const servicesCreate = defineHandler({
  name: "services.create",
  tech: "deny", method: "POST", path: "/services", scope: "admin", status: 201, summary: "Add a service.",
  input: createInput, output: ServiceOut,
  async run(ctx, input) {
    const [taken] = await ctx.db.select({ id: s.service.id }).from(s.service).where(and(eq(s.service.organizationId, ctx.organizationId), eq(s.service.key, input.key)))
    if (taken) throw new ApiError("conflict", `A service with the key ${input.key} already exists`)
    const values = { ...input, bookable: input.bookable ?? !input.quoteOnly }
    assertOneOnlineMode(values)
    if (values.priceUnit === "hour" && values.extraZonePrice !== undefined) throw new ApiError("unprocessable", HOURLY_WITH_ZONES)
    const [row] = await ctx.db.insert(s.service).values({ organizationId: ctx.organizationId, ...values }).returning()
    revalidateSiteFacts() // the website prices from these rows (src/lib/site/facts.ts)
    return out(row!)
  },
})

export const servicesUpdate = defineHandler({
  name: "services.update",
  tech: "deny", method: "PATCH", path: "/services/{id}", scope: "admin", summary: "Change a service's name, what it includes, price, how the price is charged (fixed or hourly), zone band, slot length, online booking, the dates it may be booked in, taxable or active. The key does not change; fields left out keep their values.",
  input: z.object(fields).omit({ key: true }).partial().extend({
    id: idInput.shape.id,
    checklistTemplate: z.array(z.string().max(1000)).max(200).optional().describe(`The checklist a visit of this service is checked against. Each label is trimmed (at most ${MAX_LABEL} characters), blanks and duplicates are dropped, at most 30 items; an empty list is no checklist. A visit that already has its copy is not changed.`),
  }), output: ServiceOut,
  async run(ctx, { id, checklistTemplate, ...changes }) {
    const before = await load(ctx, id)
    if (checklistTemplate) {
      const cleaned = cleanTemplate(checklistTemplate)
      const problem = templateProblem(cleaned)
      if (problem) throw new ApiError("unprocessable", problem)
      Object.assign(changes, { checklistTemplate: cleaned })
    }
    // Only a field left out is dropped; null reaches the UPDATE and clears the description.
    const defined: Record<string, unknown> = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined))
    // Deactivating also closes online booking, as services.deactivate does; reactivating leaves bookable as it is.
    if (defined.active === false) defined.bookable = false
    // Only a change to either flag is checked, so an old row with both on can still have its price or text edited (it reads We quote meanwhile).
    // Only a change to either field is checked, as with the online flags.
    if ("priceUnit" in defined || "extraZonePrice" in defined) {
      const zoned = ("extraZonePrice" in defined ? defined.extraZonePrice : before.extraZonePrice) != null
      if (zoned && ((defined.priceUnit as string | undefined) ?? before.priceUnit) === "hour") throw new ApiError("unprocessable", HOURLY_WITH_ZONES)
    }
    if ("bookable" in defined || "quoteOnly" in defined) assertOneOnlineMode({ bookable: (defined.bookable as boolean | undefined) ?? before.bookable, quoteOnly: (defined.quoteOnly as boolean | undefined) ?? before.quoteOnly })
    if (Object.keys(defined).length) await ctx.db.update(s.service).set(defined).where(eq(s.service.id, id))
    const after = await load(ctx, id)
    if ("bookableFrom" in defined || "bookableTo" in defined) await mirrorWindow(ctx, after)
    await logSettingsChanges(ctx, serviceLeaves(before, after))
    revalidateSiteFacts() // the website prices from these rows (src/lib/site/facts.ts)
    return out(after)
  },
})

export const servicesDeactivate = defineHandler({
  name: "services.deactivate",
  tech: "deny", method: "DELETE", path: "/services/{id}", scope: "admin", summary: "Stop offering a service: inactive and not bookable. Existing visits keep it.",
  input: idInput, output: ServiceOut,
  async run(ctx, input) {
    await load(ctx, input.id)
    await ctx.db.update(s.service).set({ active: false, bookable: false }).where(eq(s.service.id, input.id))
    revalidateSiteFacts() // the website prices from these rows (src/lib/site/facts.ts)
    return out(await load(ctx, input.id))
  },
})
