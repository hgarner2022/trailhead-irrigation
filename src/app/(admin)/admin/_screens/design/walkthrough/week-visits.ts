// The walkthrough's week, from ONE source (Dec 3 2026, `docs/plans/2026-12-03-holistic-audit.md` section 1): every record is a visit of the week of Mon Nov 9; today is Thu Nov 12. The visits of Ryan and Aaron are
// the SAME visits the team app shows (`src/lib/admin/fixtures/world.ts`: customer, street, town, service, start, length, price, who, done and paid), so the two prototypes cannot disagree; only the days before
// today, which the team app does not show, are written here. The calendar draws it, the Jobs grid row reads its day and who, and the job page's Day, Time and Who are written from it (`weekFacts`).
// A visit that has a day has an exact start time, never "Any time" (Hannah, Dec 3 2026). Its length and price are the catalogue's (`worldVisit`).
import { SAMPLE_TODAY, WORLD_VISITS, clientName, worldClient, worldVisit } from "@/lib/admin/fixtures/world"
import type { Visit } from "@/lib/admin/types"

export const WEEK_TODAY = SAMPLE_TODAY
export type WeekWho = "Ryan Garner" | "Aaron Lee"
export interface WeekVisit {
  id: string
  /** an id already in the Jobs grid keeps its row; otherwise a new row is made for `name` */
  isNew: boolean
  name: string
  /** the snapshot client this person is, when the team app knows them (its sample points are theirs) */
  clientId?: string
  service: "Sprinkler repair" | "Fall blowout"
  property: string
  day: string
  /** minutes from midnight; a visit with a day always has one */
  start: number
  minutes: number
  who: WeekWho
  /** whole dollars, the catalogue's price for the service and the yard */
  price: number
  done?: boolean
  /** how a done visit was paid, when it was; a done visit with none is unpaid */
  paidBy?: "venmo" | "check" | "card"
  /** the day was left open on an earlier day and never marked complete */
  late?: boolean
  waiting?: boolean
  /** a visit of a Season Pass (its job is the pass, "Season Pass 2026") */
  pass?: boolean
  /** moved and the customer has not been notified: where it was */
  was?: { day: string; start: number }
}

const R: WeekWho = "Ryan Garner"
const A: WeekWho = "Aaron Lee"
const h = (hh: number, mm = 0) => hh * 60 + mm
const toMin = (t: string) => h(Number(t.slice(0, 2)), Number(t.slice(3, 5)))

/** The days before today, which only the office shows: two visits finished earlier this week (the rest of the old jobs were done and billed before it). Length and price are the catalogue's. */
const earlier = (id: string, name: string, property: string, day: string, start: string, who: WeekWho, zones: number, paidBy?: WeekVisit["paidBy"]): WeekVisit => {
  const v = worldVisit(id, { kind: "blowout", scheduledOn: day, startTime: start, status: "completed", completedOn: day, property: { mustBeHome: false, zones } })
  return { id, isNew: id.startsWith("w-"), name, service: "Fall blowout", property, day, start: toMin(start), minutes: v.minutes ?? 30, who, price: v.price ?? 0, done: true, ...(paidBy ? { paidBy } : {}) }
}

/** A visit of the team app's world, as a week record. Its job is `job-<visit id>`. */
function fromWorld(v: Visit): WeekVisit {
  const c = worldClient(v.clientId)!
  const who = (v.personName ?? "") as WeekWho
  const paid = v.payments?.[0]?.method
  return {
    id: v.jobId ?? `job-${v.id}`,
    isNew: true,
    name: clientName(c),
    clientId: v.clientId,
    service: v.kind === "repair" ? "Sprinkler repair" : "Fall blowout",
    property: `${c.address}, ${v.town}`,
    day: v.scheduledOn!,
    start: toMin(v.startTime!),
    minutes: v.minutes ?? 30,
    who,
    price: v.price ?? 0,
    ...(v.isPass ? { pass: true } : {}),
    ...(v.status === "completed" ? { done: true, ...(paid === "venmo" || paid === "check" || paid === "card" ? { paidBy: paid } : {}) } : {}),
    ...(v.status !== "completed" && v.scheduledOn! < SAMPLE_TODAY ? { late: true } : {}),
  }
}

// Two states the Schedule draws, laid over visits of the shared world: one waiting on the customer, one moved with the customer not told yet (where it was).
const OVERLAY: Record<string, Partial<WeekVisit>> = { "job-w2": { waiting: true }, "job-rw1": { was: { day: "2026-11-13", start: h(8, 30) } } }

export const WEEK_VISITS: WeekVisit[] = [
  earlier("w-ravi", "Ravi Shah", "8 Willow Dr, Firestone", "2026-11-09", "09:00", R, 6, "check"),
  earlier("g-greg", "Greg Olsen", "5 Birch Ln, Erie", "2026-11-10", "08:30", A, 8),
  ...WORLD_VISITS.map((v) => ({ ...fromWorld(v), ...(OVERLAY[v.jobId ?? ""] ?? {}) })),
]

export const weekVisitOf = (id: string) => WEEK_VISITS.find((x) => x.id === id)

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const dayParts = (iso: string) => {
  const d = new Date(`${iso}T12:00:00Z`)
  return { wd: DAYS[d.getUTCDay()]!, mon: MONTHS[d.getUTCMonth()]!, n: d.getUTCDate() }
}
/** "Tue, Nov 10" */
export const weekDayShort = (iso: string) => { const p = dayParts(iso); return `${p.wd}, ${p.mon} ${p.n}` }
const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`

/** The Day, Time and Who the job page shows, written from the record: Today reads "Today, Thu Nov 12"; a done visit reads when it was finished. */
export function weekFacts(w: WeekVisit): { day: string; time: string; who: string } {
  const p = dayParts(w.day)
  const day = w.day === WEEK_TODAY ? `Today, ${p.wd} ${p.mon} ${p.n}` : weekDayShort(w.day)
  const time = w.done ? `Complete at ${clock(w.start + w.minutes)}` : clock(w.start)
  return { day, time, who: w.who }
}

/** What the Jobs grid's Next column says: Today, or "Fri, Nov 13"; a done visit has none. */
export const weekNext = (w: WeekVisit) => (w.done ? "None" : w.day === WEEK_TODAY ? "Today" : weekDayShort(w.day))
