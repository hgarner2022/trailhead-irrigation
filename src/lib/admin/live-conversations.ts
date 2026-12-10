import type { Message } from "@/lib/admin/types"
import type { MessagePerson } from "@/components/blocks/messages/conversation-model"

// The live Messages, translated (docs/plans/2026-12-04-two-way-texting-backend.md). `conversations.list` and `conversations.get` answer in the API's own shapes
// (copied here as plain types so a client file never imports the server handlers); the Messages drawer of the prototype
// (`src/components/blocks/messages/`) draws `Message` rows and `MessagePerson`s. This is the ONE place one becomes the other, so a story of the drawer and the
// live screen are the same components over the same shapes. Pure: no React, no I/O.

export interface ConversationSummary {
  /** `customer:<customer id>` or `phone:<number>` */
  id: string
  customerId: string | null
  /** the customer's name, or Unknown for a number no customer has */
  name: string
  unknown: boolean
  /** only for a caller with the write scope */
  phone: string | null
  street: string | null
  last: { preview: string; at: string; direction: "in" | "out" }
  unread: boolean
  unreadCount: number
  count: number
}

export interface ThreadMessage {
  id: string
  direction: "in" | "out"
  body: string
  at: string
  /** a person's first name, the customer's first name (Unknown) for a reply, and Trailhead for every automatic text */
  sender: string
  kind: string | null
  delivery: { label: "Sent" | "Delivered" | "Not delivered" | "Queued" | "Not sent"; reason: string | null; trouble: boolean } | null
  about: { type: "visit" | "invoice"; id: string } | null
  mediaCount: number
  keyword: "stop" | "start" | null
}

export interface ConversationRead {
  conversation: ConversationSummary
  messages: ThreadMessage[]
  truncated: boolean
}

/** The caller as the drawer's list reads it: the API already holds a tech to their own customers, so the drawer reads every row it was given. */
export const LIVE_VIEWER = { role: "admin" as const, me: "", customerIds: [] as string[] }

/** The person a row or a thread is with. The conversation id is the id the messages carry, so a number no customer has (`phone:<number>`) is told apart by it. */
export function personOf(c: ConversationSummary, email?: string): MessagePerson {
  const first = c.unknown ? "" : (c.name.split(/\s+/)[0] ?? "")
  return { clientId: c.id, customerId: c.customerId ?? "", name: c.name, firstName: first, street: c.street ?? undefined, phone: c.phone ?? undefined, email }
}

/** The words of a delivery, "Not delivered: Filtered by the carrier". */
const deliveryLine = (d: NonNullable<ThreadMessage["delivery"]>): string => (d.reason ? `${d.label}: ${d.reason}` : d.label)

/** One text of a thread as the drawer draws it. `jobOfInvoice` finds the job whose open invoice a text is about (the drawer carries only open invoices, so a paid one has no button). */
export function messageOf(m: ThreadMessage, conversationId: string, jobOfInvoice: (invoiceId: string) => string | undefined): Message {
  const invoiceJob = m.about?.type === "invoice" ? jobOfInvoice(m.about.id) : undefined
  const base: Message = {
    id: m.id,
    clientId: conversationId,
    channel: "sms",
    // an invoice or its reminder is what puts "Open invoice" under a text; any other text about a visit is a note to the drawer
    kind: invoiceJob ? "invoice" : m.kind === "note" || m.kind === "on-the-way" ? (m.kind as Message["kind"]) : "note",
    body: m.body,
    at: m.at,
    status: "sent",
    ...(m.about?.type === "visit" ? { visitId: m.about.id } : {}),
    ...(invoiceJob ? { jobId: invoiceJob } : {}),
  }
  if (m.direction === "in") return { ...base, direction: "in", status: "delivered", ...(m.keyword ? { keyword: m.keyword } : {}) }
  return { ...base, ...(m.sender !== "Trailhead" ? { sentBy: m.sender } : {}), ...(m.delivery ? { delivery: { line: deliveryLine(m.delivery), trouble: m.delivery.trouble } } : {}) }
}

/** The newest text of each conversation, which is all the list draws of a row. */
export function lastMessageOf(c: ConversationSummary): Message {
  return { id: `last-${c.id}`, clientId: c.id, channel: "sms", kind: "note", body: c.last.preview, at: c.last.at, status: "sent", ...(c.last.direction === "in" ? { direction: "in" as const, status: "delivered" as const } : {}) }
}

/** The conversations with a red dot. */
export const unreadIds = (rows: readonly ConversationSummary[]): Set<string> => new Set(rows.filter((r) => r.unread).map((r) => r.id))

/** What the drawer is given: every row's newest text, with the open conversation's whole thread in place of its newest (and none of its newest while the thread is still being read, so nothing flashes). */
export function drawerMessages(rows: readonly ConversationSummary[], open: ConversationRead | undefined, jobOfInvoice: (invoiceId: string) => string | undefined, openId?: string): Message[] {
  const others = rows.filter((r) => r.id !== openId && r.id !== open?.conversation.id).map(lastMessageOf)
  return open ? [...others, ...open.messages.map((m) => messageOf(m, open.conversation.id, jobOfInvoice))] : others
}

/** The people of the drawer: every row, and the open conversation when it is not among them (a link to a thread beyond the list's newest 100). */
export function drawerPeople(rows: readonly ConversationSummary[], open: ConversationRead | undefined, emailOf: (customerId: string) => string | undefined): MessagePerson[] {
  const all = rows.map((r) => personOf(r, r.customerId ? emailOf(r.customerId) : undefined))
  const o = open?.conversation
  if (o && !all.some((p) => p.clientId === o.id)) all.push(personOf(o, o.customerId ? emailOf(o.customerId) : undefined))
  return all
}
