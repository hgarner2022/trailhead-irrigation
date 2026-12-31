import { customerUrl, jobUrl, visitUrl } from "@/lib/admin/links"
import type { SearchHit } from "@/lib/admin/search-hit"
import { matchedProperty, placeOf } from "@/lib/admin/properties"
import type { AdminData } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { CUSTOMER_STATUS_WORDS } from "@/lib/customers/status"
import { customerRows } from "./customers-model"
import { jobRows } from "./jobs-model"
import { dayLabel } from "./visit-panel-model"
import { visitRows } from "./visits-model"

// Cmd+K (docs/plans/2026-11-18-admin-holistic-design.md, section 4): one search over customers, jobs, the invoices that are out and the days work is scheduled, by name,
// street, phone, pass number or invoice number. Every word of the query must be somewhere in the record's text; a phone matches in any format. A hit names the record
// it opens and the page that shows it. Up to six customers, each with the phone and email under the name so two of one name are told apart, and three
// jobs and three days, each group ending "See all N" when there are more (a street matches every job on it). Pure; the server action reads the data and calls this.

const CUSTOMERS = 6
const OTHERS = 3
const MIN_LENGTH = 2
const digits = (s: string) => s.replace(/\D/g, "")

/** The words of a query; one typed as a phone number, "(303) 555-0148" as the app itself writes it, is its digits (without a leading +1), one word. A street or a number of a record keeps its words. */
export function wordsOf(query: string): string[] {
  const typed = query.trim()
  const phone = /^\+?[\d\s().-]+$/.test(typed) ? digits(typed) : ""
  if (phone.length >= 7) return [phone.length === 11 ? phone.replace(/^1/, "") : phone]
  return typed.toLowerCase().split(/\s+/).filter(Boolean)
}

/** True when every word of `query` is in `text`, and a run of digits in the query matches the digits of a phone number. */
function matches(words: string[], text: string): boolean {
  const lower = text.toLowerCase()
  const numbers = digits(text)
  return words.every((w) => lower.includes(w) || (/^\d{3,}$/.test(w) && numbers.includes(w)))
}

/** The first `OTHERS` hits of a group, and a "See all N" line to its list when there are more. */
function capped(hits: SearchHit[], kind: SearchHit["kind"], noun: string, href: string): SearchHit[] {
  if (hits.length <= OTHERS) return hits
  return [...hits.slice(0, OTHERS), { kind, id: "see-all", title: `See all ${hits.length} ${noun}`, detail: "", href, seeAll: true }]
}

export function searchRecords(data: AdminData, today: string, query: string): SearchHit[] {
  const words = wordsOf(query)
  if (words.join("").length < MIN_LENGTH) return []
  const clients = new Map(data.clients.map((c) => [c.id, c]))
  const customers = customerRows(data, today)
    .filter((r) => matches(words, [r.name, r.places, r.phone ?? "", r.email ?? "", r.passNumber ?? ""].join(" ")))
    .slice(0, CUSTOMERS)
    .map((r): SearchHit => {
      const contact = [r.phone ? formatPhone(r.phone) : "", r.email ?? ""].filter(Boolean).join(" · ")
      const client = clients.get(r.id)
      const at = placeOf(client, matchedProperty(client, query)?.id)
      // the prototype's hit: "480 Briggs St, Erie · Active", "· Do not service" when marked; an archived customer is still found and says so
      const detail = [[at.address, at.town].filter(Boolean).join(", "), CUSTOMER_STATUS_WORDS[r.status], ...(r.dns ? ["Do not service"] : [])].filter(Boolean).join(" · ")
      return { kind: "customer", id: r.id, title: r.name, detail, href: customerUrl(r.id), ...(contact ? { contact } : {}) }
    })
  const allJobs = jobRows(data, today)
  // An invoice that is out is found by its number ("INV-2026-0042", or just "0042") or its customer (Hannah, Nov 25 2026, as Jobber's search finds one).
  // The hit is titled with the number and opens the invoice's own page.
  const invoices = (data.jobs ?? []).flatMap((job): SearchHit[] => {
    const row = allJobs.find((r) => r.id === job.id)
    if (!job.invoice || !row || !matches(words, `${job.invoice.number} ${row.search}`)) return []
    return [{ kind: "invoice", id: job.invoice.id, title: job.invoice.number, detail: `${row.name}, ${row.title} · ${row.moneyText}`, href: `/admin/invoices/${encodeURIComponent(job.invoice.id)}` }]
  })
  const jobs = allJobs
    .filter((r) => matches(words, `${r.search} ${r.title} ${r.kindLabel}`))
    .map((r): SearchHit => ({ kind: "job", id: r.id, title: `${r.name}, ${r.title}`, detail: [r.property, r.stageLabel].filter(Boolean).join(" · "), href: jobUrl(r.id) }))
  // A canceled or skipped visit is not work: it is left out, so a search never offers a day that is gone or calls it "no day yet".
  const days = visitRows(data, today)
    .filter((r) => r.work !== "cancelled" && matches(words, `${r.search} ${r.kindLabel} ${r.passNumber ?? ""}`))
    .map((r): SearchHit => ({ kind: "visit", id: r.id, title: r.name, detail: r.day ? `${r.kindLabel}, ${dayLabel(r.day)}` : `${r.kindLabel}, Unscheduled`, href: visitUrl(r.id) }))
  return [...customers, ...capped(jobs, "job", "jobs", "/admin/jobs"), ...capped(invoices, "invoice", "invoices", "/admin/invoices"), ...capped(days, "visit", "days", "/admin/schedule?view=list")]
}
