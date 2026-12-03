// Activity (the bell on Home; Jobber's Activity feed, Dec 3 2026): what happened, newest first, grouped Today and Earlier. Pure. It is built ONLY from the office's own events: the kinds are `src/lib/events/kinds.ts`, the sentence of each is
// `eventWords` and the order is `timelineOf`, so the phone says exactly what the office's Notes and history says. The sample events are the sample world's (field-fixture): each is about one of its visits. An admin reads everyone's; a tech reads
// only the events on his own visits, through the office's tech rule (`techEvent`: no money kinds, no amounts, no emails).
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { techEvent } from "@/lib/events/words"
import { timelineOf, type TimelineEvent } from "@/lib/events/timeline"
import type { EventKind } from "@/lib/events/kinds"

export interface ActivityEvent extends TimelineEvent {
  kind: EventKind
  visitId: string
  customerId: string
}

const RYAN = { who: "ryan@trailheadirrigation.com", whoName: "Ryan Garner" }
const AARON = { who: "aaron@trailheadirrigation.com", whoName: "Aaron Lee" }
const ev = (id: string, at: string, kind: EventKind, visitId: string, customerId: string, by: typeof RYAN | { who: string; whoName?: string }, detail: Record<string, unknown> = {}): ActivityEvent => ({ id, at, kind, visitId, customerId, detail, ...by })

/** The sample world's events, in no order (Thursday, November 12 is today; Mountain time is seven hours behind the Z). */
export const ACTIVITY_EVENTS: readonly ActivityEvent[] = [
  ev("ev-a1", "2026-11-12T15:38:00Z", "visit.photo_added", "f1", "c1", AARON),
  ev("ev-a2", "2026-11-12T15:40:00Z", "visit.done", "f1", "c1", AARON, { name: "Fall blowout", paidBy: "venmo" }),
  ev("ev-a3", "2026-11-12T15:41:00Z", "payment.succeeded", "f1", "c1", AARON, { amount: 95, method: "venmo", name: "Fall blowout" }),
  ev("ev-y1", "2026-11-12T16:05:00Z", "visit.done", "r1", "c19", RYAN, { name: "Fall blowout", paidBy: "venmo" }),
  ev("ev-y2", "2026-11-12T16:06:00Z", "payment.succeeded", "r1", "c19", RYAN, { amount: 95, method: "venmo", name: "Fall blowout" }),
  ev("ev-y3", "2026-11-12T17:15:00Z", "visit.done", "r2", "c37", RYAN, { name: "Fall blowout" }),
  ev("ev-a4", "2026-11-10T16:05:00Z", "note", "f3", "c2", RYAN, { text: "Dog in the yard, ring the bell first." }),
  ev("ev-a5", "2026-11-09T15:00:00Z", "visit.scheduled", "f2", "c3", RYAN, { name: "Fall blowout", day: "2026-11-12" }),
  ev("ev-a6", "2026-11-10T18:00:00Z", "visit.moved", "f4", "c5", RYAN, { name: "Fall blowout", from: "2026-11-11", day: "2026-11-12", startTime: "14:45" }),
  ev("ev-y4", "2026-11-10T17:00:00Z", "job.sold", "r4", "c24", { who: "system" }, { name: "Fall blowout", source: "site" }),
  ev("ev-y5", "2026-11-09T17:30:00Z", "visit.scheduled", "r3", "c65", RYAN, { name: "Repair", day: "2026-11-12" }),
]

export interface ActivityRow {
  id: string
  at: string
  /** "Aaron: Fall blowout marked done, paid by Venmo" */
  text: string
  visitId: string
  customerId: string
  group: "Today" | "Earlier"
  /** the Mountain day it happened on, "2026-11-11" */
  day: string
}

/** The feed: the events this person may read, as the office's words, newest first, grouped by Mountain day. `ownVisitIds` is the visits a tech has had (an admin passes none and reads all). */
export function activityFor(role: "admin" | "tech", ownVisitIds: ReadonlySet<string>, today: string, events: readonly ActivityEvent[] = ACTIVITY_EVENTS): { today: ActivityRow[]; earlier: ActivityRow[] } {
  const allowed = events.flatMap((e) => (role === "admin" ? [e] : ownVisitIds.has(e.visitId) ? [techEvent(e)].filter((x): x is ActivityEvent => x !== null) : []))
  const by = new Map(allowed.map((e) => [e.id, e]))
  const rows = timelineOf(allowed, []).map((l): ActivityRow => {
    const e = by.get(l.id)!
    // a photo's line is the actor beside "added a photo"; every other line is the sentence alone with its actor in front
    return { id: l.id, at: l.at, text: `${l.actor}: ${l.what}`, visitId: e.visitId, customerId: e.customerId, group: dayOf(l.at, TIME_ZONE) === today ? "Today" : "Earlier", day: dayOf(l.at, TIME_ZONE) }
  })
  return { today: rows.filter((r) => r.group === "Today"), earlier: rows.filter((r) => r.group === "Earlier") }
}
