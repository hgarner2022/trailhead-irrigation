import { Bell, CalendarClock, CircleDollarSign, FileCheck, MessageSquare, Timer, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { FIELD_FOCUS } from "./field-kit"

// The inbox (docs/plans/2026-12-01-field-app-design.md, section 2): the same list the pushes come from. One row per thing that needs a person: a visit assigned or moved, a customer replied, a quote approved, a payment
// received, a visit late. An unread row has a dot and a heavier title; opening it goes to the record. Read rows stay for the day. 72 high, the time at the right in meta.

export type InboxKind = "assigned" | "moved" | "reply" | "quote" | "paid" | "late"

const ICON: Record<InboxKind, LucideIcon> = { assigned: CalendarClock, moved: CalendarClock, reply: MessageSquare, quote: FileCheck, paid: CircleDollarSign, late: Timer }

export interface InboxItem {
  id: string
  kind: InboxKind
  title: string
  line: string
  time: string
  unread?: boolean
}

export function InboxList({ items, onOpen, className }: { items: InboxItem[]; onOpen?: (id: string) => void; className?: string }) {
  return (
    <ul aria-label="Inbox" data-slot="field-inbox" className={cn("flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card", className)}>
      {items.map((i) => {
        const Icon = ICON[i.kind] ?? Bell
        return (
          <li key={i.id}>
            <button type="button" onClick={() => onOpen?.(i.id)} className={cn("min-h-(--control-lg) flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-stone", FIELD_FOCUS, "focus-visible:ring-inset")}>
              <Icon className="size-6 shrink-0 text-navy" aria-hidden />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn("type-admin-label text-navy", !i.unread && "font-normal")}>{i.title}</span>
                <span className="type-admin-meta text-foreground [overflow-wrap:anywhere]">{i.line}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="type-admin-meta">{i.time}</span>
                {i.unread && <span aria-label="Unread" className="size-3 rounded-full bg-primary" />}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
