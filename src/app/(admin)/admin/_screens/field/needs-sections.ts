// The fourth tab's rows in fixed sections (docs/plans/2026-12-02-field-app-holistic-design.md, 3.12; Hannah, Dec 2 2026: the tab is Needs action, Messages a section in it). Pure. A row has exactly one kind and the kind decides
// its section; the longest waiting is first inside a section. Section words are the admin's own: Visits, Customers, Money.
import type { Attention } from "@/lib/admin/types"

export type NeedSection = "Visits" | "Customers" | "Money"

const SECTION: Partial<Record<Attention["kind"], NeedSection>> = {
  "not-closed": "Visits",
  unplaced: "Visits",
  scheduled: "Visits",
  waiting: "Visits",
  "quote-request": "Customers",
  "customer-changed": "Customers",
  "pass-cancelled": "Customers",
  "text-undelivered": "Customers",
  "text-reply": "Customers",
  "charge-failed": "Money",
  owed: "Money",
  "charge-not-pressed": "Money",
  overdue: "Money",
  "no-card": "Money",
  "card-expiring": "Money",
}

export const NEED_SECTIONS: readonly NeedSection[] = ["Visits", "Customers", "Money"]

/** Rows with a section (a row for information only, such as a new pass, has none and is not counted), grouped and oldest first. A tech has no Money section. */
export function needSections(rows: readonly Attention[], role: "admin" | "tech"): { section: NeedSection; rows: Attention[] }[] {
  return NEED_SECTIONS.filter((s) => role === "admin" || s !== "Money")
    .map((section) => ({ section, rows: rows.filter((r) => SECTION[r.kind] === section).sort((a, b) => a.since.localeCompare(b.since)) }))
    .filter((g) => g.rows.length > 0)
}

const URGENT: ReadonlySet<Attention["kind"]> = new Set(["charge-failed", "overdue", "not-closed", "text-undelivered"])

/** Home's Needs action: one line per section with its count and its oldest row's own words, the sections holding something urgent (a failed card, a past due invoice, a visit not closed, a text not delivered) first. */
export function needLines(rows: readonly Attention[], role: "admin" | "tech"): { section: NeedSection; count: number; urgent: boolean; line: string }[] {
  return needSections(rows, role)
    .map((g) => ({ section: g.section, count: g.rows.length, urgent: g.rows.some((r) => URGENT.has(r.kind)), line: g.rows[0]?.message ?? "" }))
    .sort((a, b) => Number(b.urgent) - Number(a.urgent))
}
