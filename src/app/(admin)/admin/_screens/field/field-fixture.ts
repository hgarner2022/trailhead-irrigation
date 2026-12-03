// The field app's sample data (Dec 2 2026, step 1 of the build): the office's own sample world. Customers, streets, people, areas and settings are the admin
// snapshot's, with the office's own `withFixtureContact` for phones and emails; the visits are Aaron Lee's Thursday, November 12 and the days after it, shaped by the
// office's `fieldStopsFor` exactly as the screens would read live data. Every booked visit has a time window ("Any time" is rare and never the next stop); only ONE
// stop has a gate code (most yards have none). The "Last visit" is derived from the property's earlier done visits (no hand-typed notes: a note is an event the
// database has, and the snapshot has none). `field-data.test.ts` fails when a name or a street here is not in the snapshot.
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { withFixtureContact } from "@/lib/admin/fixtures/contact"
import type { Message } from "@/lib/admin/types"
import type { AdminData, AdminPayment, Client, SoldJob, Visit } from "@/lib/admin/types"
import type { PhotoItem } from "@/lib/photos/types"
import type { TimelineLine } from "@/lib/events/timeline"
import { serviceCost, serviceFor } from "@/lib/services"
import { fieldStopsFor, type FieldStop } from "./field-model"

const snap = snapshot as AdminData

/** the admin's areas, for the town colour bar on each row of My day */
export const AREAS = snap.settings.areas

// the snapshot's second person is the placeholder "Tech Two"; the field stories give them a real name, so a preview reads "Aaron is on the way", never "Tech is on the way"
export const TECH = { id: "person_truck-2", name: "Aaron Lee", initials: "AL" }
/** 11:20 am Mountain on Thursday, November 12, 2026 */
export const NOW = "2026-11-12T18:20:00Z"
/** 12:30 pm the same day: the 11:30 visit is past its time and its length */
export const LATE_NOW = "2026-11-12T19:30:00Z"
export const TODAY = "2026-11-12"

const clients: Client[] = withFixtureContact(snap).clients.map((c) => (c.id === "c3" ? { ...c, card: { brand: "visa", last4: "4242" } } : c))

const BLOWOUT = "Blow out every zone with compressed air, drain the backflow and set the controller to off for the winter."
const REPAIR = "Find and fix the problem. Up to an hour of work is in the visit; more is $145 an hour."

// A visit's length and price are the catalogue's, never typed: the service row for its kind and the property's zones (`serviceFor`), its price the row's per-zone rule (`serviceCost`).
const visit = (id: string, over: Partial<Visit>): Visit => {
  const v: Visit = {
    id, clientId: "c1", clientName: "Amy", town: "Erie", kind: "blowout", status: "scheduled", isPass: false, jobberUrl: "", jobId: `job-${id}`, price: 95, minutes: 30,
    scheduledOn: TODAY, personId: TECH.id, personName: TECH.name, payments: [], ...(SAMPLE_POINTS[over.clientId ?? "c1"] ? { lat: SAMPLE_POINTS[over.clientId ?? "c1"]![0], lng: SAMPLE_POINTS[over.clientId ?? "c1"]![1] } : {}), ...over,
    property: { mustBeHome: false, zones: 6, ...over.property },
  }
  const def = serviceFor(v.kind, v.property?.zones ?? 6)
  return def ? { ...v, minutes: def.slotMinutes, price: serviceCost(def, v.property?.zones ?? 6) ?? v.price } : v
}
/**
 * SAMPLE POINTS (Dec 3 2026): a plausible fixed lat/lng near each sample property's street and town, so no two pins stack on the map. They are typed here for the prototype only; the real build reads `property.lat` and `property.lng`
 * (the geocode task, `docs/plans/2026-11-18-scheduling-engine-design.md`). Keyed by the snapshot's client id.
 */
export const SAMPLE_POINTS: Record<string, readonly [lat: number, lng: number]> = {
  c1: [40.05, -105.0498], c3: [40.0285, -105.065], c2: [39.9487, -105.0705], c5: [39.9958, -105.089], c6: [40.078, -105.012], c7: [40.061, -105.056], c8: [40.0395, -105.042],
  c19: [39.977, -105.133], c37: [40.165, -105.102], c65: [40.1135, -104.942], c75: [39.925, -105.099], c24: [40.0475, -105.068],
  c86: [40.159, -105.085], c52: [40.113, -104.937], c185: [39.934, -105.07], c13: [39.918, -105.084], c66: [40.1745, -105.1175], c18: [39.982, -105.1275], c34: [39.9905, -105.102], c29: [39.9715, -105.1405],
}
/** SAMPLE: where each person is at 11:20 (the phone's own location in the real app), [lng, lat]: Aaron west of Erie between his 8:00 and his 11:30; Ryan on the way from Longmont to Firestone. */
export const HERE: Record<string, readonly [number, number]> = { "person_truck-2": [-105.1, 40.068], "person_truck-1": [-105.012, 40.122] }
const venmo = (id: string, amount: number): AdminPayment => ({ id: `pay-${id}`, visitId: id, amount, method: "venmo", status: "succeeded" })

const todayVisits: Visit[] = [
  visit("f1", { clientId: "c1", clientName: "Amy", startTime: "08:00", stopOrder: 1, status: "completed", completedOn: TODAY, payments: [venmo("f1", 95)], property: { mustBeHome: false, zones: 6 } }),
  visit("f2", {
    clientId: "c3", clientName: "Christopher", startTime: "11:30", stopOrder: 2, isPass: true, passId: "pass-f2",
    property: { zones: 8, gateCode: "4512", mustBeHome: false, accessNote: "Side gate sticks. Lift the latch and push.", controller: "Garage, left of the door", backflowLocation: "South side, by the hose bib" },
  }),
  visit("f3", { clientId: "c2", clientName: "Nick", town: "Broomfield", kind: "repair", startTime: "12:30", stopOrder: 3, property: { mustBeHome: true, zones: 5 } }),
  visit("f4", { clientId: "c5", clientName: "Paul", town: "Lafayette", startTime: "14:45", stopOrder: 4, property: { mustBeHome: false, zones: 7, controller: "Basement, by the water heater" } }),
  visit("f5", { clientId: "c6", clientName: "Cory", startTime: "15:45", stopOrder: 5, property: { mustBeHome: false, zones: 4 } }),
]

const laterVisits: Visit[] = [
  visit("w1", { clientId: "c7", clientName: "Jair", scheduledOn: "2026-11-13", startTime: "09:00", stopOrder: 1 }),
  visit("w2", { clientId: "c8", clientName: "Paul", scheduledOn: "2026-11-13", kind: "repair", startTime: "11:00", stopOrder: 2 }),
  visit("w3", { clientId: "c5", clientName: "Paul", town: "Lafayette", scheduledOn: "2026-11-16", startTime: "08:00", stopOrder: 1 }),
  visit("w4", { clientId: "c2", clientName: "Nick", town: "Broomfield", scheduledOn: "2026-11-16", startTime: "10:00", stopOrder: 2 }),
  visit("w5", { clientId: "c1", clientName: "Amy", scheduledOn: "2026-11-18", kind: "repair", startTime: "09:00", stopOrder: 1 }),
]

/** Visits left open on an earlier day (the office's "is late" row, `shape.ts`): Aaron's repair for Nick on Nov 11. */
export const LATE_VISITS: Visit[] = [visit("l1", { clientId: "c2", clientName: "Nick", town: "Broomfield", kind: "repair", scheduledOn: "2026-11-11", startTime: "09:00", stopOrder: 1 })]

const lineJob = (v: Visit): SoldJob =>
  ({ id: v.jobId!, customerId: v.clientId, lines: [{ id: `line-${v.id}`, name: v.kind === "repair" ? "Repair" : "Fall blowout", description: v.kind === "repair" ? REPAIR : BLOWOUT, quantity: 1, unitPrice: v.price ?? 0, taxable: false, visitId: v.id }] }) as unknown as SoldJob

/** The admin data the field screens read: the snapshot with Tech Two's week on it. */
export function fieldData(visits: Visit[] = [...todayVisits, ...laterVisits, ...LATE_VISITS]): AdminData {
  return { ...snap, clients, visits, jobs: visits.map(lineJob) } as AdminData
}

/** The property's earlier done visits (the snapshot's own history, shifted to the spring before): what the stop's "Last visit" is derived from, never typed. */
const EARLIER: Visit[] = [
  visit("e2", { clientId: "c3", clientName: "Christopher", kind: "turn-on", scheduledOn: "2026-04-28", status: "completed", completedOn: "2026-04-28", startTime: "09:00" }),
  visit("e3", { clientId: "c2", clientName: "Nick", town: "Broomfield", kind: "repair", scheduledOn: "2026-06-09", status: "completed", completedOn: "2026-06-09", personId: "person_truck-1", personName: "Ryan Garner" }),
  visit("e4", { clientId: "c5", clientName: "Paul", town: "Lafayette", kind: "turn-on", scheduledOn: "2026-05-05", status: "completed", completedOn: "2026-05-05", startTime: "10:00" }),
]
const KIND: Record<string, string> = { "turn-on": "Spring turn-on", repair: "Repair", blowout: "Fall blowout", inspection: "Mid-season inspection" }
const withLast = (stops: FieldStop[]): FieldStop[] =>
  stops.map((s) => {
    const prev = EARLIER.filter((e) => e.clientId === s.visit?.clientId && (e.completedOn ?? "") < s.day).sort((a, b) => (b.completedOn ?? "").localeCompare(a.completedOn ?? ""))[0]
    return prev ? { ...s, lastVisit: { day: prev.completedOn!, service: KIND[prev.kind] ?? prev.kind, who: (prev.personName ?? "").split(" ")[0]! } } : s
  })

/** Tech Two's stops, as the screens read them. */
export const stopsAt = (visits?: Visit[], now = NOW): FieldStop[] => withLast(fieldStopsFor(fieldData(visits), TECH.id, now))

export const STOPS = stopsAt()
export const RYAN = { id: "person_truck-1", name: "Ryan Garner" }

/**
 * Ryan's own day and week (Dec 3 2026): his own customers, streets, towns, start times and services, none of them Aaron's. The same Thursday, in Louisville, Longmont, Firestone, Broomfield and Erie: two jobs done (one paid, one unpaid), the 11:45 repair next.
 * His gaps carry the driving between the towns (each gap is at least the office offer rule's own: the straight-line drive plus a quarter, never under ten minutes (`gap` in `src/lib/scheduling/offer.ts`; `field-data.test.ts` checks it)).
 */
const ryanVisits: Visit[] = [
  visit("r1", { clientId: "c19", clientName: "Chris", town: "Louisville", startTime: "08:30", stopOrder: 1, status: "completed", completedOn: TODAY, payments: [venmo("r1", 95)], property: { mustBeHome: false, zones: 6 } }),
  visit("r2", { clientId: "c37", clientName: "Christopher", town: "Longmont", startTime: "10:00", stopOrder: 2, status: "completed", completedOn: TODAY, property: { mustBeHome: false, zones: 6 } }),
  visit("r3", { clientId: "c65", clientName: "Bryan", town: "Firestone", kind: "repair", startTime: "11:45", stopOrder: 3, property: { mustBeHome: false, zones: 5 } }),
  visit("r4", { clientId: "c24", clientName: "Megan", town: "Erie", startTime: "14:30", stopOrder: 4, property: { mustBeHome: false, zones: 4 } }),
  visit("r5", { clientId: "c75", clientName: "Josh", town: "Broomfield", startTime: "16:00", stopOrder: 5, property: { mustBeHome: false, zones: 7 } }),
  visit("rw1", { clientId: "c86", clientName: "Lindsey", town: "Longmont", scheduledOn: "2026-11-13", startTime: "09:30", stopOrder: 1 }),
  visit("rw2", { clientId: "c66", clientName: "Andy", town: "Longmont", scheduledOn: "2026-11-13", kind: "repair", startTime: "12:00", stopOrder: 2 }),
  visit("rw3", { clientId: "c52", clientName: "Ricky", town: "Firestone", scheduledOn: "2026-11-16", startTime: "10:30", stopOrder: 1 }),
  visit("rw4", { clientId: "c185", clientName: "Kelly", town: "Broomfield", scheduledOn: "2026-11-16", startTime: "13:00", stopOrder: 2 }),
  visit("rw5", { clientId: "c13", clientName: "Ryan", town: "Broomfield", scheduledOn: "2026-11-18", kind: "repair", startTime: "08:00", stopOrder: 1 }),
].map((v) => ({ ...v, personId: RYAN.id, personName: RYAN.name }))

/** Ryan's own visits, as his Home and Schedule read them. */
export const RYAN_VISITS: Visit[] = ryanVisits
export const ryanStopsAt = (visits: Visit[] = ryanVisits): FieldStop[] => withLast(fieldStopsFor(fieldData(visits), RYAN.id, NOW))
export const RYAN_STOPS = ryanStopsAt()
/** Ryan's day with every visit done (two paid, one unpaid, one invoice out, one paid). */
export const RYAN_FINISHED = ryanStopsAt(ryanVisits.map((v, i) => (v.scheduledOn !== TODAY ? v : { ...v, status: "completed" as const, completedOn: TODAY, payments: i === 2 ? [] : i === 3 ? [] : [venmo(v.id, v.price ?? 0)], ...(i === 3 ? { billSent: true } : {}) })))
/** Ryan with nothing booked today; his week still has its days. */
export const RYAN_NOTHING_TODAY = ryanStopsAt(ryanVisits.filter((v) => v.scheduledOn !== TODAY))

/** The ONE sample world: every visit of both people (Ryan's and Aaron's), each with exactly one person. The tech's world is the Aaron part of it. */
export const WORLD_VISITS: Visit[] = [...ryanVisits, ...todayVisits, ...laterVisits, ...LATE_VISITS]
/** Aaron's own stops, as Ryan reads them through People and Everyone (the same visits as the tech's own day: one world). */
export const TEAM_STOPS: FieldStop[] = STOPS
/** Every visit complete: Aaron's day, all paid but one unpaid and one invoice out. */
export const FINISHED = stopsAt(
  todayVisits.map((v, i) => ({ ...v, status: "completed" as const, completedOn: TODAY, payments: i === 2 ? [] : [venmo(v.id, v.price ?? 0)], ...(i === 3 ? { payments: [], billSent: true } : {}) })),
)
/** Nothing booked today; the week still has its days. */
export const NOTHING_TODAY = stopsAt(laterVisits)
/** The same day at 12:30 pm: Christopher's 11:30 is past its time and its length. */
export const PAST_WINDOW = stopsAt(undefined, LATE_NOW)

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
  msg("fm2", "c3", "2026-11-11T23:00:00Z", "day-before", "Trailhead: Aaron is coming tomorrow at 11:30 am for your fall blowout.", { visitId: "f2" }),
  msg("fm3", "c1", "2026-10-28T16:00:00Z", "date-set", "Your fall blowout is set for Thursday, November 12", { visitId: "f1" }),
  msg("fm4", "c1", "2026-11-12T14:52:00Z", "on-the-way", "Trailhead: Aaron is on the way to 100 Briggs St.", { visitId: "f1" }),
  msg("fm5", "c1", "2026-11-12T16:05:00Z", "receipt", "Receipt: $95 for your fall blowout at 100 Briggs St", { channel: "email", status: "delivered", deliveryStatus: undefined, visitId: "f1" }),
  msg("fm6", "c2", "2026-11-09T17:00:00Z", "date-set", "Your repair is set for Thursday, November 12", { visitId: "f3" }),
  msg("fm7", "c2", "2026-11-10T18:30:00Z", "note", "Trailhead: Please leave the side gate unlocked on Thursday.", { visitId: "f3" }),
  msg("rm1", "c65", "2026-11-09T17:30:00Z", "date-set", "Your repair is set for Thursday, November 12", { visitId: "r3" }),
  msg("rm2", "c19", "2026-11-12T15:10:00Z", "on-the-way", "Trailhead: Ryan is on the way to 154 Aspen Ct.", { visitId: "r1" }),
  msg("rm3", "c19", "2026-11-12T16:05:00Z", "receipt", "Receipt: $95 for your fall blowout at 154 Aspen Ct", { channel: "email", status: "delivered", deliveryStatus: undefined, visitId: "r1" }),
  msg("rm4", "c75", "2026-11-11T23:00:00Z", "day-before", "Trailhead: Ryan is coming tomorrow at 4 pm for your fall blowout.", { visitId: "r5" }),
  msg("fm8", "c5", "2026-11-05T16:00:00Z", "date-set", "Your fall blowout is set for Thursday, November 12", { visitId: "f4", deliveryStatus: "undelivered", deliveryError: "30007" }),
]
/** Everything the office has sent anyone: the field's, then the snapshot's (an admin reads all of it). */
export const ALL_MESSAGES: Message[] = [...MESSAGES, ...snap.messages]
/** Everyone a message went to, as the Messages tab reads them. */
export const MESSAGE_CLIENTS: Client[] = clients
