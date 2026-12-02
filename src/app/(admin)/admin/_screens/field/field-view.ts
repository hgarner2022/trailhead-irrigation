// The words and shapes the field blocks are handed, from the model's stops (pure). Nothing here moves money or invents a word: the money words come from `moneyWordOf`, the window from `timeWords`.
import type { StopCardData, FieldTone } from "@/components/blocks/field"
import { accessLine, directionsUrl, smsHref, type FieldStop } from "./field-model"
import { telHref } from "@/components/blocks/CustomerCard"
import { areaIndexOf } from "@/components/blocks/area-colours"
import { longDay } from "@/lib/admin/format"
import type { AreaGroup } from "@/lib/admin/types"

/** "10 am to 12 pm" gives "10 am"; "9 to 11 am" gives "9 am" (the suffix is shared); Any time stays. */
export function timeOf(stop: Pick<FieldStop, "window">): string {
  const m = stop.window.match(/^(\d{1,2}(?::\d{2})?)(\s[ap]m)? to \d{1,2}(?::\d{2})?(\s[ap]m)$/)
  return m ? `${m[1]}${m[2] ?? m[3]}` : stop.window.split(" to ")[0]!
}

export function cardOf(stop: FieldStop): StopCardData {
  return {
    id: stop.id,
    street: stop.street,
    town: stop.town,
    customer: stop.customer,
    firstName: stop.firstName,
    service: stop.service,
    window: stop.window,
    ...(stop.phone ? { phone: stop.phone, callHref: telHref(stop.phone), textHref: smsHref(stop.phone) } : {}),
    ...(stop.yard?.gateCode ? { gateCode: stop.yard.gateCode } : {}),
    ...(stop.yard?.accessNote ? { accessNote: stop.yard.accessNote } : {}),
    ...(stop.yard?.mustBeHome ? { mustBeHome: true } : {}),
    directionsHref: directionsUrl(stop),
  }
}

const TONE: Record<string, FieldTone> = { paid: "good", owed: "warn", overdue: "bad", failed: "bad", "bill-sent": "info" }

/** The one state a row carries: a done stop's money word, or Late. */
export function rowState(stop: Pick<FieldStop, "done" | "money" | "moneyWord">, past: boolean): { tone: FieldTone; label: string } | undefined {
  if (stop.done) return { tone: TONE[stop.money] ?? "quiet", label: stop.moneyWord || "Complete" }
  return past ? { tone: "warn", label: "Late" } : undefined
}

/** Controller, backflow and zones: what the yard has beyond the way in (the gate code and the access note are the callout's). */
export function yardFacts(stop: Pick<FieldStop, "yard">): { label: string; value: string }[] {
  const y = stop.yard
  if (!y) return []
  return [
    ["Controller", y.controller],
    ["Backflow", y.backflowLocation],
    ["Zones", y.zones ? String(y.zones) : undefined],
    ["Contact", y.contactName ? [y.contactName, y.contactPhone].filter(Boolean).join(", ") : undefined],
  ].filter((f): f is [string, string] => Boolean(f[1])).map(([label, value]) => ({ label, value }))
}

export { accessLine }

/** One of Today's rows as the admin's `TodayVisitRow` takes it, in the field's layout (the street first; the admin's town colour bar; the stop number). A pill only when the state is not the expected one: a done visit says its money word, nothing else says anything. */
export function todayRowOf(stop: FieldStop & { route: number }, areas: AreaGroup[] = []) {
  return {
    id: stop.id,
    window: timeOf(stop),
    street: stop.street,
    firstName: stop.firstName,
    town: stop.town,
    service: stop.service,
    personName: "",
    initials: "",
    areaIndex: areaIndexOf(stop.town, areas),
    work: stop.done ? ("done" as const) : ("scheduled" as const),
    workLabel: stop.done ? "Complete" : "Scheduled",
    money: stop.money,
    moneyWord: stop.moneyWord,
    route: stop.route,
    pills: { work: false },
  }
}

/** The exact text On my way sends, in the words the job flow already shows (`design/JobFlow.tsx`): shown in the sheet before it goes (the teardown's pattern 7). */
export const onMyWayText = (who: string, street: string) => `Trailhead: ${who} is on the way to ${street}.`

/** The stop in one line for a thread's header: "Today, 10 am to 12 pm, 206 Coal Creek Dr" (the day's word is Today on the app's day, else the weekday and date). */
export const stopLine = (stop: Pick<FieldStop, "day" | "window" | "street">, today: string): string => `${stop.day === today ? "Today" : longDay(stop.day)}, ${stop.window.toLowerCase() === "any time" ? "any time" : stop.window}, ${stop.street}`
