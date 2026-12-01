// The field Schedule's calendar (Dec 1 2026, parity matrix S1 to S5): the office phone Schedule (`SchedulePrototype`) run over the signed-in person's own visits. A tech's world is only their own
// schedule and one person, so the People control is not drawn; an admin's holds themselves and the team, and the control opens with Me and Everyone. A visit sent "Later" from Not done is
// added to Unscheduled so it can be placed from the phone. Pure; Storybook fixtures only.
import { createWorldStore, type WorldStore } from "../design/schedule-world-store"
import { initialState, pointNear } from "../design/schedule-prototype-data"
import type { Meta, ProtoJob, ProtoWorld } from "../design/schedule-prototype-model"
import type { GridBlock } from "@/components/blocks/time-grid-model"
import type { Person, VisitKind } from "@/lib/admin/types"
import type { FieldStop } from "./field-model"

const KIND: Record<string, VisitKind> = { "Spring turn-on": "turn-on", "Fall blowout": "blowout", Repair: "repair", "Mid-season inspection": "inspection" }
const kindOf = (service: string): VisitKind => KIND[service] ?? "other"
const minutesOf = (s: FieldStop) => (s.opens !== null && s.ends !== null ? s.ends - s.opens : kindOf(s.service) === "repair" ? 60 : 90)

/** A stop as the calendar's block; a stop with no opening time is Any time. */
export const blockOfStop = (s: FieldStop, personId: string, id = s.id): GridBlock => ({
  id, day: s.day, personId, start: s.opens, minutes: minutesOf(s), title: s.street.replace(/^\d+\s+/, ""), name: s.firstName, kind: kindOf(s.service), town: s.town, service: s.service, done: s.done || undefined,
})
const metaOfStop = (s: FieldStop, id: string): Meta => ({ customer: s.customer, phone: s.phone, ...pointNear(s.town, id) })

/** The job a visit sent "Later" becomes in Unscheduled. */
export const jobOfStop = (s: FieldStop, today: string): ProtoJob => {
  const minutes = minutesOf(s)
  return { id: s.id, customer: s.customer, town: s.town, service: s.service, length: minutes % 60 === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)} h ` : ""}${minutes % 60} min`, minutes, kind: kindOf(s.service), street: s.street.replace(/^\d+\s+/, ""), addedOn: today, phone: s.phone, ...pointNear(s.town, s.id) }
}

/** A person who takes visits: the working days and hours the Schedule reads (Settings, People holds them in the product). */
export const takesVisits = (p: Person): Person => ({ ...p, truck: p.truck ?? p.name, workingDays: p.workingDays.length ? p.workingDays : ["mon", "tue", "wed", "thu", "fri"], hoursStart: p.hoursStart ?? "08:00", hoursEnd: p.hoursEnd ?? "17:00" })

export interface FieldWorldInput {
  /** the signed-in person's own stops */
  stops: readonly FieldStop[]
  me: Person
  /** an admin also sees the team: each other person with the stops of theirs */
  team?: { person: Person; stops: readonly FieldStop[] }[]
  today: string
  nowMinutes: number
}

/** The ids a team member's visit carries on the shared calendar, so two people may hold the same fixture stop. */
export const TEAM_PREFIX = "tt-"
export const stopIdOf = (id: string) => (id.startsWith(TEAM_PREFIX) ? id.slice(TEAM_PREFIX.length) : id)

export function fieldWorld({ stops, me, team = [], today, nowMinutes }: FieldWorldInput): ProtoWorld {
  const visits: GridBlock[] = stops.map((s) => blockOfStop(s, me.id))
  const meta: Record<string, Meta> = Object.fromEntries(stops.map((s) => [s.id, metaOfStop(s, s.id)]))
  for (const { person, stops: theirs } of team) {
    for (const s of theirs) {
      const id = `${TEAM_PREFIX}${s.id}`
      visits.push(blockOfStop(s, person.id, id))
      meta[id] = metaOfStop(s, id)
    }
  }
  return { today, now: { day: today, minutes: nowMinutes }, people: [me, ...team.map((t) => t.person)].map(takesVisits), visits, meta, unscheduled: [], timeOff: [] }
}

/** The calendar's store: made once for the session so a visit sent Later, a placement and a Mark done reach the same Schedule. */
export const fieldStore = (world: ProtoWorld): WorldStore => createWorldStore(() => initialState({ visits: world.visits, unscheduled: world.unscheduled, meta: world.meta, timeOff: world.timeOff, was: world.was }))
