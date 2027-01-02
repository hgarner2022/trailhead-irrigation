import "server-only"
import { desc, eq, and, sql } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import type { Ctx } from "../../core/context"
import { afterTimeCursor, cursorPage, page, pageInput, timeCursor, WHOLE_LIST_CAP } from "../../core/pagination"
import { messagesWith, templateProblem } from "@/emails/editable"
import { DEFAULT_BILLING } from "@/lib/settings/defaults"
import { monthDayWords } from "@/lib/services-window"
import type { BookingLimitsSettings, SeasonPassSettings } from "@/lib/admin/types"
import { seasonPassOf, seasonPassProblem } from "@/lib/settings/season-windows"
import { closedDaysWords, cutoffDaysOf, cutoffDaysProblem } from "@/lib/portal/change-day"
import { cleanCompanyField, companyFieldOf, companyOf, companyProblem, companySettingsOf, companyValueWords, textSafe, type CompanyField } from "@/lib/settings/company"
import { serviceAreaOf, serviceAreaProblem, serviceAreaSettingsOf, zipListWords, zipsOfTown } from "@/lib/settings/service-area"
import { reviewCountOf } from "@/lib/settings/reviews"
import { BOOKING_LIMIT_KEYS, bookingLimitRange, bookingLimitsOf, bookingLimitsProblem } from "@/lib/settings/booking-limits"
import { forgetBrakeLimits } from "@/lib/settings/server/booking-limits"
import { jevMonthlyUsdProblem, jevSettingsOf, usdWords } from "@/lib/settings/jev"
import { ALERT_LIMITS, bookingNoticeOf, closedDatesOf, isClosedDate, isYearlyDay, jobberCalendarOf, NOTICE_LIMITS, REFRESH_LIMITS, START_STEPS, startEveryOf } from "@/lib/settings/scheduling"
import { TOWN_NAMES } from "@/lib/admin/types"
import { Day, Id, Iso, Town, VisitKind } from "../shared"
import { GRID_MINUTES } from "@/lib/scheduling/offer"
import { logSettingsChanges, type Leaf } from "./log"
import { revalidateSiteFacts } from "@/lib/site/revalidate"

const Window = z.object({ kind: z.enum(["turn-on", "inspection", "blowout"]), opensOn: Day, closesOn: Day, leadWeeks: z.number().int().min(0).max(12) })
const Template = z.object({ key: z.string().min(1).max(60), channel: z.enum(["email", "sms"]), subject: z.string().max(200).optional(), body: z.string().min(1).max(2000), enabled: z.boolean() })
const percent = z.number().int().min(0).max(100)
const Billing = z.object({
  dueDays: z.number().int().min(0).max(120).describe("An invoice is due this many days after it is sent."),
  collectsSalesTax: z.boolean().describe("Whether an invoice adds Colorado sales tax to its taxable lines."),
  salesTaxPercent: z.number().min(0).max(20).describe("Percent; used only while collectsSalesTax is on."),
})

const MonthDay = z.string().regex(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/)
const SeasonPass = z
  .object({
    exactWithinDays: z.number().int().min(1).max(60).describe("A visit whose window is open now or opens within this many days takes an exact day; any other takes a timing preference."),
    recommendedFrom: MonthDay.describe("The turn-on's Our recommended starts this month and day (MM-DD), every year."),
    recommendedTo: MonthDay.describe("The turn-on's Our recommended ends this month and day (MM-DD)."),
    blowoutRecommendedFrom: MonthDay.optional().describe("The fall blowout's Our recommended starts this month and day (MM-DD). Left out, the saved one stays."),
    blowoutRecommendedTo: MonthDay.optional().describe("The fall blowout's Our recommended ends this month and day (MM-DD). Left out, the saved one stays."),
    nextSeasonFrom: MonthDay.optional().describe("From this month and day (MM-DD) a Season Pass is sold for next season. Left out, the saved one stays."),
  })
  .superRefine((v, ctx) => {
    const problem = seasonPassProblem(v)
    if (problem) ctx.addIssue({ code: "custom", message: problem })
  })

const ChangeOnline = z
  .object({
    closedDays: z.number().int().describe("Whole days before a visit's day on which the customer may no longer change or cancel it online (1 to 14). 1 closes the day before: a Wednesday visit can be changed until Monday 11:59 pm Mountain."),
  })
  .superRefine((v, ctx) => {
    const problem = cutoffDaysProblem(v.closedDays)
    if (problem) ctx.addIssue({ code: "custom", path: ["closedDays"], message: problem })
  })
/** The saved closed days as the API reads them: a row that never saved them reads the default. */
const changeOnlineOf = (settings: typeof s.organization.$inferSelect.settings) => ({ closedDays: cutoffDaysOf(settings) })

const COMPANY_FIELDS: CompanyField[] = ["name", "phone", "email", "street", "city", "state", "zip", "contactName", "website", "textsName"]
const CompanyShape = z.object({ name: z.string(), phone: z.string(), email: z.string(), street: z.string(), city: z.string(), state: z.string(), zip: z.string(), contactName: z.string(), website: z.string().describe("Website URL, whole, with https."), textsName: z.string().optional().describe("A different name for the opening of a text; absent, a text says the company name.") })
/** The business's own details (Settings, Company settings), each field checked by the same rule the screen keeps (`companyProblem`) and stored clean: the phone in E.164, the email lower case, the state in capitals. */
const Company = z
  .object({
    name: z.string().describe("Company name: what every text, email and customer page calls the business."),
    phone: z.string().describe("Phone number: a ten-digit US number, any common form; stored as +1 and ten digits."),
    email: z.string().describe("Email address: where the website's contact form goes."),
    street: z.string().describe("Street 1."),
    city: z.string(),
    state: z.string().describe("Two letters: CO."),
    zip: z.string().describe("Zip code: five digits, or five and four."),
    contactName: z.string().describe("The first name in the customer's Text Ryan and Call Ryan, and in Text or call Ryan at (phone)."),
    website: z.string().optional().describe("Website URL: the business's own website. https is added when none is typed. Left out, the saved one stays."),
    textsName: z.string().optional().describe("A different name for the opening of a text to a customer (Hello from Trailhead Lawn & Irrigation.). Plain letters, no full stop, up to 40 characters. Left out, the saved one stays; the company name itself clears it, and texts say the company name."),
  })
  .superRefine((v, ctx) => {
    for (const field of COMPANY_FIELDS) {
      if (v[field] === undefined) continue
      const problem = companyProblem(field, v[field])
      if (problem) ctx.addIssue({ code: "custom", path: [field], message: problem })
    }
  })
  .transform((v) => Object.fromEntries(COMPANY_FIELDS.flatMap((f) => (v[f] === undefined ? [] : [[f, cleanCompanyField(f, v[f])]]))) as z.infer<typeof CompanyShape>)
/** The saved details as the API reads them: a row that never saved them, or a field that fails its rule, reads the seed. */
const companyOut = (settings: typeof s.organization.$inferSelect.settings) => companySettingsOf(companyOf(settings.company))

const ServiceAreaShape = z.object({ zips: z.record(z.string(), Town) })
/** The ZIP codes Trailhead serves, each with its town (Settings, Service area): at least one, each five digits, each with one of the six towns. */
const ServiceArea = z
  .object({ zips: z.record(z.string(), Town).describe("Each ZIP code served (five digits) with the city it is in, one of the six. The ZIP decides whether a yard is served and which city it is in.") })
  .superRefine((v, ctx) => {
    const problem = serviceAreaProblem(v.zips)
    if (problem) ctx.addIssue({ code: "custom", path: ["zips"], message: problem })
  })
/** The saved service area as the API reads it: a row that never saved it, or a value that fails its rule, reads the seed. */
const serviceAreaOut = (settings: typeof s.organization.$inferSelect.settings) => serviceAreaSettingsOf(serviceAreaOf(settings.serviceArea))
const ReviewCount = z.number().int().min(0).max(100_000).describe("How many Google reviews the business has: the review schema's reviewCount.")

const limit = (key: keyof BookingLimitsSettings, what: string) => z.number().int().min(bookingLimitRange(key)[0]).max(bookingLimitRange(key)[1]).describe(what)
/** How many bookings and requests the website takes from callers with no sign-in, how long a tapped time is held and how fast a caller may ask. On no screen yet. */
const BookingLimits = z.object({
  siteBookingsPerHour: limit("siteBookingsPerHour", "The most bookings the website makes in an hour, everyone together."),
  siteBookingsPerDay: limit("siteBookingsPerDay", "The most bookings the website makes in 24 hours, everyone together."),
  bookingsPerEmailPerHour: limit("bookingsPerEmailPerHour", "The most bookings one email makes in an hour."),
  bookingsPerAddressPerHour: limit("bookingsPerAddressPerHour", "The most bookings one property gets in an hour."),
  siteRequestsPerHour: limit("siteRequestsPerHour", "The most requests the website takes in an hour, everyone together."),
  siteRequestsPerDay: limit("siteRequestsPerDay", "The most requests the website takes in 24 hours, everyone together."),
  requestsPerEmailPerHour: limit("requestsPerEmailPerHour", "The most requests one email sends in an hour."),
  requestsPerAddressPerHour: limit("requestsPerAddressPerHour", "The most requests one street address sends in an hour."),
  holdMinutes: limit("holdMinutes", "How many minutes a tapped start time stays held while someone finishes booking."),
  holdLifetimeMinutes: limit("holdLifetimeMinutes", "The longest one booking keeps renewing a held time, in minutes from its first; at least holdMinutes."),
  heldTimesPerCaller: limit("heldTimesPerCaller", "The most start times one caller holds at once; a Season Pass holds up to 3."),
  heldTimesSite: limit("heldTimesSite", "The most start times every caller with no sign-in holds together."),
  callsPerCallerPerMinute: limit("callsPerCallerPerMinute", "The most calls one client address with no sign-in makes in a minute."),
  callsPerEmailPerMinute: limit("callsPerEmailPerMinute", "The most calls with no sign-in that name one email in a minute."),
  addressLookupsPerCallerPerHour: limit("addressLookupsPerCallerPerHour", "The most repeat-customer address lookups one client address makes in an hour."),
  emailChecksPerCallerPerHour: limit("emailChecksPerCallerPerHour", "The most repeat-customer email checks one client address makes in an hour."),
  emailChecksPerAddressPerHour: limit("emailChecksPerAddressPerHour", "The most repeat-customer email checks against one street address in an hour."),
  publicRequestsPerCallerPerMinute: limit("publicRequestsPerCallerPerMinute", "The most requests one client address makes to the public endpoint in a minute."),
})
/** Jev, the scheduling helper: the most it may spend in a month. */
const Jev = z
  .object({ monthlyUsd: z.number().describe("The most Jev, the scheduling helper, may spend in a month, in dollars (0 to 100). 0 stops it.") })
  .superRefine((v, ctx) => {
    const problem = jevMonthlyUsdProblem(v.monthlyUsd)
    if (problem) ctx.addIssue({ code: "custom", path: ["monthlyUsd"], message: problem })
  })
const sorted = (days: string[]) => [...new Set(days)].sort()
const ClosedDates = z.object({
  dates: z.array(z.string().refine(isClosedDate, "That value is not valid").describe("YYYY-MM-DD.")).max(200).transform(sorted).describe("Whole days the company is closed."),
  yearly: z.array(z.string().refine(isYearlyDay, "That value is not valid").describe("MM-DD.")).max(60).transform(sorted).describe("Days it is closed every year: 12-25."),
})
const BookingNotice = z.object({ days: z.number().int().min(NOTICE_LIMITS.min).max(NOTICE_LIMITS.max).describe("How many days ahead the first day a customer may book, or move a visit to, is: 1 is tomorrow. The office is never held to it.") })
const JobberCalendar = z.object({
  refreshMinutes: z.number().int().min(REFRESH_LIMITS.min).max(REFRESH_LIMITS.max).describe("Open times read a person's Jobber calendar again when the last good read is older than this many minutes."),
  alertHours: z.number().int().min(ALERT_LIMITS.min).max(ALERT_LIMITS.max).describe("Home lists a Jobber calendar that cannot be read once its last good read is older than this many hours."),
})

/** What each section accepts; `settings.update` validates `value` against the section's schema. */
// minutes between a kind's offered start times; an unknown kind or any other number is refused
const Step = z.union(START_STEPS.map((n) => z.literal(n)))
const StartEveryShape = z.strictObject(Object.fromEntries(VisitKind.options.map((kind) => [kind, Step.optional()])) as Record<(typeof VisitKind.options)[number], z.ZodOptional<typeof Step>>)
export const SECTIONS = {
  windows: z.array(Window).min(1).max(3),
  bufferPercentEarly: percent,
  bufferPercentLate: percent,
  fallTownOrder: z.array(Town).min(1).max(6),
  springTownOrder: z.array(Town).min(1).max(6),
  // Only the day-of voice and the invoice reminder text are the office's; the words must pass the same rules the screen checks.
  messages: z.array(Template).max(40).superRefine((rows, ctx) => {
    rows.forEach((m, i) => {
      const problem = templateProblem(m.key, m.channel, m.body)
      if (problem) ctx.addIssue({ code: "custom", path: [i, "body"], message: problem })
    })
  }),
  billing: Billing,
  seasonPass: SeasonPass,
  changeOnline: ChangeOnline,
  company: Company,
  serviceArea: ServiceArea,
  reviewCount: ReviewCount,
  // the ones left out keep what they are
  bookingLimits: BookingLimits.partial(),
  jev: Jev,
  closedDates: ClosedDates,
  bookingNotice: BookingNotice,
  jobberCalendar: JobberCalendar,
  // the kinds left out keep what they are
  startEvery: StartEveryShape,
} as const
export type Section = keyof typeof SECTIONS

export const SettingsOut = z.object({
  windows: z.array(Window),
  bufferPercentEarly: percent.describe("Percent of a truck-day held back for repairs and weather in a season's first two weeks."),
  bufferPercentLate: percent,
  fallTownOrder: z.array(Town),
  springTownOrder: z.array(Town),
  messages: z.array(Template),
  billing: Billing,
  seasonPass: SeasonPass,
  changeOnline: ChangeOnline,
  company: CompanyShape,
  serviceArea: ServiceAreaShape,
  reviewCount: ReviewCount,
  bookingLimits: BookingLimits,
  jev: Jev,
  closedDates: z.object({ dates: z.array(Day), yearly: z.array(z.string()) }).describe("The days the whole company is closed: whole dates, and days (MM-DD) that come back every year."),
  bookingNotice: BookingNotice,
  jobberCalendar: JobberCalendar,
  startEvery: StartEveryShape.describe("Minutes between the offered start times of a kind of visit; a kind not named is every 30."),
  termsVersion: z.string(),
  confirmed: z.boolean().describe("False while these are the plan's defaults: nobody has saved the settings once."),
})

async function load(ctx: { db: import("@/db/types").Database; organizationId: string }) {
  const [org] = await ctx.db.select().from(s.organization).where(eq(s.organization.id, ctx.organizationId))
  if (!org) throw new ApiError("not_found", "Organization not found")
  return org
}
/** Saved once: the change log has a row for this organization. */
async function isConfirmed(ctx: { db: import("@/db/types").Database; organizationId: string }) {
  const [saved] = await ctx.db.select({ id: s.settingsChange.id }).from(s.settingsChange).where(eq(s.settingsChange.organizationId, ctx.organizationId)).limit(1)
  return Boolean(saved)
}
/** An organization that has never saved Settings › Billing has no `billing` in its row: it reads the defaults (due in 14 days, no sales tax). */
export const billingOf = (settings: typeof s.organization.$inferSelect.settings) => settings.billing ?? DEFAULT_BILLING
/** The settings as the API reads them: billing and messages fall back to what ships (every message the office may edit, with what it saved on top). */
const settingsOut = (org: typeof s.organization.$inferSelect, confirmed: boolean) => ({ ...org.settings, billing: billingOf(org.settings), seasonPass: seasonPassOf(org.settings.seasonPass), changeOnline: changeOnlineOf(org.settings), company: companyOut(org.settings), serviceArea: serviceAreaOut(org.settings), reviewCount: reviewCountOf(org.settings), bookingLimits: bookingLimitsOf(org.settings), jev: jevSettingsOf(org.settings), closedDates: closedDatesOf(org.settings), bookingNotice: bookingNoticeOf(org.settings), jobberCalendar: jobberCalendarOf(org.settings), startEvery: startEveryOf(org.settings), messages: messagesWith(org.settings.messages), termsVersion: org.termsVersion, confirmed })

const clip = (text: string) => (text.length > 400 ? `${text.slice(0, 397)}...` : text)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** The changed leaves of one section, each as words for the change log: one row per leaf, never one per section. */
export function changedLeaves(section: Section, before: unknown, after: unknown): Leaf[] {
  if (same(before, after)) return []
  if (section === "windows") {
    const was = new Map((before as z.infer<typeof Window>[]).map((w) => [w.kind, w]))
    const now = new Map((after as z.infer<typeof Window>[]).map((w) => [w.kind, w]))
    const leaves: Leaf[] = []
    for (const kind of new Set([...was.keys(), ...now.keys()])) {
      const a = was.get(kind)
      const b = now.get(kind)
      if (!a || !b) { leaves.push({ field: `windows.${kind}`, from: a ? "on" : "off", to: b ? "on" : "off" }); continue }
      if (a.opensOn !== b.opensOn) leaves.push({ field: `windows.${kind}.opensOn`, from: a.opensOn, to: b.opensOn })
      if (a.closesOn !== b.closesOn) leaves.push({ field: `windows.${kind}.closesOn`, from: a.closesOn, to: b.closesOn })
      if (a.leadWeeks !== b.leadWeeks) leaves.push({ field: `windows.${kind}.leadWeeks`, from: `${a.leadWeeks} weeks ahead`, to: `${b.leadWeeks} weeks ahead` })
    }
    return leaves
  }
  if (section === "messages") {
    const slot = (m: z.infer<typeof Template>) => `${m.key}.${m.channel}`
    const was = new Map((before as z.infer<typeof Template>[]).map((m) => [slot(m), m]))
    const now = new Map((after as z.infer<typeof Template>[]).map((m) => [slot(m), m]))
    const leaves: Leaf[] = []
    for (const key of new Set([...was.keys(), ...now.keys()])) {
      const a = was.get(key)
      const b = now.get(key)
      if (!a || !b) { leaves.push({ field: `messages.${key}`, from: a ? "on file" : "none", to: b ? "on file" : "none" }); continue }
      for (const prop of ["subject", "body", "enabled"] as const)
        if (a[prop] !== b[prop]) leaves.push({ field: `messages.${key}.${prop}`, from: clip(prop === "enabled" ? (a[prop] ? "on" : "off") : String(a[prop] ?? "")), to: clip(prop === "enabled" ? (b[prop] ? "on" : "off") : String(b[prop] ?? "")) })
    }
    return leaves
  }
  if (section === "billing") {
    const a = before as z.infer<typeof Billing>
    const b = after as z.infer<typeof Billing>
    const leaves: Leaf[] = []
    if (a.dueDays !== b.dueDays) leaves.push({ field: "billing.dueDays", from: `${a.dueDays} days`, to: `${b.dueDays} days` })
    if (a.collectsSalesTax !== b.collectsSalesTax) leaves.push({ field: "billing.collectsSalesTax", from: a.collectsSalesTax ? "on" : "off", to: b.collectsSalesTax ? "on" : "off" })
    if (a.salesTaxPercent !== b.salesTaxPercent) leaves.push({ field: "billing.salesTaxPercent", from: `${a.salesTaxPercent} percent`, to: `${b.salesTaxPercent} percent` })
    return leaves
  }
  if (section === "seasonPass") {
    const a = before as z.infer<typeof SeasonPass>
    const b = after as z.infer<typeof SeasonPass>
    const leaves: Leaf[] = []
    if (a.exactWithinDays !== b.exactWithinDays) leaves.push({ field: "seasonPass.exactWithinDays", from: `${a.exactWithinDays} days`, to: `${b.exactWithinDays} days` })
    if (a.recommendedFrom !== b.recommendedFrom) leaves.push({ field: "seasonPass.recommendedFrom", from: monthDayWords(a.recommendedFrom), to: monthDayWords(b.recommendedFrom) })
    if (a.recommendedTo !== b.recommendedTo) leaves.push({ field: "seasonPass.recommendedTo", from: monthDayWords(a.recommendedTo), to: monthDayWords(b.recommendedTo) })
    for (const key of ["blowoutRecommendedFrom", "blowoutRecommendedTo", "nextSeasonFrom"] as const)
      if (a[key] !== b[key]) leaves.push({ field: `seasonPass.${key}`, from: monthDayWords(a[key]!), to: monthDayWords(b[key]!) })
    return leaves
  }
  if (section === "changeOnline") {
    const a = before as z.infer<typeof ChangeOnline>
    const b = after as z.infer<typeof ChangeOnline>
    return a.closedDays === b.closedDays ? [] : [{ field: "changeOnline.closedDays", from: closedDaysWords(a.closedDays), to: closedDaysWords(b.closedDays) }]
  }
  if (section === "company") {
    const a = before as z.infer<typeof CompanyShape>
    const b = after as z.infer<typeof CompanyShape>
    return COMPANY_FIELDS.filter((f) => a[f] !== b[f]).map((f) => ({ field: `company.${f}`, from: companyValueWords(f, companyFieldOf(a, f)), to: companyValueWords(f, companyFieldOf(b, f)) }))
  }
  if (section === "serviceArea") {
    const a = serviceAreaOf(before as z.infer<typeof ServiceAreaShape>)
    const b = serviceAreaOf(after as z.infer<typeof ServiceAreaShape>)
    return TOWN_NAMES.flatMap((town) => {
      const [was, now] = [zipListWords(zipsOfTown(a, town)), zipListWords(zipsOfTown(b, town))]
      return was === now ? [] : [{ field: `serviceArea.${town}`, from: was, to: now }]
    })
  }
  if (section === "bookingLimits") {
    const a = before as z.infer<typeof BookingLimits>
    const b = after as z.infer<typeof BookingLimits>
    return BOOKING_LIMIT_KEYS.filter((k) => a[k] !== b[k]).map((k) => ({ field: `bookingLimits.${k}`, from: String(a[k]), to: String(b[k]) }))
  }
  if (section === "jev") {
    const [a, b] = [before as z.infer<typeof Jev>, after as z.infer<typeof Jev>]
    return [{ field: "jev.monthlyUsd", from: usdWords(a.monthlyUsd), to: usdWords(b.monthlyUsd) }]
  }
  if (section === "reviewCount") return [{ field: "reviewCount", from: String(before), to: String(after) }]
  if (section === "closedDates") {
    const a = before as z.infer<typeof ClosedDates>
    const b = after as z.infer<typeof ClosedDates>
    const list = (days: string[]) => clip(days.join(", ")) || "None"
    return [
      ...(same(a.dates, b.dates) ? [] : [{ field: "closedDates.dates", from: list(a.dates), to: list(b.dates) }]),
      ...(same(a.yearly, b.yearly) ? [] : [{ field: "closedDates.yearly", from: list(a.yearly.map(monthDayWords)), to: list(b.yearly.map(monthDayWords)) }]),
    ]
  }
  if (section === "bookingNotice") {
    const [a, b] = [before, after] as z.infer<typeof BookingNotice>[]
    return [{ field: "bookingNotice.days", from: `${a!.days} days`, to: `${b!.days} days` }]
  }
  if (section === "jobberCalendar") {
    const [a, b] = [before, after] as z.infer<typeof JobberCalendar>[]
    return [
      ...(a!.refreshMinutes === b!.refreshMinutes ? [] : [{ field: "jobberCalendar.refreshMinutes", from: `${a!.refreshMinutes} minutes`, to: `${b!.refreshMinutes} minutes` }]),
      ...(a!.alertHours === b!.alertHours ? [] : [{ field: "jobberCalendar.alertHours", from: `${a!.alertHours} hours`, to: `${b!.alertHours} hours` }]),
    ]
  }
  if (section === "startEvery") {
    const [a, b] = [before, after] as z.infer<typeof StartEveryShape>[]
    return VisitKind.options.flatMap((kind) => {
      const [was, now] = [a![kind] ?? GRID_MINUTES, b![kind] ?? GRID_MINUTES]
      return was === now ? [] : [{ field: `startEvery.${kind}`, from: `${was} minutes`, to: `${now} minutes` }]
    })
  }
  const words = (value: unknown) => (Array.isArray(value) ? (value as string[]).join(", ") : `${value} percent`)
  return [{ field: section, from: clip(words(before)), to: clip(words(after)) }]
}

export const settingsGet = defineHandler({
  name: "settings.get",
  tech: "open", method: "GET", path: "/settings", scope: "read",
  summary: "The scheduling windows, buffers, city orders, message templates, billing, Season Pass timing, how long before a visit the customer may still change it online, the business's own details (company), the ZIP codes served (serviceArea), the Google review count (reviewCount), how many bookings and requests the website takes, how long a tapped time is held and how fast a caller with no sign-in may ask (bookingLimits; send only the ones that change), the days the company is closed (closedDates), the notice a customer's booking needs (bookingNotice), how often the Jobber calendars are read again (jobberCalendar), the minutes between a kind's offered start times (startEvery; send only the kinds that change) and what Jev may spend in a month (jev). People and areas have their own resources.",
  input: z.object({}), output: SettingsOut,
  async run(ctx) {
    const [org, confirmed] = await Promise.all([load(ctx), isConfirmed(ctx)])
    return settingsOut(org, confirmed)
  },
})

export const settingsUpdate = defineHandler({
  name: "settings.update",
  tech: "deny", method: "PATCH", path: "/settings", scope: "admin",
  summary: "Change one section of the settings. The change is written to the change log with who made it.",
  input: z.object({ section: z.enum(Object.keys(SECTIONS) as [Section, ...Section[]]), value: z.unknown().describe("The new value; its shape depends on the section (see settings.get).") }),
  output: SettingsOut,
  async run(ctx, input) {
    const parsed = SECTIONS[input.section].safeParse(input.value)
    if (!parsed.success)
      throw new ApiError("invalid", `The value does not fit ${input.section}`, parsed.error.issues.map((i) => ({ path: ["value", ...i.path].join("."), message: i.message })))
    const org = await load(ctx)
    const before = input.section === "billing" ? billingOf(org.settings) : input.section === "seasonPass" ? seasonPassOf(org.settings.seasonPass) : input.section === "changeOnline" ? changeOnlineOf(org.settings) : input.section === "company" ? companyOut(org.settings) : input.section === "serviceArea" ? serviceAreaOut(org.settings) : input.section === "reviewCount" ? reviewCountOf(org.settings) : input.section === "closedDates" ? closedDatesOf(org.settings) : input.section === "bookingNotice" ? bookingNoticeOf(org.settings) : input.section === "jobberCalendar" ? jobberCalendarOf(org.settings) : input.section === "startEvery" ? startEveryOf(org.settings) : input.section === "bookingLimits" ? bookingLimitsOf(org.settings) : input.section === "jev" ? jevSettingsOf(org.settings) : input.section === "messages" ? messagesWith(org.settings.messages) : org.settings[input.section]
    // Settings › Services saves three of the Season Pass fields; the ones it does not show keep their saved values, and so does a limit or the name in texts when the call leaves it out.
    const value = input.section === "seasonPass" || input.section === "bookingLimits" || input.section === "company" || input.section === "startEvery" ? { ...(before as object), ...(parsed.data as object) } : parsed.data
    if (input.section === "company") {
      const c = value as z.infer<typeof CompanyShape>
      if (c.textsName === textSafe(c.name)) delete c.textsName
    }
    if (input.section === "bookingLimits") {
      const problem = bookingLimitsProblem(value as BookingLimitsSettings)
      if (problem) throw new ApiError("invalid", `The value does not fit ${input.section}`, [{ path: "value", message: problem }])
    }
    if (input.section === "seasonPass") {
      const problem = seasonPassProblem(value as SeasonPassSettings)
      if (problem) throw new ApiError("invalid", `The value does not fit ${input.section}`, [{ path: "value", message: problem }])
    }
    const leaves = changedLeaves(input.section, before, value)
    if (leaves.length === 0) return settingsOut(org, await isConfirmed(ctx))
    const settings = { ...org.settings, [input.section]: value }
    // only this section's key is written (jsonb merge in the database): a whole-value write took every other key back to what this call read, losing a save made in between
    await ctx.db.update(s.organization).set({ settings: sql`${s.organization.settings} || ${JSON.stringify({ [input.section]: value })}::jsonb` }).where(eq(s.organization.id, org.id))
    await logSettingsChanges(ctx, leaves)
    if (input.section === "bookingLimits") forgetBrakeLimits() // the in-memory brakes keep them for a minute
    if (input.section === "company" || input.section === "reviewCount") revalidateSiteFacts() // the website shows the company's details (src/lib/site/facts.ts)
    return settingsOut({ ...org, settings }, true)
  },
})

const ChangeOut = z.object({ id: Id, at: Iso, who: z.string(), field: z.string(), from: z.string(), to: z.string() })

/** Change log rows, newest first. */
const changeRows = (ctx: Ctx, where: ReturnType<typeof and>, limit: number) =>
  ctx.db
    .select()
    .from(s.settingsChange)
    .where(and(eq(s.settingsChange.organizationId, ctx.organizationId), where))
    .orderBy(desc(s.settingsChange.createdAt), desc(s.settingsChange.id))
    .limit(limit)
const changeOut = (r: typeof s.settingsChange.$inferSelect) => ({ id: r.id, at: r.at.toISOString(), who: r.byEmail, field: r.field, from: r.fromValue, to: r.toValue })

/** The newest lines of the change log as `settings.changes.list` answers them, in one pass (at most `WHOLE_LIST_CAP`): the admin's data load. */
export const allSettingsChanges = async (ctx: Ctx) => (await changeRows(ctx, undefined, WHOLE_LIST_CAP)).map(changeOut)

export const settingsChangesList = defineHandler({
  name: "settings.changes.list",
  tech: "deny", method: "GET", path: "/settings/changes", scope: "read",
  summary: "The settings change log, newest first: who changed which field, from what to what.",
  input: z.object(pageInput), output: page(ChangeOut),
  async run(ctx, input) {
    const rows = await changeRows(ctx, afterTimeCursor(s.settingsChange.createdAt, s.settingsChange.id, input.cursor), input.limit + 1)
    const result = cursorPage(rows, input.limit, timeCursor)
    return { data: result.data.map(changeOut), next_cursor: result.next_cursor }
  },
})
