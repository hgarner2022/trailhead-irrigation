// The story of a customer, a job or a visit: its events and its messages in one list, newest first. Pure: nothing is copied
// into `event`, and a message never shows its body here (the Messages block keeps the bodies).
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { deliveryWords } from "@/lib/messaging/delivery"
import { eventWords, type EventForWords } from "./words"

/** An event as the timeline reads it (the fields of `EventOut`). */
export interface TimelineEvent extends EventForWords {
  id: string
  at: string
  whoName?: string | null
}

/** A message as the timeline reads it (the fields of a `message_log` row or `MessageOut`). */
export interface TimelineMessage {
  id: string
  channel: "email" | "sms"
  kind: string
  status: string
  /** Twilio's last delivery report for a text, when one has arrived */
  deliveryStatus?: string | null
  deliveryError?: string | null
  direction?: string
  sentAt?: Date | string | null
  createdAt: Date | string
}

export interface TimelineLine {
  id: string
  /** ISO timestamp */
  at: string
  /** "Ryan", "the customer" or "Trailhead" */
  actor: string
  /** the sentence; a note's is its full text */
  what: string
  kind: "event" | "message"
  /** set on a note: its full text, for the screen to wrap and keep its line breaks */
  note?: string
}

/** What a message is called in "Text sent: day-before reminder". */
export const MESSAGE_KIND_WORDS: Record<string, string> = {
  "purchase-confirmation": "purchase confirmation",
  "date-set": "date set",
  "date-moved": "date moved",
  "day-before": "day-before reminder",
  "date-confirm": "date confirmation",
  receipt: "receipt",
  refund: "refund receipt",
  invoice: "invoice",
  "invoice-reminder": "invoice reminder",
  quote: "quote",
  "quote-reminder": "quote reminder",
  "quote-approved": "quote approved",
  "card-failed": "card didn't go through",
  "card-expiring": "card expiring",
  cancelled: "cancellation",
  "visit-cancelled": "visit canceled",
  "visit-cancelled-by-us": "visit canceled by us",
  renewal: "renewal",
  note: "message from the office",
}

/** The kinds of message a tech never reads in a story: they say what was invoiced or that a card needs attention. */
export const TECH_HIDDEN_MESSAGE_KINDS: ReadonlySet<string> = new Set(["receipt", "refund", "invoice", "invoice-reminder", "quote", "quote-reminder", "quote-approved", "card-failed", "card-expiring"])

const iso = (d: Date | string) => (d instanceof Date ? d.toISOString() : new Date(d).toISOString())

function messageLine(m: TimelineMessage): TimelineLine {
  const kind = MESSAGE_KIND_WORDS[m.kind] ?? m.kind.replace(/-/g, " ")
  const channel = m.channel === "sms" ? "Text" : "Email"
  const inbound = m.direction === "in"
  const verb = inbound ? "received" : m.status === "failed" || m.status === "bounced" ? "not delivered" : m.status === "queued" ? "queued" : m.status === "skipped" ? "not sent" : "sent"
  // A text Twilio accepted reads "sent" until its delivery report arrives, then "delivered", or "not delivered" with the reason.
  const delivery = !inbound && m.channel === "sms" && verb === "sent" ? deliveryWords(m.deliveryStatus, m.deliveryError) : null
  const said = delivery ? delivery.label.toLowerCase() : verb
  return {
    id: m.id,
    at: iso(m.sentAt ?? m.createdAt),
    actor: inbound ? "the customer" : "Trailhead",
    what: `${channel} ${said}: ${kind}${delivery?.reason ? `. ${delivery.reason}.` : ""}`,
    kind: "message",
  }
}

/** A run of photos added (or removed) by one person within this many minutes of each other reads as one line: "Ryan added 2 photos". */
export const PHOTO_RUN_MINUTES = 10

/**
 * Folds each run of `visit.photo_added` (and of `visit.photo_removed`) events about one visit by one person, each within ten minutes of the one
 * before, into its newest event with `detail.count` set. Every other event passes through untouched.
 */
export function foldPhotoRuns<T extends TimelineEvent & { visitId?: string | null }>(events: readonly T[]): T[] {
  const photo = (e: T) => e.kind === "visit.photo_added" || e.kind === "visit.photo_removed"
  const rest = events.filter((e) => !photo(e))
  const ordered = events.filter(photo).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1))
  const runs: T[][] = []
  for (const e of ordered) {
    const run = runs.find((r) => {
      const last = r[r.length - 1]!
      return last.kind === e.kind && last.who === e.who && last.visitId === e.visitId && new Date(e.at).getTime() - new Date(last.at).getTime() <= PHOTO_RUN_MINUTES * 60_000
    })
    if (run) run.push(e)
    else runs.push([e])
  }
  const folded = runs.map((r) => {
    const newest = r[r.length - 1]!
    return r.length === 1 ? newest : { ...newest, detail: { ...newest.detail, count: r.length } }
  })
  return [...rest, ...folded]
}

/** Events and messages as one list of lines, newest first; a tie on the time goes by id, so the order never changes between reads. */
export function timelineOf(events: readonly TimelineEvent[], messages: readonly TimelineMessage[], timing?: SeasonTiming): TimelineLine[] {
  const lines: TimelineLine[] = [
    ...foldPhotoRuns(events as readonly (TimelineEvent & { visitId?: string | null })[]).map((e): TimelineLine => {
      const { actor, what } = eventWords(e, e.whoName, timing)
      return { id: e.id, at: iso(e.at), actor, what, kind: "event", ...(e.kind === "note" ? { note: what } : {}) }
    }),
    ...messages.map(messageLine),
  ]
  return lines.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
}
