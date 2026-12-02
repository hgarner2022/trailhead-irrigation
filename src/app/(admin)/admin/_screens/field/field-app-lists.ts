// Two lists the app builds from its stops (pure; Storybook only): what waits in Ryan's Inbox (the office's Needs action rows, and a tech's Not done with its reason) and what a search finds (people first, then their open stop, then the
// documents). Kept out of FieldApp so it stays one readable file.
import type { Attention } from "@/lib/admin/types"
import type { SearchHit } from "@/lib/admin/search-hit"
import { firstNameOf } from "@/lib/admin/people"
import { allRows, contactOf, customerIdOf } from "../design/walkthrough/jobs-data"
import { customerRows, INVOICES } from "../design/walkthrough/data"
import { searchDesign } from "../design/DesignShell"
import type { FieldStop } from "./field-model"
import { fieldHits, type FieldViewer } from "./field-search"
import { stopLine } from "./field-view"
import { NOT_DONE_ROW } from "./field-app-fixture"
import { PUSH_SAMPLES } from "./push-fixture"

/** The Needs action rows this person reads: an admin every row (and a stop marked Not done in this walk adds its own), a tech the rows about their own visits. */
export function needRowsFor(role: "tech" | "admin", stops: readonly FieldStop[], day: string): Attention[] {
  const notDone: Attention[] = role === "admin" ? [NOT_DONE_ROW, ...stops.filter((s) => s.notDone).map((s) => ({ kind: "unplaced" as const, key: `not-done-${s.id}`, visitId: s.id, since: `${day}T19:00:00Z`, message: `${firstNameOf(s.visit?.personName) ?? "Aaron"} could not finish ${s.street}: ${s.notDone!.replace(/^Not done, /, "")}.` }))] : []
  return [...notDone, ...PUSH_SAMPLES.flatMap((p) => (p.row ? [p.row] : [])).filter((r) => role === "admin" || stops.some((s) => s.id === r.visitId))]
}

/** What the magnifier finds: the customers (with their phone, so a Call row follows), then each one's open stop, then the jobs and, for Ryan, the requests, quotes and invoices. */
export async function searchField(viewer: FieldViewer, stops: readonly FieldStop[], day: string, q: string): Promise<SearchHit[]> {
  const customers = customerRows().map((c) => ({ id: c.id, name: c.name, street: c.street, phone: contactOf(c.name).text }))
  const jobs = allRows().map((r) => ({ id: r.id, name: r.name, customerId: customerIdOf(r.name), title: r.title, property: r.property }))
  const found = fieldHits({ customers, jobs }, viewer, q)
  const people = new Set(found.filter((h) => h.kind === "customer").map((h) => h.id))
  const open = stops.filter((s) => !s.done && people.has(customerIdOf(s.customer))).map((s): SearchHit => ({ kind: "visit", id: s.id, title: s.street, detail: stopLine(s, day).replace(`, ${s.street}`, ""), href: `/admin/schedule?visit=${s.id}` }))
  return [...found.filter((h) => h.kind === "customer"), ...open, ...found.filter((h) => h.kind !== "customer"), ...(viewer.role === "admin" ? await searchDesign({ invoices: INVOICES })(q) : [])]
}
