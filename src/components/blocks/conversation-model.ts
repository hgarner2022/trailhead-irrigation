import { TIME_ZONE, shortDate } from "@/lib/admin/format"

// The Messages drawer's shapes and pure helpers (docs/plans/2026-12-04-two-way-texting-backend.md): what `conversations.list` and `conversations.get`
// answer, copied as plain types so a client block never imports the server handlers, and the small rules the list and the thread draw by (the time
// of a row, the day separators, the sentence a long link becomes, whether the customer has opted out). No React, no I/O.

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

const clock = new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit" })
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" })

/** "9:30 am", the way every other time in the admin reads. */
export const timeOf = (iso: string): string => clock.format(new Date(iso)).replace(/\u202f|\s/g, " ").replace("AM", "am").replace("PM", "pm")

/** The calendar day of an instant in the business's zone, "2026-12-04". */
export const dayOf = (iso: string): string => dayKey.format(new Date(iso))

/** A list row's time: the time today, the short date ("Dec 3") on any other day. */
export const rowTime = (iso: string, now: string): string => (dayOf(iso) === dayOf(now) ? timeOf(iso) : shortDate(iso, TIME_ZONE))

/** A day separator in a thread: "Today" for today, else the short date. */
export const separatorOf = (iso: string, now: string): string => (dayOf(iso) === dayOf(now) ? "Today" : shortDate(iso, TIME_ZONE))

/** The thread as day groups, oldest first, each message keeping its order. */
export function byDay(messages: ThreadMessage[]): { day: string; at: string; messages: ThreadMessage[] }[] {
  const groups: { day: string; at: string; messages: ThreadMessage[] }[] = []
  for (const m of messages) {
    const day = dayOf(m.at)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.messages.push(m)
    else groups.push({ day, at: m.at, messages: [m] })
  }
  return groups
}

const LINK = /https?:\/\/\S+/g

/**
 * A text of ours as it reads in the thread: a long link is not printed raw. The words around it stay and the link itself is left out, because the
 * record button under the message opens the same page (display only: the customer's text is not changed). A reply is shown as it came.
 */
export function wordsOf(message: Pick<ThreadMessage, "direction" | "body">): string {
  if (message.direction === "in") return message.body
  const without = message.body.replace(LINK, "").replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").trim()
  return without || message.body
}

/** Whether the customer has opted out: the newest STOP or START word decides. */
export function optedOut(messages: Pick<ThreadMessage, "keyword">[]): boolean {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const k = messages[i]!.keyword
    if (k) return k === "stop"
  }
  return false
}

/** The same sentence `messages.send` refuses with, shown in place of the box once the customer has opted out. */
export const OPTED_OUT_LINE = "This customer replied STOP, so no texts can go until they reply START."

/** The sender line under one of our texts: "Ryan · 9:30 AM · Delivered", or "Trailhead · 9:30 AM · Not delivered: Filtered by the carrier". */
export function metaOf(message: ThreadMessage): string {
  const base = `${message.sender} · ${timeOf(message.at)}`
  const d = message.delivery
  if (!d) return base
  return `${base} · ${d.reason ? `${d.label}: ${d.reason}` : d.label}`
}

/** The record button under a message about a visit or an invoice; a visit opens its panel, an invoice the job's. */
export const aboutLabel = (about: NonNullable<ThreadMessage["about"]>): string => (about.type === "visit" ? "Open visit" : "Open job")
