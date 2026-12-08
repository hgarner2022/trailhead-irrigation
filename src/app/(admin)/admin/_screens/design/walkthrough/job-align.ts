import type { GridJob } from "../JobsGridDesign"
import type { InvoiceListRow } from "../invoice-fixtures"
import type { JobPageData } from "../job-fixtures"
import { serviceFor, type ServiceKind } from "@/lib/services"
import { money, shortDate } from "@/lib/admin/format"

// The canned job pages (job-fixtures.ts) are one repair that was $145, invoiced Oct 28 and due Nov 11. A job of the world reads its own service, price and invoice dates (Dec 4 2026, round 4: Marcus's page said
// "Past due since Nov 11" over a list that said Nov 6, Reese's blowout invoice said $145 under a $95 job, Hal's spring turn-on listed a "Repair" and an invoice INV-2026-0001). Pure: the page in, the page out.

const KIND: Record<string, ServiceKind | undefined> = { "Sprinkler repair": "repair", "Spring turn-on": "turn-on", "Fall blowout": "blowout" }
const CANNED_SENT = /\b(sent|Sent) (?:Oct 28|Nov 12)\b/g
const CANNED_DUE = /\b(due|due on|since) (?:Nov 11|Nov 26)\b/g

export function alignJobPage(data: JobPageData, row: GridJob, inv: InvoiceListRow | undefined, doneIso?: string): JobPageData {
  const amount = money(inv?.amount ?? row.total)
  const sent = inv ? shortDate(inv.sentOn) : null
  const due = inv ? shortDate(inv.dueOn) : null
  const fix = <T,>(part: T): T => {
    let t = JSON.stringify(part).replaceAll("$145", amount)
    if (sent) t = t.replace(CANNED_SENT, `$1 ${sent}`).replaceAll("\"sent\":\"Oct 28\"", `"sent":"${sent}"`).replaceAll("\"sent\":\"Nov 12\"", `"sent":"${sent}"`)
    if (due) t = t.replace(CANNED_DUE, `$1 ${due}`).replaceAll("\"due\":\"Nov 11\"", `"due":"${due}"`).replaceAll("\"due\":\"Nov 26\"", `"due":"${due}"`)
    // the canned messages bill "your repair": a blowout or a turn-on says its own name
    if (row.service !== "Sprinkler repair") t = t.replace(/your repair\b/g, `your ${row.service.toLowerCase()}`).replace(/\bthe repair at\b/g, `the ${row.service.toLowerCase()} at`)
    // the canned payment was recorded on Nov 12, to Andrea's Venmo: a job done on another day says that day and its own customer's handle
    if (doneIso && doneIso !== "2026-11-12") t = t.replaceAll("2026-11-12T17:", `${doneIso}T17:`)
    const [first, last] = row.name.toLowerCase().split(" ")
    if (row.name !== "Andrea Dalton") t = t.replaceAll("@andrea-d", `@${first}-${last?.[0] ?? "x"}`)
    if (dayFix) t = t.replaceAll("Wed, Nov 18", dayFix).replaceAll("Thu, Nov 12", dayFix)
    if (inv) t = t.replaceAll("invoice 1042", `invoice ${inv.number}`)
    return JSON.parse(t) as T
  }
  // the canned day texts ("your repair is Wed, Nov 18", "tomorrow, Thu, Nov 12") say the day this job was done or is booked
  const dayRaw = data.when.find(([k]) => k === "Day")?.[1]
  const day = typeof dayRaw === "string" ? dayRaw : ""
  const dayFix = day && /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d+(, \d{4})?$/.test(day) ? day : null
  const kind = KIND[row.service]
  const def = kind ? serviceFor(kind, 6) : undefined
  const lines = data.lines.map((l) => (row.service === "Sprinkler repair" || l.canceled ? l : { ...l, name: row.title, description: def?.description ?? "", amount: money(row.total) }))
  return { ...data, billing: fix(data.billing), totals: fix(data.totals), notes: fix(data.notes), messages: fix(data.messages), lines, ...(typeof data.notice === "string" && dayFix ? { notice: data.notice.replaceAll("Tue, Nov 10", dayFix) } : {}) }
}
