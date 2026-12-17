import type { Message, MessageKind } from "@/lib/admin/types"
import { TIME_ZONE, shortDate } from "@/lib/admin/format"
import { deliveryLine, deliveryWords } from "@/lib/messaging/delivery"
import { cn } from "@/lib/utils"
import { EmptyState } from "./EmptyState"
import { MessageSquare } from "lucide-react"

// What the app has sent one customer, oldest first (newest first in the panels): each message's kind,
// channel, day and how it went (sent, delivered, failed, bounced). One
// message per event, text for timing and email for money (Hannah,
// 2026-11-13); one-way, so there is no reply box; a failed or bounced row
// is what Hannah checks before calling. Pure render, server component.

export interface MessageThreadProps {
  messages: Message[]
  /** the panels read newest first, so the last thing the customer was told is at the top */
  newestFirst?: boolean
  /** the phone's thread: only a message a person wrote (a text from the office, On my way) is a bubble; the app's own (date set, reminder, receipt) are quiet centred rows */
  quietAutomatic?: boolean
  className?: string
}

export const KIND_NAMES: Record<MessageKind, string> = {
  "purchase-confirmation": "Confirmation",
  "booking-confirmation": "Booking confirmation",
  "visit-cancelled": "Visit canceled",
  "visit-cancelled-by-us": "Visit canceled by us",
  "date-set": "Date set",
  "date-moved": "Date moved",
  "day-before": "Reminder",
  "date-confirm": "Two-week confirmation",
  "on-the-way": "On the way",
  receipt: "Receipt",
  refund: "Refund receipt",
  invoice: "Invoice",
  "invoice-reminder": "Invoice reminder",
  quote: "Quote",
  "quote-reminder": "Quote reminder",
  "quote-approved": "Quote approved",
  "card-failed": "Card failed",
  "card-expiring": "Card expiring",
  cancelled: "Canceled",
  renewal: "Renewal",
  note: "Text from the office",
}

const STATUS_WORDS: Record<Message["status"], string> = {
  queued: "Queued",
  sent: "Sent",
  delivered: "Delivered",
  failed: "Failed",
  bounced: "Not delivered",
  // Practice mode, texts paused, no number or no email: the row is kept so the history is honest, and it never left.
  skipped: "Not sent",
}

const TROUBLE: Message["status"][] = ["failed", "bounced"]

/** "Reminder · text · May 2 · Delivered". */
export function messageMeta(message: Message): string {
  return `${KIND_NAMES[message.kind]} · ${message.channel === "sms" ? "text" : "email"} · ${shortDate(message.at, TIME_ZONE)} · ${statusWords(message)}`
}

/** "Sent" until Twilio reports a text, then "Delivered", or "Not delivered: Filtered by the carrier". */
export function statusWords(message: Message): string {
  if (message.delivery) return message.delivery.line
  if (message.channel === "sms" && message.status === "sent") return deliveryLine(message.deliveryStatus, message.deliveryError)
  return STATUS_WORDS[message.status]
}

export const isTrouble = (message: Message): boolean => message.delivery ? message.delivery.trouble : TROUBLE.includes(message.status) || (message.channel === "sms" && message.status === "sent" && deliveryWords(message.deliveryStatus, message.deliveryError).trouble)

const byTime = (a: Message, b: Message) => a.at.localeCompare(b.at)

const WRITTEN: MessageKind[] = ["note", "on-the-way"]

export function MessageThread({ messages, newestFirst = false, quietAutomatic = false, className }: MessageThreadProps) {
  const ordered = [...messages].sort(newestFirst ? (a, b) => byTime(b, a) : byTime)
  if (ordered.length === 0) {
    return <EmptyState className={className} icon={MessageSquare} title="No messages yet" line="Every email and text the app sends this customer shows here." />
  }
  return (
    <ol data-slot="message-thread" className={cn("flex flex-col gap-3", className)}>
      {ordered.map((message) => {
        const trouble = isTrouble(message)
        if (quietAutomatic && !WRITTEN.includes(message.kind))
          return (
            <li key={message.id} data-status={message.status} data-quiet className="flex flex-col items-center gap-1 self-center text-center">
              <p className="rounded-lg bg-stone px-3 py-2 type-admin-meta text-foreground">{message.body}</p>
              <p className={cn("type-admin-dense", trouble ? "font-medium text-warning" : "text-muted-foreground")}>{messageMeta(message)}</p>
            </li>
          )
        return (
          <li key={message.id} data-status={message.status} className="flex max-w-[85%] flex-col items-end gap-1 self-end">
            <p className="rounded-lg bg-navy px-3 py-2 type-admin-body text-white">{message.body}</p>
            <p className={cn("type-admin-dense", trouble ? "font-medium text-warning" : "text-muted-foreground")}>{messageMeta(message)}</p>
          </li>
        )
      })}
    </ol>
  )
}
