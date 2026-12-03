// THE ONE SAMPLE WORLD (Dec 3 2026, `docs/plans/2026-12-03-holistic-audit.md` section 1): the office admin walkthrough (A) and the team phone app (C) read their day, their staff and their
// customers from THIS file, so they cannot disagree. The customer walkthrough (B) has its own fixed story in April 2027 and is not part of it.
//
//  - Today is Thursday, November 12, 2026 (`SAMPLE_TODAY`); every relative phrase on A and C is worded against it.
//  - Staff: Ryan Garner (owner and admin, takes visits), Aaron Lee (tech, takes visits) and Hannah Garner (admin, office only, on no schedule).
//  - Customers: the admin snapshot's clients (with `withFixtureContact`), Andrea Dalton set to the customer story (480 Briggs St, Erie, 8 zones, Visa 4242).
//  - The day: every visit of Ryan and Aaron, with its start time. Length and price are the catalogue's (`serviceFor`, `serviceCost`), never typed.
// `src/lib/one-world.test.ts` fails when A and C stop agreeing.
import snapshot from "./snapshot.json"
import { withFixtureContact } from "./contact"
import type { AdminData, AdminPayment, Client, Person, Visit } from "../types"
import { serviceCost, serviceFor } from "../../services"

const snap = snapshot as AdminData

/** Thursday, November 12, 2026 */
export const SAMPLE_TODAY = "2026-11-12"
/** 11:20 am Mountain on the sample day */
export const SAMPLE_NOW = "2026-11-12T18:20:00Z"
/** 12:30 pm the same day: the 11:30 visit is past its time and its length */
export const SAMPLE_LATE_NOW = "2026-11-12T19:30:00Z"

export const RYAN_ID = "person_truck-1"
export const AARON_ID = "person_truck-2"
export const HANNAH_ID = "person_hannah"

const WEEK = ["mon", "tue", "wed", "thu", "fri"] as const
const CAPACITY = { "turn-on": 6, inspection: 6, blowout: 10, repair: 4, other: 4 }
/** The three people of the sample world. Hannah does the office work and takes no visits, so she has no schedule label (`onRoute`). */
export const STAFF: Person[] = [
  { id: RYAN_ID, name: "Ryan Garner", initials: "RG", email: "ryan.garner@example.com", phone: "(970) 555-0100", role: "admin", truck: "Ryan Garner", workingDays: [...WEEK], capacityByKind: CAPACITY, hoursStart: "08:00", hoursEnd: "17:00" },
  { id: AARON_ID, name: "Aaron Lee", initials: "AL", email: "aaron.lee@example.com", phone: "(970) 555-0101", role: "tech", truck: "Aaron Lee", workingDays: [...WEEK], capacityByKind: CAPACITY, hoursStart: "08:00", hoursEnd: "17:00" },
  { id: HANNAH_ID, name: "Hannah Garner", initials: "HG", email: "hannah.garner@example.com", phone: "(970) 555-0102", role: "admin", workingDays: [...WEEK], capacityByKind: CAPACITY },
]

/** Andrea Dalton as the customer walkthrough (B) knows her: the snapshot's own Andrea lives at another street, so she is set to the story. */
export const ANDREA = { street: "480 Briggs St", town: "Erie" as const, phone: "+19705550123", email: "andrea.dalton@example.com" }

/** The sample customers: the snapshot's, with the office's own made-up contact, Andrea set to her story and Christopher Bishop's card (the failed-card row's). */
export const WORLD_CLIENTS: Client[] = withFixtureContact(snap).clients.map((c) => {
  if (c.id === "c100") return { ...c, address: ANDREA.street, town: ANDREA.town, phone: ANDREA.phone, email: ANDREA.email, card: { brand: "visa", last4: "4242" } }
  return c.id === "c3" ? { ...c, card: { brand: "visa", last4: "4242" } } : c
})

/**
 * A plausible fixed lat/lng near each sample property's street and town, so no two pins stack on the map. Typed here for the prototype only; the real build reads `property.lat` and `property.lng`
 * (the geocode task, `docs/plans/2026-11-18-scheduling-engine-design.md`). Keyed by the snapshot's client id.
 */
export const SAMPLE_POINTS: Record<string, readonly [lat: number, lng: number]> = {
  c1: [40.05, -105.0498], c3: [40.0285, -105.065], c2: [39.9487, -105.0705], c5: [39.9958, -105.089], c6: [40.078, -105.012], c7: [40.061, -105.056], c8: [40.0395, -105.042],
  c19: [39.977, -105.133], c37: [40.165, -105.102], c65: [40.1135, -104.942], c75: [39.925, -105.099], c24: [40.0475, -105.068],
  c86: [40.159, -105.085], c52: [40.113, -104.937], c185: [39.934, -105.07], c13: [39.918, -105.084], c66: [40.1745, -105.1175], c18: [39.982, -105.1275], c34: [39.9905, -105.102], c29: [39.9715, -105.1405],
}

export const venmo = (id: string, amount: number): AdminPayment => ({ id: `pay-${id}`, visitId: id, amount, method: "venmo", status: "succeeded" })

/** A visit's length and price are the catalogue's, never typed: the service row for its kind and the property's zones (`serviceFor`), its price the row's per-zone rule (`serviceCost`). */
export const worldVisit = (id: string, over: Partial<Visit>): Visit => {
  const v: Visit = {
    id, clientId: "c1", clientName: "Amy", town: "Erie", kind: "blowout", status: "scheduled", isPass: false, jobberUrl: "", jobId: `job-${id}`, price: 95, minutes: 30,
    scheduledOn: SAMPLE_TODAY, personId: AARON_ID, personName: "Aaron Lee", payments: [], ...(SAMPLE_POINTS[over.clientId ?? "c1"] ? { lat: SAMPLE_POINTS[over.clientId ?? "c1"]![0], lng: SAMPLE_POINTS[over.clientId ?? "c1"]![1] } : {}), ...over,
    property: { mustBeHome: false, zones: 6, ...over.property },
  }
  const def = serviceFor(v.kind, v.property?.zones ?? 6)
  return def ? { ...v, minutes: def.slotMinutes, price: serviceCost(def, v.property?.zones ?? 6) ?? v.price } : v
}

const aaron = (v: Visit): Visit => ({ ...v, personId: AARON_ID, personName: "Aaron Lee" })
const ryan = (v: Visit): Visit => ({ ...v, personId: RYAN_ID, personName: "Ryan Garner" })
const v = worldVisit

/** Aaron's Thursday, November 12. */
export const AARON_TODAY: Visit[] = [
  v("f1", { clientId: "c1", clientName: "Amy", startTime: "08:00", stopOrder: 1, status: "completed", completedOn: SAMPLE_TODAY, payments: [venmo("f1", 95)], property: { mustBeHome: false, zones: 6 } }),
  v("f2", {
    clientId: "c3", clientName: "Christopher", startTime: "11:30", stopOrder: 2, isPass: true, passId: "pass-f2",
    property: { zones: 8, gateCode: "4512", mustBeHome: false, accessNote: "Side gate sticks. Lift the latch and push.", controller: "Garage, left of the door", backflowLocation: "South side, by the hose bib" },
  }),
  v("f3", { clientId: "c2", clientName: "Nick", town: "Broomfield", kind: "repair", startTime: "12:30", stopOrder: 3, property: { mustBeHome: true, zones: 5 } }),
  v("f4", { clientId: "c5", clientName: "Paul", town: "Lafayette", startTime: "14:45", stopOrder: 4, property: { mustBeHome: false, zones: 7, controller: "Basement, by the water heater" } }),
  v("f5", { clientId: "c6", clientName: "Cory", startTime: "15:45", stopOrder: 5, property: { mustBeHome: false, zones: 4 } }),
].map(aaron)

/** Aaron's days after today. */
export const AARON_LATER: Visit[] = [
  v("w1", { clientId: "c7", clientName: "Jair", scheduledOn: "2026-11-13", startTime: "09:00", stopOrder: 1 }),
  v("w2", { clientId: "c8", clientName: "Paul", scheduledOn: "2026-11-13", kind: "repair", startTime: "11:00", stopOrder: 2 }),
  v("w3", { clientId: "c5", clientName: "Paul", town: "Lafayette", scheduledOn: "2026-11-16", startTime: "08:00", stopOrder: 1 }),
  v("w4", { clientId: "c2", clientName: "Nick", town: "Broomfield", scheduledOn: "2026-11-16", startTime: "10:00", stopOrder: 2 }),
  v("w5", { clientId: "c1", clientName: "Amy", scheduledOn: "2026-11-18", kind: "repair", startTime: "09:00", stopOrder: 1 }),
].map(aaron)

/** Visits left open on an earlier day (the office's "is late" row, `shape.ts`): Aaron's repair for Nick on Nov 11. */
export const LATE_VISITS: Visit[] = [v("l1", { clientId: "c2", clientName: "Nick", town: "Broomfield", kind: "repair", scheduledOn: "2026-11-11", startTime: "09:00", stopOrder: 1 })].map(aaron)

/**
 * Ryan's own day and week: the same Thursday, in Louisville, Longmont, Firestone, Broomfield and Erie: two jobs done (one paid, one unpaid), the 11:45 repair next.
 * His gaps carry the driving between the towns (each gap is at least the office offer rule's own: the straight-line drive plus a quarter, never under ten minutes (`gap` in `src/lib/scheduling/offer.ts`; `field-data.test.ts` checks it)).
 */
export const RYAN_VISITS: Visit[] = [
  v("r1", { clientId: "c19", clientName: "Chris", town: "Louisville", startTime: "08:30", stopOrder: 1, status: "completed", completedOn: SAMPLE_TODAY, payments: [venmo("r1", 95)], property: { mustBeHome: false, zones: 6 } }),
  v("r2", { clientId: "c37", clientName: "Christopher", town: "Longmont", startTime: "10:00", stopOrder: 2, status: "completed", completedOn: SAMPLE_TODAY, property: { mustBeHome: false, zones: 6 } }),
  v("r3", { clientId: "c65", clientName: "Bryan", town: "Firestone", kind: "repair", startTime: "11:45", stopOrder: 3, property: { mustBeHome: false, zones: 5 } }),
  v("r4", { clientId: "c24", clientName: "Megan", town: "Erie", startTime: "14:30", stopOrder: 4, property: { mustBeHome: false, zones: 4 } }),
  v("r5", { clientId: "c75", clientName: "Josh", town: "Broomfield", startTime: "16:00", stopOrder: 5, property: { mustBeHome: false, zones: 7 } }),
  v("rw1", { clientId: "c86", clientName: "Lindsey", town: "Longmont", scheduledOn: "2026-11-13", startTime: "09:30", stopOrder: 1 }),
  v("rw2", { clientId: "c66", clientName: "Andy", town: "Longmont", scheduledOn: "2026-11-13", kind: "repair", startTime: "12:00", stopOrder: 2 }),
  v("rw3", { clientId: "c52", clientName: "Ricky", town: "Firestone", scheduledOn: "2026-11-16", startTime: "10:30", stopOrder: 1 }),
  v("rw4", { clientId: "c185", clientName: "Kelly", town: "Broomfield", scheduledOn: "2026-11-16", startTime: "13:00", stopOrder: 2 }),
  v("rw5", { clientId: "c13", clientName: "Ryan", town: "Broomfield", scheduledOn: "2026-11-18", kind: "repair", startTime: "08:00", stopOrder: 1 }),
].map(ryan)

/** Every visit of both people, each with exactly one person. The office and the team app read their calendar from this. */
export const WORLD_VISITS: Visit[] = [...RYAN_VISITS, ...AARON_TODAY, ...AARON_LATER, ...LATE_VISITS]

/** The client's full name, as every screen writes it. */
export const clientName = (c: Pick<Client, "firstName" | "lastName">): string => [c.firstName, c.lastName].filter(Boolean).join(" ")
export const worldClient = (id: string): Client | undefined => WORLD_CLIENTS.find((c) => c.id === id)
