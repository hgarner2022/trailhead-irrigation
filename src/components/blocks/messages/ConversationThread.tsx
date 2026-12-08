"use client"

import { EmptyState } from "../EmptyState"
import type { Message } from "@/lib/admin/types"
import { Bubbles } from "./ThreadBubbles"

// The conversation's two shared pieces, drawn the same in the phone's Messages thread and the office's Messages drawer: the bubbles (or "No messages yet") with the record button under our newest message about a visit, job or
// invoice, and the actions of More ("Mark as unread", "Open customer"). The containers add their own head and box (the phone's pinned bar, the drawer's footer).

export interface ThreadBodyProps {
  /** the thread, oldest first */
  thread: readonly Message[]
  /** the sample world's today, ISO */
  today: string
  /** a message's visit, when it is one this person can open */
  canOpenVisit?: (visitId: string) => boolean
  onOpenVisit?: (visitId: string) => void
  onOpenJob?: (jobId: string) => void
  onOpenInvoice?: (jobId: string) => void
}

export function ThreadBody({ thread, today, canOpenVisit, onOpenVisit, onOpenJob, onOpenInvoice }: ThreadBodyProps) {
  if (thread.length === 0) return <EmptyState title="No messages yet" size="sm" className="w-full rounded-lg border border-border bg-background" />
  return (
    <Bubbles
      messages={thread}
      today={today}
      recordFor={(m) => {
        if (m.kind === "invoice" || m.kind === "invoice-reminder") return m.jobId && onOpenInvoice ? { label: "Open invoice", onOpen: () => onOpenInvoice(m.jobId!) } : undefined
        if (m.visitId && canOpenVisit?.(m.visitId) && onOpenVisit) return { label: "Open visit", onOpen: () => onOpenVisit(m.visitId!) }
        // a visit this person cannot open still has its job
        return m.jobId && onOpenJob ? { label: "Open job", onOpen: () => onOpenJob(m.jobId!) } : undefined
      }}
    />
  )
}

export interface ThreadAction {
  label: string
  onSelect: () => void
}

/** More on a thread: Mark as unread always, Open customer for a customer (a number no customer has has none). */
export const threadActions = ({ known, onMarkUnread, onOpenCustomer }: { known: boolean; onMarkUnread?: () => void; onOpenCustomer?: () => void }): ThreadAction[] => [
  { label: "Mark as unread", onSelect: () => onMarkUnread?.() },
  ...(onOpenCustomer && known ? [{ label: "Open customer", onSelect: onOpenCustomer }] : []),
]
