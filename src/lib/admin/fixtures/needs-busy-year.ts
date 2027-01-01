// SAMPLE rows for the grouped Needs action prototype: the shape of Home on November 2 of the simulated 2027 season (docs/plans/2026-12-31-season-simulation.md), with made-up names. The counts of the work rows
// are the simulation's own (17 failed cards, 21 cards not charged, 27 complete and unpaid, 5 invoices past due, 12 cards expiring); the updates are the last two weeks of its news. Stories and tests only.
import type { Attention } from "../types"

export const BUSY_NOW = "2027-11-02T16:00:00Z"
/** the office last looked at Updates on the morning of October 30 */
export const BUSY_SEEN = "2027-10-30T15:00:00Z"

const FIRST = ["Devon", "Felix", "Jonas", "Avery", "Hugo", "Finley", "Ellis", "Yael", "Wren", "Morgan", "Uma", "Indra", "Blake", "Casey", "Logan", "Val", "Xan", "Rowan", "Sage", "Tatum", "Quinn", "Noel", "Marin", "Lane", "Kit", "Jules", "Harper"]
const LAST = ["Hale", "Dunmore", "Holloway", "Easton", "Ingram", "Calloway", "Marsh", "Pruitt", "Lindqvist", "Okafor"]
const TOWN = ["Erie", "Longmont", "Lafayette", "Louisville", "Firestone", "Broomfield"]
const PRICE = [95, 105, 115, 125, 135]
const name = (i: number) => `${FIRST[i % FIRST.length]} ${LAST[(i * 3) % LAST.length]}`
const first = (i: number) => FIRST[i % FIRST.length]!
const ago = (days: number, hours = 0) => new Date(Date.parse(BUSY_NOW) - (days * 24 + hours) * 3_600_000).toISOString()
const many = (n: number, make: (i: number) => Attention): Attention[] => Array.from({ length: n }, (_, i) => make(i))

export const busyYear: Attention[] = [
  ...many(17, (i) => ({ kind: "charge-failed", key: `failed-${i}`, customerId: `c-failed-${i}`, message: `The card for ${name(i)} didn't go through; ${first(i)} has the update link`, since: ago(1 + (i % 6), i) })),
  ...many(21, (i) => ({ kind: "charge-not-pressed", key: `press-${i}`, visitId: `v-press-${i}`, amount: PRICE[(i + 1) % 5], message: `Card not charged for ${first(i + 5)}'s fall blowout, $${PRICE[(i + 1) % 5]} unpaid`, since: ago(3 + (i % 17)) })),
  ...many(27, (i) => ({ kind: "owed", key: `owed-${i}`, visitId: `v-owed-${i}`, jobId: `j-owed-${i}`, amount: PRICE[(i + 2) % 5], message: `${name(i + 9)}'s fall blowout is complete, $${PRICE[(i + 2) % 5]} unpaid`, since: ago(2 + (i % 20)) })),
  ...many(5, (i) => ({ kind: "overdue", key: `due-${i}`, invoiceId: `inv-${i}`, jobId: `j-due-${i}`, customerId: `c-due-${i}`, amount: 145 + i * 20, message: `${name(i + 14)}'s invoice of $${145 + i * 20} was due Oct ${12 + i * 3}`, since: ago(6 + i * 3) })),
  ...many(12, (i) => ({ kind: "card-expiring", key: `exp-${i}`, customerId: `c-exp-${i}`, noAge: true, message: `The card for ${name(i + 20)} expires before the October blowout`, since: `2027-0${1 + (i % 9)}-01T00:00:00Z` })),
  { kind: "not-closed", key: "late-1", visitId: "v-late-1", message: "Rowan Marsh's fall blowout on Oct 29 is late", since: ago(4) },
  { kind: "not-closed", key: "late-2", visitId: "v-late-2", message: "Sage Pruitt's repair on Oct 30 is late", since: ago(3) },
  { kind: "text-reply", key: "customer:c-text-1", conversationId: "customer:c-text-1", message: "Kit Okafor texted: Can you come Thursday instead?", since: ago(0, 2) },
  ...many(9, (i) => ({ kind: "customer-changed", key: `change-${i}`, visitId: `v-change-${i}`, message: i % 3 === 0 ? `${name(i + 2)} canceled Fall blowout, Thu, Oct ${21 + i}, ${TOWN[i % 6]}. The day is free.` : i % 3 === 1 ? `${name(i + 2)} moved Fall blowout from Mon, Oct 25 to Thu, Oct 28, ${TOWN[i % 6]}, Ryan.` : `${name(i + 2)} booked Repair, Wed, Nov 3, 10:30 am, ${TOWN[i % 6]}.`, since: ago(i, 3 + i) })),
  ...many(4, (i) => ({ kind: "new-pass", key: `pass-${i}`, passId: `p-${i}`, jobId: `j-pass-${i}`, message: `New Season Pass: ${first(i + 11)}, ${TOWN[(i + 2) % 6]}, ${6 + i} zones`, since: ago(i * 3, 5) })),
  { kind: "quote-decided", key: "Q-2027-0031", message: "Harper Lindqvist approved quote Q-2027-0031, $1,240.", since: ago(1, 6) },
  // older than two weeks: not on Home any more
  ...many(6, (i) => ({ kind: "new-pass", key: `old-pass-${i}`, passId: `p-old-${i}`, message: `New Season Pass: ${first(i)}, Erie, 6 zones`, since: ago(20 + i) })),
]
