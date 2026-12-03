// What one person may find and open in the field (docs/ROLES.md, Dec 1 2026). A tech sees only the customers and jobs tied to their own visits, plus search to find or add a customer; an admin sees everything.
// Pure, like `quote-access.ts`: the caller says whose customers they are, and the lists, the search and the pages ask here. Nothing checks a role anywhere else.
import { formatPhone } from "@/lib/format/contact"
import { recordHref } from "@/components/blocks/record-preview-model"
import { telHref } from "@/components/blocks/CustomerCard"
import type { SearchHit } from "@/lib/admin/search-hit"
import type { QuoteViewer } from "./quote-access"

export type FieldViewer = QuoteViewer

export interface SearchCustomer {
  id: string
  name: string
  street: string
  phone?: string
}
export interface SearchJob {
  id: string
  /** the customer's name */
  name: string
  customerId: string
  title: string
  property: string
}

export const canSeeCustomer = (customerId: string, v: FieldViewer): boolean => v.role === "admin" || v.customerIds.includes(customerId)

/** The rows of a list one person may see: every row for an admin, the rows of their own customers for a tech. */
export const ownRows = <T,>(rows: readonly T[], customerIdOf: (row: T) => string, v: FieldViewer): T[] => (v.role === "admin" ? [...rows] : rows.filter((r) => v.customerIds.includes(customerIdOf(r))))

const digits = (s: string) => s.replace(/\D/g, "")

/** The customers and jobs a query finds, limited to what the person may see: by name, street or phone, and a job by its name too. Under two letters it finds nothing, as the office's search does. */
export function fieldHits(world: { customers: readonly SearchCustomer[]; jobs: readonly SearchJob[] }, v: FieldViewer, query: string): SearchHit[] {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const phone = digits(q)
  const customers = ownRows(world.customers, (c) => c.id, v)
    .filter((c) => `${c.name} ${c.street}`.toLowerCase().includes(q) || (phone.length >= 3 && digits(c.phone ?? "").includes(phone)))
    .map((c): SearchHit => ({ kind: "customer", id: c.id, title: c.name, detail: c.street, href: recordHref.customer(c.id), ...(c.phone ? { contact: formatPhone(c.phone), callHref: telHref(c.phone) } : {}) }))
  const jobs = ownRows(world.jobs, (j) => j.customerId, v)
    .filter((j) => `${j.name} ${j.title} ${j.property}`.toLowerCase().includes(q))
    .map((j): SearchHit => ({ kind: "job", id: j.id, title: j.title, detail: `${j.name}, ${j.property}`, href: recordHref.job(j.id) }))
  return [...customers, ...jobs]
}
