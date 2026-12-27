"use client"

import { useState } from "react"
import { Search, SquarePen, TriangleAlert } from "lucide-react"
import { Input } from "@/components/ui/input"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE, shortDate } from "@/lib/admin/format"
import { formatPhone } from "@/lib/format/contact"
import type { Message } from "@/lib/admin/types"
import { cn } from "@/lib/utils"
import { EmptyState } from "../EmptyState"
import { FieldChips } from "../FieldChips"
import { HeaderButton } from "../field"
import { statusWords } from "../MessageThread"
import { conversationsOf, readableBody, type Conversation, type ConversationViewer, type MessagePerson } from "./conversation-model"
import { ReadState, type ReadStatus } from "./ConversationThread"
import { timeOf } from "./ThreadBubbles"

// The list of conversations, one implementation for two containers: the phone's Messages tab and the office's Messages drawer (Jobber's message centre). One row per customer, newest first: the name with the time at the right,
// the street and number, the newest text's first line, a red dot where the customer wrote last and nobody has opened it, the office's delivery words when the newest of ours did not arrive. Search under it (name, street or number)
// and one chip, Unread. Pure props: the caller keeps the messages and the shared red dots.

export interface ConversationListProps {
  messages: readonly Message[]
  people: readonly MessagePerson[]
  viewer: ConversationViewer
  /** the conversations nobody has opened since the customer wrote (the red dots) */
  unread?: ReadonlySet<string>
  onOpen?: (clientId: string) => void
  /** the compose control: find a customer to write to (the phone) */
  onCompose?: () => void
  /** the sample world's today, ISO */
  today?: string
  /** the chips bleed to the phone column's edges; in a drawer they stay inside it */
  bleed?: boolean
  /** the list is being read, or could not be (the live app: rows are kept while it is read again) */
  status?: ReadStatus
}

/** One conversation row. */
function ConversationRow({ c, when, onOpen }: { c: Conversation; when: string; onOpen?: (id: string) => void }) {
  const { person, latest, trouble, unread } = c
  const number = person.phone ? formatPhone(person.phone) : ""
  const place = [person.street, number === person.name ? "" : number].filter(Boolean).join(" · ")
  const words = readableBody(latest.body)
  return (
    <li>
      <button type="button" onClick={() => onOpen?.(person.clientId)} aria-label={`${person.name}${unread ? ", unread" : ""}, ${words}, ${when}`} className="flex min-h-16 w-full cursor-pointer flex-col gap-1 rounded-lg border border-border bg-background p-4 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            {unread && <span data-slot="unread-dot" aria-hidden className="size-2.5 shrink-0 rounded-full bg-destructive" />}
            <span className={cn("type-admin-section text-navy [overflow-wrap:anywhere]", unread && "font-semibold")}>{person.name}</span>
          </span>
          <span className="shrink-0 type-admin-meta text-muted-foreground">{when}</span>
        </span>
        {place && <span className="type-admin-meta text-muted-foreground [overflow-wrap:anywhere]">{place}</span>}
        <span className={cn("line-clamp-1 type-admin-body", unread ? "font-medium text-foreground" : "text-muted-foreground")}>{words}</span>
        {trouble && (
          <span className="flex items-center gap-1.5 type-admin-meta font-medium text-warning">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            {statusWords(latest)}
          </span>
        )}
      </button>
    </li>
  )
}

export function ConversationList({ messages, people, viewer, unread = new Set(), onOpen, onCompose, today = "2026-11-12", bleed = true, status }: ConversationListProps) {
  const [query, setQuery] = useState("")
  const [only, setOnly] = useState("all")
  const all = conversationsOf(messages, people, viewer, query, unread)
  const convs = only === "unread" ? all.filter((c) => c.unread) : all
  const search = "Search by name or street"
  const waiting = conversationsOf(messages, people, viewer, "", unread, true).length
  return (
    <div data-slot="conversations" className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" aria-label={search} placeholder={search} value={query} onChange={(e) => setQuery(e.target.value)} className="h-(--control-touch) pl-9 md:h-(--control)" />
        </div>
        {onCompose && <HeaderButton label="Send a message" onClick={onCompose}><SquarePen className="size-5" aria-hidden /></HeaderButton>}
      </div>
      <FieldChips label="Messages" value={only} onChange={setOnly} className={bleed ? undefined : "mx-0 px-0"} items={[{ value: "all", label: "All" }, { value: "unread", label: "Unread", count: waiting }]} />
      {status?.error || (status?.loading && convs.length === 0) ? (
        <ReadState status={status} rows={4} />
      ) : convs.length === 0 ? (
        <EmptyState title={query ? "No customers match." : only === "unread" ? "Nothing needs you." : "No messages yet"} size="sm" className="w-full rounded-lg border border-border bg-background px-4 py-3" />
      ) : (
        <ul aria-label="Conversations" className="flex flex-col gap-2">
          {convs.map((c) => (
            <ConversationRow key={c.person.clientId} c={c} when={dayOf(c.latest.at, TIME_ZONE) === today ? timeOf(c.latest.at) : shortDate(c.latest.at, TIME_ZONE)} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </div>
  )
}
