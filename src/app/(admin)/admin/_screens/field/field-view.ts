// The words and shapes the field blocks are handed, from the model's stops (pure). Nothing here moves money or invents a word: the money words come from `moneyWordOf`, the start from `startWords`.
import type { StopCardData, FieldTone } from "@/components/blocks/field"
import { accessLine, directionsUrl, type FieldStop } from "./field-model"
import { textOpening } from "@/sms/opening"
import { telHref } from "@/components/blocks/CustomerCard"
import { personStyle } from "@/components/blocks/time-grid-style"
import { areaIndexOf } from "@/components/blocks/area-colours"
import { longDay } from "@/lib/admin/format"
import type { AreaGroup } from "@/lib/admin/types"

/** The start as a row shows it: "10 am", "9:30 am", "Any time" (the stop's window is the start, never a range). */
export const timeOf = (stop: Pick<FieldStop, "window">): string => stop.window

export function cardOf(stop: FieldStop): StopCardData {
  return {
    id: stop.id,
    street: stop.street,
    town: stop.town,
    customer: stop.customer,
    firstName: stop.firstName,
    service: stop.service,
    window: stop.span ?? stop.window,
    ...(stop.phone ? { phone: stop.phone, callHref: telHref(stop.phone) } : {}),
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
export const onMyWayText = (who: string, street: string) => `${textOpening(undefined, who)} I'm on the way to ${street}.`

/** The stop in one line for a thread's header: "Today, 10 am, 206 Coal Creek Dr" (the day's word is Today on the app's day, else the weekday and date). */
export const stopLine = (stop: Pick<FieldStop, "day" | "window" | "street">, today: string): string => `${stop.day === today ? "Today" : longDay(stop.day)}, ${stop.window.toLowerCase() === "any time" ? "any time" : stop.window}, ${stop.street}`

/** Who a row belongs to when the list holds more than one person: the colour of their edge (the office Schedule's own person colour, `personStyle`) and their name as stored. Left out, a row has no edge and no name. */
export type Whose = (id: string) => { edge: string; name: string } | undefined

/** "Good morning, Ryan": the Home title, by the hour of the app's clock (minutes after midnight, Mountain; a story fixes it) and the signed-in person's first name. */
export const greetingFor = (minutes: number, firstName: string): string => `${minutes < 12 * 60 ? "Good morning" : minutes < 17 * 60 ? "Good afternoon" : "Good evening"}, ${firstName}`

/** `Whose` for a list of more than one person: the person's colour edge (the office Schedule's `personStyle`, by position in `people`) and their name as stored. */
export const whoseOf = (stops: readonly FieldStop[], people: readonly { id: string; name: string }[], personOf: (s: FieldStop) => string): Whose => (id) => {
  const s = stops.find((x) => x.id === id)
  const i = s ? people.findIndex((p) => p.id === personOf(s)) : -1
  return i < 0 ? undefined : { edge: personStyle(i).bar, name: people[i]!.name }
}

/** A person's colour is their place in the organisation's list, the same everywhere (pin, row edge, People dot): Ryan first (orange), Aaron second (navy). */
export const personColourIndex = (personId: string | undefined): number => (personId === "person_truck-2" ? 1 : 0)
