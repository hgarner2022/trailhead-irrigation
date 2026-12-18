import { fixtureCalendarDays, type DayTimeOffer } from "./day-time"
import { nextVisitPlan } from "./pass-visits"
import type { SeasonTiming } from "@/lib/settings/season-windows"

/**
 * Sample open days for "Add July inspection" in the stories and the walkthrough, standing in for the server's `passes.inspectionDays`: from the later of tomorrow and the day July opens to the day it
 * closes, only when the inspection is booked on a day today. The live account page never reads this (`inspection-sample.test.ts` holds it to that).
 */
export function sampleInspectionDays(today: string, timing?: SeasonTiming): DayTimeOffer[] {
  const plan = nextVisitPlan("inspection", today, timing)
  if (plan.mode !== "exact") return []
  const tomorrow = new Date(new Date(`${today}T12:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10)
  return fixtureCalendarDays(60, plan.opens > tomorrow ? plan.opens : tomorrow, plan.closes)
}
