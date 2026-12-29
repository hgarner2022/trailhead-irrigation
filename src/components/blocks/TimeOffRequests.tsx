"use client"

import { Button } from "@/components/ui/button"
import { StatusPill, type PillStatus } from "./StatusPill"
import { STATE_WORDS, requestWords, sortRequests, type RequestState, type TimeOffRequest } from "./time-off-requests"

// The ONE list of time off requests: a person's own on Profile ("mine": Withdraw while it waits, Remove once approved, the admin's line when declined)
// and the ones waiting on an admin in Settings, People ("approver": Review opens the request with Approve and Decline). One line a request: the days,
// the note under them, the state as a pill, one action at the right. Pure props: the screen says what each button does.

export interface TimeOffRequestsProps {
  list: readonly TimeOffRequest[]
  audience: "mine" | "approver"
  /** mine: takes back a pending request, or gives back approved time off */
  onRemove?: (request: TimeOffRequest) => void | Promise<void>
  /** approver: opens the request to answer it */
  onReview?: (request: TimeOffRequest) => void
  /** approver: the list is under the person's own name already (their row in Settings, People), so a line does not say it again */
  unnamed?: boolean
  /** the line for none; left out, nothing is drawn for none */
  none?: string
}

const PILL: Record<RequestState, PillStatus> = { pending: "pending", approved: "quote-approved", declined: "quote-declined" }

export function TimeOffRequests({ list, audience, onRemove, onReview, unnamed, none }: TimeOffRequestsProps) {
  if (list.length === 0) return none ? <p className="py-2 type-admin-body text-muted-foreground">{none}</p> : null
  return (
    <ul data-slot="time-off-requests" className="w-full divide-y divide-border">
      {sortRequests(list).map((r) => {
        const words = requestWords(r)
        const quiet = r.state === "declined" && r.declineNote ? r.declineNote : r.note
        return (
          <li key={r.id} data-state={r.state} className="flex min-h-(--control-touch) flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 type-admin-body">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-foreground">{audience === "approver" && !unnamed ? `${r.personName}, ${words}` : words}</span>
                <StatusPill status={PILL[r.state]} label={STATE_WORDS[r.state]} />
              </span>
              {quiet && <span className="type-admin-meta text-muted-foreground [overflow-wrap:anywhere]">{quiet}</span>}
            </span>
            {audience === "approver" && r.state === "pending" && onReview && (
              <Button type="button" variant="outline" size="sm" aria-label={`Review time off request, ${r.personName}, ${words}`} onClick={() => onReview(r)}>
                Review
              </Button>
            )}
            {audience === "mine" && r.state !== "declined" && onRemove && (
              <Button type="button" variant="ghost" size="sm" aria-label={`${r.state === "pending" ? "Withdraw" : "Remove"} time off ${words}`} onClick={() => onRemove(r)}>
                {r.state === "pending" ? "Withdraw" : "Remove"}
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
