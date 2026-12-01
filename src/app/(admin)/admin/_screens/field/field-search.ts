// Search in the field (Dec 1 2026, parity matrix N2): the office's Cmd+K (`CommandSearch`) behind the header's magnifier. A person finds a customer, a job or a day by name, street, phone or number; the matching
// reads only what this person may see (Hannah's decision (a): a tech sees the customers and jobs tied to their own visits and their own schedule), and the last row is always "New customer", so a tech can add one.
// Pure and synchronous underneath; the box asks for a promise. Words are the office's: the groups Customers, Jobs and Days.
import { shortDay } from "@/lib/admin/format"
import type { SearchHit } from "@/lib/admin/search-hit"
import type { FieldStop } from "./field-model"

export interface SearchCustomer { id: string; name: string; line: string }
export interface FieldSearchData {
  customers: readonly SearchCustomer[]
  /** `title` is the customer, `line` the service, `extra` more words to match (the property) */
  jobs: readonly { id: string; title: string; line: string; extra?: string }[]
  /** the person's own visits: found by the street, the customer or the day */
  stops: readonly FieldStop[]
}

export const NEW_CUSTOMER_ID = "new"
const digits = (s: string) => s.replace(/\D/g, "")
const norm = (s: string) => s.toLowerCase()
const MAX = 5

/** True when every word of the query is in the text, or the query's digits are in the text's digits (a phone number). */
export function matches(text: string, query: string): boolean {
  const q = norm(query).trim()
  if (!q) return false
  if (q.split(/\s+/).every((w) => norm(text).includes(w))) return true
  const d = digits(q)
  return d.length >= 3 && digits(text).includes(d)
}

export function searchField(data: FieldSearchData, query: string): SearchHit[] {
  const q = query.trim()
  const customers = data.customers.filter((c) => matches(`${c.name} ${c.line}`, q)).slice(0, MAX).map((c): SearchHit => ({ kind: "customer", id: c.id, title: c.name, detail: c.line.split(" · ").slice(1).join(" · ") || c.line, href: "", contact: c.line.split(" · ")[0] }))
  const jobs = data.jobs.filter((j) => matches(`${j.title} ${j.line} ${j.extra ?? ""}`, q)).slice(0, MAX).map((j): SearchHit => ({ kind: "job", id: j.id, title: j.line, detail: j.title, href: "" }))
  const days = data.stops.filter((s) => matches(`${s.street} ${s.customer} ${s.town} ${s.service} ${s.phone ?? ""}`, q)).slice(0, MAX).map((s): SearchHit => ({ kind: "visit", id: s.id, title: s.street, detail: `${shortDay(s.day)} · ${s.customer} · ${s.service}`, href: "" }))
  return [...customers, ...jobs, ...days, { kind: "customer", id: NEW_CUSTOMER_ID, title: "New customer", detail: "Add customer", href: "" }]
}
