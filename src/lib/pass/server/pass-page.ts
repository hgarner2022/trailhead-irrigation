import "server-only"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { passesGet, passesInspectionDays, passesList } from "@/api/v1/passes/handlers"
import { customersMe } from "@/api/v1/portal/me"
import { currentPasses } from "@/lib/pass/current"
import { visitsAreaDays } from "@/api/v1/visits/handlers"
import { today } from "@/api/v1/shared"
import { passFromApi } from "@/app/(account)/account/pass/pass-from-api"
import type { Pass } from "@/lib/admin/types"
import { timeShown } from "@/lib/portal/window-told"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { timeOffersOf } from "@/lib/portal/time-offers"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { loadCompany } from "@/lib/settings/server/company"
import { loadVisitFacts } from "@/lib/messaging/data"
import { calendarLinks } from "@/emails/calendar"
import { readAppUrl } from "@/lib/env"
import type { SeasonTiming } from "@/lib/settings/season-windows"

const SEASONS_SHOWN = 6

export interface PassPageData {
  /** the current pass; with a pass for each of two homes, the first home's */
  pass: Pass
  /** the current pass of every other home, each named by its street (`Pass.at`); empty for one home */
  others: Pass[]
  /** every pass the customer has held, newest first, the current one included */
  passes: Pass[]
  /** ISO day the season line reads its marker from */
  today: string
  /** the days on offer for each turn-on and blowout that is booked or waiting for a day: what "Change your day" shows */
  pickDays: Partial<Record<"turn-on" | "blowout", string[]>>
}

/**
 * What the customer's pass page shows, read through the API with the caller's own principal: `passes.list` (a customer sees
 * only their own), `passes.get` for each season, and `visits.areaDays` for the turn-on and blowout still open, so any customer can change a day.
 * Null when the caller holds no pass; a pass still pending (checkout unfinished) does not count. `pickDays: false` skips the area-day reads, for the
 * account's Home, which shows only the pass card and its season line.
 */
export async function loadPassPage(ctx: Ctx, options: { pickDays?: boolean } = {}): Promise<PassPageData | null> {
  const list = await callApi(ctx, passesList, { limit: 50 })
  const held = list.data.filter((p) => p.status !== "pending").sort((a, b) => b.season - a.season).slice(0, SEASONS_SHOWN)
  if (held.length === 0) return null
  const loaded = await Promise.all(held.map((p) => callApi(ctx, passesGet, { id: p.id })))
  // A stacked estimate is not a promise: a start time reaches the customer once the day-before text for that day exists, or at once when somebody chose it (`timeShown`).
  const shown = await timeShown(ctx.db, ctx.organizationId, loaded.flatMap((p) => p.visits))
  const details = loaded.map((p) => ({ ...p, visits: p.visits.map((v) => (shown.has(v.id) ? v : { ...v, startTime: null })) }))
  const timing = await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })
  const homes = new Set(held.map((p) => p.propertyId)).size > 1 ? (await callApi(ctx, customersMe, {})).properties : []
  const streetOf = (id: string) => homes.filter((h) => h.id === id).map((h) => [h.address, h.town].filter(Boolean).join(", "))[0]
  const passes = details.map((d) => ({ ...passFromApi(d, timing), ...(streetOf(d.propertyId) ? { at: streetOf(d.propertyId) } : {}) }))
  const [pass, ...others] = currentPasses(passes, { homes: homes.map((h) => h.id) }) as [Pass, ...Pass[]]
  // Google's calendar link says what the visit page's and the messages' say: the street and the visit's own length (`loadVisitFacts`), never the town and a default two hours.
  const ahead = [pass, ...others].flatMap((p) => p.visits).filter((v) => v.id && v.scheduledOn && !v.completedAt)
  if (ahead.length > 0) {
    const [company, origin] = [await loadCompany(ctx.db, ctx.organizationId), readAppUrl()]
    await Promise.all(
      ahead.map(async (v) => {
        const facts = await loadVisitFacts(ctx.db, v.id!, origin)
        if (facts) v.googleCalendarUrl = calendarLinks(facts, company).googleHref
      }),
    )
  }
  const current = details.find((d) => d.id === pass.id)!
  const pickDays: PassPageData["pickDays"] = {}
  if (options.pickDays !== false && current.status === "active") {
    for (const v of current.visits) {
      if ((v.kind === "turn-on" || v.kind === "blowout") && (v.status === "unscheduled" || v.status === "scheduled")) {
        // A booked day inside the two-day cut-off (or past) is refused for a customer: no days on offer, and the page says to call.
        const days = await callApi(ctx, visitsAreaDays, { id: v.id }).then((r) => r.days, () => [])
        // A booked visit keeps its entry even when empty, so its Change your day says to call; a visit with no day is offered days only when there are some.
        if (days.length > 0 || v.status === "scheduled") pickDays[v.kind] = days
      }
    }
  }
  return { pass, others, passes, today: today(ctx), pickDays }
}

export interface InspectionChoiceData {
  /** the season dates and timing numbers Settings holds: the dialog's day-or-Preference rule reads them, as the booking form does */
  timing: SeasonTiming
  /** the server's open days and start times for the inspection on this pass's yard (empty when it takes a Preference, already has one, or cannot be added any more) */
  days: DayTimeOffer[]
}

/**
 * What "Add July inspection" on the pass page offers, read through the API as the customer: `passes.inspectionDays` (the booking form's rule on the pass's season and yard), turned into the
 * calendar's days, and the saved timing (`loadSeasonTiming`). Never sample days: a refusal (the pass has the inspection, or it is too late) is simply no days.
 */
export async function loadInspectionChoice(ctx: Ctx, pass: Pick<Pass, "id" | "visits">): Promise<InspectionChoiceData> {
  const timing = await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })
  if (pass.visits.some((v) => v.kind === "inspection")) return { timing, days: [] }
  const answer = await callApi(ctx, passesInspectionDays, { id: pass.id }).catch(() => null)
  return { timing, days: answer?.mode === "exact" ? timeOffersOf(answer.data) : [] }
}
