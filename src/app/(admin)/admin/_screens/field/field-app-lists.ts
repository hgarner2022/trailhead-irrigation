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
import { MESSAGE_CLIENTS } from "./field-fixture"
import type { MessagePerson } from "./messages-model"
import { money } from "@/lib/admin/format"
import { todayMoney } from "../home-model"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { shortDate } from "@/lib/admin/format"
import { undeliveredMessage } from "@/lib/messaging/delivery-report"
import { REQUEST_FIXTURES, stateOf } from "../design/requests/request-model"
import { LATE_VISITS, MESSAGES } from "./field-fixture"

/**
 * The Needs action rows this person reads, all from the app's one sample world (Hannah, Dec 3 2026): the admin snapshot's own `attention` rows (the card that did not go through, a cancelled pass, a card about to expire, dated on the
 * sample day), the rows the office's own `shape.ts` words for the field's visits (a visit left open: "Nick's repair on Nov 11 is late"; a visit with no day), the delivery report's own line for a text that did not arrive
 * (`undeliveredMessage`) and, in this prototype only, the newest New request from the office prototype's requests (a request is NOT IN THE DATABASE YET, so no real build row exists). An admin reads every row, a tech the rows about his own visits.
 */
export function needRowsFor(role: "tech" | "admin", stops: readonly FieldStop[], day: string): Attention[] {
  const at = (hh: string) => `${day}T${hh}:00Z`
  const first = (s: FieldStop) => firstNameOf(s.visit?.personName) ?? "Aaron"
  const own = (r: Attention) => role === "admin" || stops.some((s) => s.id === r.visitId)
  const snapshotRows: Attention[] = (snapshot as unknown as AdminData).attention.map((a, i) => ({ ...a, since: at(`1${i}`) }))
  const late: Attention[] = LATE_VISITS.map((v, i) => ({ kind: "not-closed", key: v.id, visitId: v.id, message: `${v.clientName}'s ${v.kind} on ${shortDate(v.scheduledOn!)} is late`, since: at(`0${5 + i}`) }))
  const notDone: Attention[] = (role === "admin" ? stops : []).filter((s) => s.notDone).map((s) => ({ kind: "unplaced" as const, key: `not-done-${s.id}`, visitId: s.id, since: at("19"), message: `${first(s)} could not finish ${s.street}: ${s.notDone!.replace(/^Not done, /, "")}.` }))
  const unsent: Attention[] = MESSAGES.filter((m) => m.deliveryStatus === "undelivered" && m.visitId).map((m) => ({ kind: "text-undelivered", key: m.id, visitId: m.visitId, since: m.at, message: undeliveredMessage(MESSAGE_CLIENTS.find((c) => c.id === m.clientId)?.firstName ?? "", m.kind, m.deliveryError) }))
  const request = role === "admin" ? requestRows() : []
  return [...late, ...notDone, ...unsent, ...request, ...(role === "admin" ? snapshotRows : [])].filter(own)
}

/** The newest New request the office prototype draws, worded as the office words it (`src/lib/portal/alerts.ts`). NOT IN THE DATABASE YET: a request has no table. */
function requestRows(): Attention[] {
  const r = REQUEST_FIXTURES.filter((x) => stateOf(x) === "new")[0]
  return r ? [{ kind: "quote-request", key: r.id, since: r.receivedAt, message: `New request from ${r.first} ${r.last}, ${r.service || "a question"}, ${r.town}.` }] : []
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


/** An admin's day in money: the office's Today strip's own function and labels, over this day's visits at their lines' price. */
export function dayMoneyOf(stops: readonly FieldStop[], day: string): { label: string; value: string }[] {
  const figures = todayMoney(stops.flatMap((s) => (s.visit && !s.notDone ? [{ ...s.visit, ...(s.done ? { status: "completed" as const, completedOn: s.visit.completedOn ?? day } : {}), ...(s.done && s.money === "paid" && !(s.visit.payments ?? []).length ? { payments: [{ id: `pay-${s.id}`, visitId: s.id, amount: s.price, method: "cash", status: "succeeded" as const }] } : {}) }] : [])), (v) => stops.find((s) => s.id === v.id)?.price ?? 0, `${day}T19:00:00Z`)
  return [{ label: "Today", value: money(figures.today) }, { label: "Done", value: money(figures.done) }, { label: "Ahead", value: money(figures.ahead) }, { label: "Unpaid", value: money(figures.owed) }]
}

/** The customers messages are about, as the Inbox and the threads read them. */
export const messagePeople = (): MessagePerson[] => MESSAGE_CLIENTS.map((c) => { const name = [c.firstName, c.lastName].filter(Boolean).join(" "); return { clientId: c.id, customerId: customerIdOf(name), name, firstName: c.firstName, street: c.address, ...(c.phone ? { phone: c.phone } : {}), ...(c.email ? { email: c.email } : {}) } })
