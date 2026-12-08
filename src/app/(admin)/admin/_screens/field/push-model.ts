// Push notifications for the field app, pure (Hannah said yes, Dec 2 2026; real sending, APNs through Expo, is on the real-build list). NO invented events: a push goes only for something the office already raises,
// a Needs action row (`Attention` kinds, `admin_alert`) or a message to the crew (`src/emails/messages/catalog.ts`, "To the crew, not the customer"). The title is that alert's own name (the Needs action row's name, or the
// catalog's), the body is its own sentence (the row's `message`, or the crew text without its "Trailhead: " opener and its link), and a tap opens the record in place, exactly as the Needs action row does.
// Who gets it: the person on the visit when the push is about a visit of theirs; an admin gets every one. A silent push only raises the badge and waits in Needs action.
import type { Attention } from "@/lib/admin/types"

export type PushId = "crew-assigned" | "customer-changed" | "quote-decided" | "new-request" | "charge-failed" | "not-closed" | "text-undelivered" | "owed" | "overdue" | "card-expiring" | "new-pass"

export interface PushDef {
  id: PushId
  /** the title: the alert's existing name (NeedsAttention's `KINDS` name, or the catalog's) */
  title: string
  /** where the words come from */
  source: { from: "needs-action"; kind: Attention["kind"] } | { from: "crew-message"; id: string }
  /** `person`: the person on the visit, and every admin. `admins`: admins only */
  to: "person" | "admins"
  /** what a tap opens, in place */
  opens: "visit" | "job" | "customer" | "quote" | "request" | "invoice"
  /** badge only: no sound, no banner */
  silent: boolean
}

export const PUSHES: readonly PushDef[] = [
  { id: "crew-assigned", title: "Crew assigned", source: { from: "crew-message", id: "crew-assigned" }, to: "person", opens: "visit", silent: false },
  { id: "customer-changed", title: "Customer change", source: { from: "needs-action", kind: "customer-changed" }, to: "person", opens: "visit", silent: false },
  { id: "quote-decided", title: "A quote was decided", source: { from: "crew-message", id: "quote-decided-staff" }, to: "admins", opens: "quote", silent: false },
  { id: "new-request", title: "A new request", source: { from: "crew-message", id: "new-request-staff" }, to: "admins", opens: "request", silent: false },
  { id: "charge-failed", title: "Card failed", source: { from: "needs-action", kind: "charge-failed" }, to: "admins", opens: "customer", silent: false },
  { id: "not-closed", title: "Late jobs", source: { from: "needs-action", kind: "not-closed" }, to: "person", opens: "visit", silent: false },
  { id: "text-undelivered", title: "Text problem", source: { from: "needs-action", kind: "text-undelivered" }, to: "person", opens: "visit", silent: true },
  { id: "owed", title: "Complete, unpaid", source: { from: "needs-action", kind: "owed" }, to: "person", opens: "visit", silent: true },
  { id: "overdue", title: "Invoice past due", source: { from: "needs-action", kind: "overdue" }, to: "admins", opens: "invoice", silent: true },
  { id: "card-expiring", title: "Card expiring", source: { from: "needs-action", kind: "card-expiring" }, to: "admins", opens: "customer", silent: true },
  { id: "new-pass", title: "New pass", source: { from: "needs-action", kind: "new-pass" }, to: "admins", opens: "job", silent: true },
]

export const pushOf = (id: PushId): PushDef => PUSHES.find((p) => p.id === id)!

/** A crew text as a push body: the same sentence without the "Trailhead: " opener (the app's name is on the push already) and without the link (a tap opens the record). */
export const pushBody = (text: string): string => text.replace(/^Trailhead: /, "").replace(/\s*Open the visit: \S+$/, "").trim()

export interface PushPerson {
  id: string
  role: "admin" | "tech"
}

/** Who a push goes to: every admin, and for a push about a visit the person on it. A person who turned the group off gets none. */
export function pushRecipients(def: PushDef, people: readonly PushPerson[], visitPersonId: string | null | undefined, off: Readonly<Record<string, readonly PushId[]>> = {}): string[] {
  return people.filter((p) => (p.role === "admin" || (def.to === "person" && p.id === visitPersonId)) && !(off[p.id] ?? []).includes(def.id)).map((p) => p.id)
}

/** The groups one person may turn on or off in More: an admin every one, a tech the ones a tech can be sent. */
export const pushesFor = (role: "admin" | "tech"): PushDef[] => PUSHES.filter((p) => role === "admin" || p.to === "person")

/** The Needs action kind a push maps to, when it has a row there (a crew message has none of its own: Crew assigned is the visit on My day, a decided quote and a new request are the Quotes and Requests counts). */
export const attentionKindOf = (def: PushDef): Attention["kind"] | undefined => (def.source.from === "needs-action" ? def.source.kind : def.id === "new-request" ? "quote-request" : undefined)

/** What does NOT send a push, and why: the office raises no alert for it yet, so the field invents none. */
export const NOT_PUSHED = [
  { what: "A customer replied to a text", why: "Two-way texting is not built: the office has no row or message for a reply yet." },
  { what: "A payment was received", why: "The office raises no alert for a payment; it shows as Paid on the visit and in Needs action nothing is needed." },
] as const
