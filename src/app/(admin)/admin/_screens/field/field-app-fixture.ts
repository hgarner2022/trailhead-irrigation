import type { ChoiceRow, InboxItem } from "@/components/blocks/field"
import type { Person } from "@/lib/admin/types"
// What the app walk needs beyond Tech Two's day (Storybook only): customers to find, the catalogue as the Book and Quote sheets list it (the prices are the website's), open days, the inbox and Ryan's people. The 555 numbers ring nowhere.
import type { QuoteCustomer } from "./quote-flow-model"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import type { PhoneListRow } from "@/components/blocks/PhoneList"

const person = (id: string, name: string): Person => ({ id, name, initials: name.split(" ").map((w) => w[0]).join(""), role: "tech", workingDays: [], capacityByKind: { "turn-on": 6, inspection: 6, blowout: 6, repair: 4 } } as unknown as Person)
/** Ryan first (the signed-in person), then the team; `makePeople(n)` makes a team of n for the stories that prove the menu scales */
export const PEOPLE: Person[] = [person("me", "Ryan Garner"), person("person_truck-2", "Tech Two")]
export const makePeople = (n: number): Person[] => [person("me", "Ryan Garner"), person("person_truck-2", "Tech Two"), ...Array.from({ length: Math.max(0, n - 2) }, (_, i) => person(`p${i + 3}`, `Person Number ${i + 3}`))].slice(0, n)

export interface BookCustomer {
  id: string
  name: string
  line: string
}

export const CUSTOMERS: BookCustomer[] = [
  { id: "c1", name: "Amy Reyes", line: "(303) 555-0101 · 3 Coal Creek Dr, Erie" },
  { id: "c2", name: "Nick Larson", line: "(303) 555-0102 · 880 Main St, Broomfield" },
  { id: "c5", name: "Paul Ortiz", line: "(303) 555-0105 · 12 Pine Ct, Lafayette" },
]

/** The customers the field quote can pick, with the property each has on file (the office's New quote picks a customer and what it is for) */
export const QUOTE_CUSTOMERS: QuoteCustomer[] = [
  { id: "c1", name: "Amy Reyes", first: "Amy", phone: "(303) 555-0101", email: "amy@example.com", street: "3 Coal Creek Dr", town: "Erie", onFile: true },
  { id: "c2", name: "Nick Larson", first: "Nick", phone: "(303) 555-0102", street: "880 Main St", town: "Broomfield", onFile: true },
  { id: "c5", name: "Paul Ortiz", first: "Paul", email: "paul@example.com", street: "12 Pine Ct", town: "Lafayette", onFile: true },
]

export const SERVICES: ChoiceRow[] = [
  { value: "turn-on", label: "Spring turn-on", detail: "$145" },
  { value: "blowout", label: "Fall blowout", detail: "$95" },
  { value: "repair", label: "Repair", detail: "$145" },
]
export const PRICE: Record<string, number> = { "turn-on": 145, blowout: 95, repair: 145 }

const times = (...hh: string[]) => hh.map((start, i) => ({ start, best: i === 0 }))
export const OFFERS: DayTimeOffer[] = [
  { day: "2026-11-13", times: times("09:00", "10:30", "13:00") },
  { day: "2026-11-16", times: times("08:00", "11:00", "14:00") },
  { day: "2026-11-17", times: times("09:30", "13:30") },
]

export const INBOX: InboxItem[] = [
  { id: "i1", kind: "reply", title: "Nick Larson replied", line: "Can you come after 3?", time: "10:52 am", unread: true },
  { id: "i2", kind: "paid", title: "Paid, card", line: "Christopher Bishop, $95", time: "9:40 am", unread: true },
  { id: "i3", kind: "moved", title: "A visit moved to you", line: "Paul Ortiz, Friday at 9 am", time: "Yesterday" },
  { id: "i4", kind: "quote", title: "Quote approved", line: "Cory Hale, $240", time: "Yesterday" },
]

export const JOBS: (PhoneListRow & { filters: Record<string, string> })[] = [
  { id: "j1", title: "Christopher Bishop", line: "Season Pass 2027", status: "scheduled", when: "Thu, Nov 12", money: "$95 unpaid", filters: { stage: "open" } },
  { id: "j2", title: "Nick Larson", line: "Repair", status: "needs-a-day", money: "$145 unpaid", filters: { stage: "open" } },
  { id: "j3", title: "Amy Reyes", line: "Fall blowout", status: "paid", filters: { stage: "done" } },
  { id: "j4", title: "Paul Ortiz", line: "Fall blowout", status: "scheduled", when: "Mon, Nov 16", filters: { stage: "open" } },
]
export const JOB_FILTERS = [{ id: "stage", label: "Status", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] }]
