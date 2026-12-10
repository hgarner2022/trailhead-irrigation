"use client"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "../EmptyState"
import type { Message } from "@/lib/admin/types"
import { Bubbles } from "./ThreadBubbles"

/** What the live app says when a list or a thread cannot be read. */
export const READ_ERROR = "That did not go through. Try again, or call Ryan if it keeps happening."

/** A list or a thread that is being read, or could not be: the live app's own states (the prototypes never wait). */
export interface ReadStatus {
  loading?: boolean
  error?: string
  onRetry?: () => void
}

/** The loading and error states of the list and the thread, drawn once: placeholder rows, or the API's words with Try again. Nothing when there is neither. */
export function ReadState({ status, rows = 3 }: { status?: ReadStatus; rows?: number }) {
  if (status?.error) {
    return (
      <div role="alert" data-slot="read-error" className="flex flex-col items-start gap-2 type-admin-body text-destructive">
        <p>{status.error}</p>
        {status.onRetry && (
          <Button type="button" variant="outline" size="touch" onClick={status.onRetry}>
            Try again
          </Button>
        )}
      </div>
    )
  }
  if (status?.loading) {
    return (
      <div data-slot="read-loading" aria-busy="true" className="flex flex-col gap-3">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className={i % 2 ? "h-10 w-1/2 self-end" : "h-10 w-2/3"} />
        ))}
      </div>
    )
  }
  return null
}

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
  /** the thread is being read, or could not be (the live app) */
  status?: ReadStatus
}

export function ThreadBody({ thread, today, canOpenVisit, onOpenVisit, onOpenJob, onOpenInvoice, status }: ThreadBodyProps) {
  if (status?.error || (status?.loading && thread.length === 0)) return <ReadState status={status} />
  if (thread.length === 0) return <EmptyState title="No messages yet" size="sm" className="w-full rounded-lg border border-border bg-background px-4 py-3" />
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

/** More on a thread: Mark as unread (not for a tech, who has no way to mark a thread), Open customer for a customer (a number no customer has has none). */
export const threadActions = ({ known, onMarkUnread, onOpenCustomer }: { known: boolean; onMarkUnread?: () => void; onOpenCustomer?: () => void }): ThreadAction[] => [
  ...(onMarkUnread ? [{ label: "Mark as unread", onSelect: onMarkUnread }] : []),
  ...(onOpenCustomer && known ? [{ label: "Open customer", onSelect: onOpenCustomer }] : []),
]
