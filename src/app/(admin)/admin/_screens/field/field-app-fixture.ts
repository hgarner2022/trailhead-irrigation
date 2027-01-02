import type { Attention, Person } from "@/lib/admin/types"
import { MESSAGE_CLIENTS } from "./field-fixture"

const person = (id: string, name: string): Person => ({ id, name, initials: name.split(" ").map((w) => w[0]).join(""), role: "tech", workingDays: [], capacityByKind: { "turn-on": 6, inspection: 6, blowout: 6, repair: 4 } } as unknown as Person)
/** Ryan first (the signed-in person), then the team; `makePeople(n)` makes a team of n for the stories that prove the menu scales */
export const PEOPLE: Person[] = [person("me", "Ryan Garner"), person("person_truck-2", "Aaron Lee")]
export const makePeople = (n: number): Person[] => [person("me", "Ryan Garner"), person("person_truck-2", "Aaron Lee"), ...Array.from({ length: Math.max(0, n - 2) }, (_, i) => person(`p${i + 3}`, `Person Number ${i + 3}`))].slice(0, n)

/** The customers the Book and Quote sheets list: the snapshot's own, with the office's fixture contact. */
export const CUSTOMERS: BookCustomer[] = MESSAGE_CLIENTS.filter((c) => ["c1", "c2", "c5"].includes(c.id)).map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}`, line: `${c.phone} · ${c.address}, ${c.town}` }))

interface BookCustomer {
  id: string
  name: string
  line: string
}

/** What lands in Ryan's Inbox when a tech marks a stop Not complete: the person, the stop and the reason (NEW words, flagged for Hannah; the row is the office's "unplaced" kind). */
export const NOT_DONE_ROW: Attention = { kind: "unplaced", key: "not-done-sample", visitId: "f4", since: "2026-11-12T18:05:00Z", message: "Aaron could not finish 312 Cherry Ave: Could not get in." }
