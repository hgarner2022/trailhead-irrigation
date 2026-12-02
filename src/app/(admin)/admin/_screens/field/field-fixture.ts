// The tech view's stories data: Tech Two's Thursday, November 12, 2026 (the person the snapshot has as a tech), built on the snapshot's own
// customers and streets, read through `fieldStopsFor` exactly as the screens would read live data. Five stops in route order: one done and paid,
// the next one (a Season Pass with a card on file and a gate code), a repair at Any time, and two blowouts this afternoon. The gate codes,
// notes and phone numbers are invented for the stories; the 555 numbers ring nowhere.
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { Message } from "@/lib/admin/types"
import type { AdminData, AdminPayment, Client, SoldJob, Visit } from "@/lib/admin/types"
import type { PhotoItem } from "@/lib/photos/types"
import type { TimelineLine } from "@/lib/events/timeline"
import { fieldStopsFor, type FieldStop } from "./field-model"

const snap = snapshot as AdminData

/** the admin's areas, for the town colour bar on each row of My day */
export const AREAS = snap.settings.areas

// the snapshot's second person is the placeholder "Tech Two"; the field stories give them a real name, so a preview reads "Aaron is on the way", never "Tech is on the way"
export const TECH = { id: "person_truck-2", name: "Aaron Lee", initials: "AL" }
/** 11:20 am Mountain on Thursday, November 12, 2026 */
export const NOW = "2026-11-12T18:20:00Z"
/** 12:30 pm the same day: the 10 to 12 visit is past its window */
export const LATE_NOW = "2026-11-12T19:30:00Z"
export const TODAY = "2026-11-12"

const phoneOf: Record<string, string> = { c1: "(303) 555-0101", c3: "(303) 555-0103", c2: "(303) 555-0102", c5: "(303) 555-0105", c6: "(303) 555-0106", c7: "(303) 555-0107", c8: "(303) 555-0108" }
const clients: Client[] = snap.clients.map((c) => (phoneOf[c.id] ? { ...c, phone: phoneOf[c.id] } : c)).map((c) => (c.id === "c3" ? { ...c, card: { brand: "visa", last4: "4242" } } : c))

const BLOWOUT = "Blow out every zone with compressed air, drain the backflow and set the controller to off for the winter."
const REPAIR = "Find and fix the problem. Up to an hour of work is in the visit; more is $145 an hour."

const visit = (id: string, over: Partial<Visit>): Visit => ({
  id, clientId: "c1", clientName: "Amy", town: "Erie", kind: "blowout", status: "scheduled", isPass: false, jobberUrl: "", jobId: `job-${id}`, price: 95, minutes: 120,
  scheduledOn: TODAY, personId: TECH.id, personName: TECH.name, payments: [], ...over,
})
const venmo = (id: string, amount: number): AdminPayment => ({ id: `pay-${id}`, visitId: id, amount, method: "venmo", status: "succeeded" })

const todayVisits: Visit[] = [
  visit("f1", { clientId: "c1", clientName: "Amy", startTime: "08:00", minutes: 60, stopOrder: 1, status: "completed", completedOn: TODAY, payments: [venmo("f1", 95)], property: { mustBeHome: false, zones: 6 } }),
  visit("f2", {
    clientId: "c3", clientName: "Christopher", startTime: "10:00", stopOrder: 2, isPass: true, passId: "pass-f2",
    property: { zones: 8, gateCode: "4512", mustBeHome: false, accessNote: "Side gate sticks. Lift the latch and push.", controller: "Garage, left of the door", backflowLocation: "South side, by the hose bib" },
  }),
  visit("f3", { clientId: "c2", clientName: "Nick", town: "Broomfield", kind: "repair", price: 145, stopOrder: 3, property: { mustBeHome: true, zones: 5, contactName: "Nick Larson", contactPhone: "(303) 555-0102", accessNote: "Ring the bell; the dog is friendly." } }),
  visit("f4", { clientId: "c5", clientName: "Paul", town: "Lafayette", startTime: "13:00", stopOrder: 4, property: { mustBeHome: false, zones: 7, controller: "Basement, by the water heater" } }),
  visit("f5", { clientId: "c6", clientName: "Cory", startTime: "15:00", stopOrder: 5, property: { mustBeHome: false, zones: 4, gateCode: "1990" } }),
]

const laterVisits: Visit[] = [
  visit("w1", { clientId: "c7", clientName: "Jair", scheduledOn: "2026-11-13", startTime: "09:00", stopOrder: 1 }),
  visit("w2", { clientId: "c8", clientName: "Paul", scheduledOn: "2026-11-13", kind: "repair", price: 145, stopOrder: 2 }),
  visit("w3", { clientId: "c5", clientName: "Paul", town: "Lafayette", scheduledOn: "2026-11-16", startTime: "08:00", stopOrder: 1 }),
  visit("w4", { clientId: "c2", clientName: "Nick", town: "Broomfield", scheduledOn: "2026-11-16", startTime: "10:00", stopOrder: 2 }),
  visit("w5", { clientId: "c1", clientName: "Amy", scheduledOn: "2026-11-18", kind: "repair", price: 145, stopOrder: 1 }),
]

const lineJob = (v: Visit): SoldJob =>
  ({ id: v.jobId!, customerId: v.clientId, lines: [{ id: `line-${v.id}`, name: v.kind === "repair" ? "Repair" : "Fall blowout", description: v.kind === "repair" ? REPAIR : BLOWOUT, quantity: 1, unitPrice: v.price ?? 0, taxable: false, visitId: v.id }] }) as unknown as SoldJob

/** The admin data the field screens read: the snapshot with Tech Two's week on it. */
export function fieldData(visits: Visit[] = [...todayVisits, ...laterVisits]): AdminData {
  return { ...snap, clients, visits, jobs: visits.map(lineJob) } as AdminData
}

/** The visit before each stop at its property (fixture words; the real build reads the property's newest done visit and its newest note). */
const LAST: Record<string, FieldStop["lastVisit"]> = {
  f2: { day: "2026-04-28", service: "Spring turn-on", who: "Aaron", note: "Zone 3 head replaced. Controller set to May start." },
  f3: { day: "2026-06-09", service: "Repair", who: "Ryan", note: "Dog in the yard, ring the bell first." },
  f4: { day: "2026-05-05", service: "Spring turn-on", who: "Aaron" },
  f5: { day: "2026-05-06", service: "Spring turn-on", who: "Aaron", note: "Gate code changed to 1990." },
}
const withLast = (stops: FieldStop[]): FieldStop[] => stops.map((s) => (LAST[s.id] ? { ...s, lastVisit: LAST[s.id] } : s))

/** Tech Two's stops, as the screens read them. */
export const stopsAt = (visits?: Visit[], now = NOW): FieldStop[] => withLast(fieldStopsFor(fieldData(visits), TECH.id, now))

export const STOPS = stopsAt()
export const RYAN = { id: "person_truck-1", name: "Ryan Garner" }
/** Ryan's own day on his truck (the owner who also takes visits): the same Thursday and the same stops, as his. */
export const RYAN_STOPS = withLast(fieldStopsFor(fieldData([...todayVisits, ...laterVisits].map((v) => ({ ...v, personId: RYAN.id, personName: RYAN.name }))), RYAN.id, NOW))
/** Every visit today done: two paid, one unpaid, one invoice out. */
export const FINISHED = stopsAt(
  todayVisits.map((v, i) => ({ ...v, status: "completed" as const, completedOn: TODAY, payments: i === 2 ? [] : [venmo(v.id, v.price ?? 0)], ...(i === 3 ? { payments: [], billSent: true } : {}) })),
)
/** Nothing booked today; the week still has its days. */
export const NOTHING_TODAY = stopsAt(laterVisits)
/** The same day at 12:30 pm: Christopher's 10 to 12 is past its window. */
export const PAST_WINDOW = stopsAt(undefined, LATE_NOW)

/** Aaron's day as Ryan reads it when his own stops are the app's: the same Thursday on the second truck, the first stop still open and past its window (it is 11:20 and the 8 to 9 visit is not done), so his line says Late and his day opens on it. Ids start `t-`. */
export const TEAM_STOPS: FieldStop[] = withLast(
  fieldStopsFor(
    fieldData(
      todayVisits.map((v) => {
        const id = `t-${v.id}`
        const base = { ...v, id, jobId: `job-${id}`, payments: [] as AdminPayment[] }
        return v.id === "f1" ? { ...base, status: "scheduled" as const, completedOn: undefined } : base
      }),
    ),
    TECH.id,
    NOW,
  ),
)

export const byId = (id: string, stops: FieldStop[] = STOPS): FieldStop => stops.find((s) => s.id === id)!

// A drawn picture in shades of the default ink only (opacity, no colour value), so the fixture holds no raw colour.
const pic = (n: number) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill-opacity="${0.15 + (n % 4) * 0.05}"/><circle cx="200" cy="170" r="70" fill-opacity="0.08"/><rect y="290" width="400" height="110" fill-opacity="0.45"/></svg>`)}`
export const photo = (n: number): PhotoItem => ({
  id: `field-photo-${n}`, visitId: "f2", jobId: "job-f2", customerId: "c3", url: pic(n), contentType: "image/jpeg", bytes: 1_800_000,
  addedBy: "tech@trailheadirrigation.com", addedByName: TECH.name, byCustomer: false, shownToCustomer: false, canRemove: true, createdAt: "2026-11-12T18:40:00Z",
})
export const addPhoto = async (file: File) => ({ ok: true as const, photo: { ...photo(7), id: `field-photo-${file.name}` } })

/** What happened on each visit before it was opened, newest first: Ryan's note on the repair and the day text on the pass visit (the story the office's Notes and history block draws). */
export const HISTORY: Record<string, TimelineLine[]> = {
  f3: [
    { id: "h-f3-2", at: "2026-11-10T16:05:00Z", actor: "Ryan", what: "Dog in the yard, ring the bell first.", kind: "event", note: "Dog in the yard, ring the bell first." },
    { id: "h-f3-1", at: "2026-11-09T15:00:00Z", actor: "Trailhead", what: "Visit scheduled for Thu, Nov 12", kind: "event" },
  ],
  f2: [{ id: "h-f2-1", at: "2026-10-29T15:00:00Z", actor: "Trailhead", what: "Text sent: day set", kind: "message" }],
}

/** What the stops' customers were sent, in the office's own kinds and words (the day-set text, the day-before reminder, On my way, a text from the office, a receipt); Paul's day-set text was filtered by the carrier. */
const msg = (id: string, clientId: string, at: string, kind: Message["kind"], body: string, over: Partial<Message> = {}): Message => ({ id, clientId, channel: "sms", kind, body, at, status: "sent", deliveryStatus: "delivered", ...over })
export const MESSAGES: Message[] = [
  msg("fm1", "c3", "2026-10-29T16:00:00Z", "date-set", "Your fall blowout is set for Thursday, November 12", { visitId: "f2" }),
  msg("fm2", "c3", "2026-11-11T23:00:00Z", "day-before", "Trailhead: Aaron is coming tomorrow, Thu Nov 12, between 10 and 12 for your fall blowout.", { visitId: "f2" }),
  msg("fm3", "c1", "2026-10-28T16:00:00Z", "date-set", "Your fall blowout is set for Thursday, November 12", { visitId: "f1" }),
  msg("fm4", "c1", "2026-11-12T14:52:00Z", "on-the-way", "Trailhead: Aaron is on the way to 100 Briggs St.", { visitId: "f1" }),
  msg("fm5", "c1", "2026-11-12T16:05:00Z", "receipt", "Receipt: $95 for your fall blowout at 100 Briggs St", { channel: "email", status: "delivered", deliveryStatus: undefined, visitId: "f1" }),
  msg("fm6", "c2", "2026-11-09T17:00:00Z", "date-set", "Your repair is set for Thursday, November 12", { visitId: "f3" }),
  msg("fm7", "c2", "2026-11-10T18:30:00Z", "note", "Trailhead: Please leave the side gate unlocked on Thursday.", { visitId: "f3" }),
  msg("fm8", "c5", "2026-11-05T16:00:00Z", "date-set", "Your fall blowout is set for Thursday, November 12", { visitId: "f4", deliveryStatus: "undelivered", deliveryError: "30007" }),
]
/** Everything the office has sent anyone: the field's, then the snapshot's (an admin reads all of it). */
export const ALL_MESSAGES: Message[] = [...MESSAGES, ...snap.messages]
/** Everyone a message went to, as the Messages tab reads them. */
export const MESSAGE_CLIENTS: Client[] = clients
