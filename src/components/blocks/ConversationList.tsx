"use client"

import { Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { formatPhone } from "@/lib/format/contact"
import { rowTime, type ConversationSummary } from "./conversation-model"

// The Messages drawer's list (docs/plans/2026-12-04-two-way-texting-backend.md, Jobber's shared inbox): a search, an Unread filter and one row per
// conversation, newest first: the customer's name (Unknown for a number no customer has), the street and phone, the newest text's first line,
// its time (the time today, the short date after) and a red dot while the customer wrote last and nobody has opened it. A row is one button that opens the
// thread. Nothing is shown for an empty inbox beyond the search. Presentational: the panel owns the fetching. Client component.

export const LIST_ERROR = "That did not go through. Try again, or call Ryan if it keeps happening."

export interface ConversationListProps {
  rows: ConversationSummary[]
  /** ISO instant the times are measured from, so the server and the client read the same words */
  now: string
  q: string
  onQ: (q: string) => void
  unreadOnly: boolean
  onUnreadOnly: (on: boolean) => void
  onOpen: (id: string) => void
  loading?: boolean
  /** the API's own words when the list could not be read */
  error?: string
  onRetry?: () => void
  className?: string
}

function Row({ row, now, onOpen }: { row: ConversationSummary; now: string; onOpen: (id: string) => void }) {
  const detail = [row.street, row.phone ? formatPhone(row.phone) : null].filter(Boolean).join(" · ")
  return (
    <li>
      <button
        type="button"
        data-slot="conversation-row"
        data-unread={row.unread || undefined}
        onClick={() => onOpen(row.id)}
        className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-3 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <span aria-hidden className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", row.unread ? "bg-destructive" : "bg-transparent")} />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex items-baseline justify-between gap-3">
            <span className={cn("truncate type-admin-body text-foreground", row.unread ? "font-semibold" : "font-medium")}>
              {row.unread && <span className="sr-only">Unread: </span>}
              {row.name}
            </span>
            <time dateTime={row.last.at} className="shrink-0 type-admin-caption text-muted-foreground">
              {rowTime(row.last.at, now)}
            </time>
          </span>
          {detail && <span className="truncate type-admin-caption text-muted-foreground">{detail}</span>}
          <span className={cn("line-clamp-1 break-words type-admin-body", row.unread ? "text-foreground" : "text-muted-foreground")}>{row.last.preview}</span>
        </span>
      </button>
    </li>
  )
}

export function ConversationList({ rows, now, q, onQ, unreadOnly, onUnreadOnly, onOpen, loading, error, onRetry, className }: ConversationListProps) {
  return (
    <div data-slot="conversation-list" className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder="Search by name or street" aria-label="Search by name or street" className="min-h-11 pl-9" />
        </div>
        <Button type="button" variant={unreadOnly ? "default" : "outline"} aria-pressed={unreadOnly} onClick={() => onUnreadOnly(!unreadOnly)} className="min-h-11 shrink-0">
          Unread
        </Button>
      </div>
      {error ? (
        <div role="alert" className="flex flex-col items-start gap-2 type-admin-body text-destructive">
          <p>{error}</p>
          {onRetry && (
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      ) : loading && rows.length === 0 ? (
        <div data-slot="conversation-list-loading" aria-busy="true" className="flex flex-col gap-4 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <Row key={row.id} row={row} now={now} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </div>
  )
}
