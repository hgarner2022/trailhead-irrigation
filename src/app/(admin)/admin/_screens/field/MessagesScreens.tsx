"use client"

import { useState, type ReactNode } from "react"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { FieldHeader, FieldLoading, HeaderButton, OfflineBanner } from "@/components/blocks/field"
import { Search, SquarePen, TriangleAlert } from "lucide-react"
import { statusWords } from "@/components/blocks/MessageThread"
import { Notice } from "@/components/blocks/Notice"
import { EmptyState } from "@/components/blocks/EmptyState"
import { Input } from "@/components/ui/input"
import { TIME_ZONE, shortDate } from "@/lib/admin/format"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import type { Message } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { FieldShell } from "./FieldShell"
import { conversationsOf, type Conversation, type MessagePerson } from "./messages-model"
import { timeOf } from "./ThreadBubbles"
import { dayOf } from "@/lib/admin/calendar"
import { cn } from "@/lib/utils"
import type { FieldViewer } from "./field-search"
import { needSections } from "./needs-sections"
import { FieldChips } from "./FieldChips"
import { NeedsCard } from "./FieldAppParts"
import type { Attention } from "@/lib/admin/types"

// Messages, the field app's fourth tab (Hannah, Dec 2 2026; Storybook only, nothing is sent). The list is one row per customer conversation (see MessagesScreen). The thread is the office's `MessageThread` (the app's own
// messages as quiet rows, a text a person wrote as a bubble) and the reply is the office's `MessageDialog`, opened by the ONE pinned button "Send a message": the same opener, count, preview and first-text opt-out line.
// Messages are one-way in the office today, so there is no inbound reply and no unread dot here (flagged in docs/plans/2026-12-01-field-flows.md).

export interface MessagesScreenProps {
  messages: readonly Message[]
  people: readonly MessagePerson[]
  viewer: FieldViewer
  /** the conversations nobody has opened since the customer wrote (the red dots; the app keeps the set, shared by everyone) */
  unread?: ReadonlySet<string>
  onOpen?: (clientId: string) => void
  /** the compose control: find a customer to write to */
  onCompose?: () => void
  /** the sample world's today, ISO */
  today?: string
  title?: string
  loading?: boolean
  failed?: { onRetry?: () => void }
  /** no signal: the list is the phone's copy */
  offline?: { waiting: number }
}

/** One conversation (Jobber's message centre row): the customer's name with the time at the right, the street and number, the newest text's first line, a red dot when the customer wrote last and nobody has opened it, and the office's delivery words when the newest of ours did not arrive. */
function ConversationRow({ c, when, onOpen }: { c: Conversation; when: string; onOpen?: (id: string) => void }) {
  const { person, latest, trouble, unread } = c
  const number = person.phone ? formatPhone(person.phone) : ""
  const place = [person.street, number === person.name ? "" : number].filter(Boolean).join(" · ")
  return (
    <li>
      <button type="button" onClick={() => onOpen?.(person.clientId)} aria-label={`${person.name}${unread ? ", unread" : ""}, ${latest.body}, ${when}`} className="flex min-h-16 w-full cursor-pointer flex-col gap-1 rounded-lg border border-border bg-background p-4 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex items-baseline justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            {unread && <span data-slot="unread-dot" aria-hidden className="size-2.5 shrink-0 rounded-full bg-destructive" />}
            <span className={cn("type-admin-section text-navy [overflow-wrap:anywhere]", unread && "font-semibold")}>{person.name}</span>
          </span>
          <span className="shrink-0 type-admin-meta text-muted-foreground">{when}</span>
        </span>
        {place && <span className="type-admin-meta text-muted-foreground [overflow-wrap:anywhere]">{place}</span>}
        <span className={cn("line-clamp-1 type-admin-body", unread ? "font-medium text-foreground" : "text-muted-foreground")}>{latest.body}</span>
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

// Messages is Jobber's message centre: ONE row per customer conversation, newest first, a red dot on a conversation the customer wrote last that nobody has opened, search under the title (name, street or number) and one chip, Unread.
// The Messages tab's count is the number of red dots this person may see. Needs action is its own screen (below), reached from Home's To do section.
export function MessagesScreen({ messages, people, viewer, unread = new Set(), onOpen, onCompose, today = "2026-11-12", loading, failed, offline, title = "Messages" }: MessagesScreenProps) {
  const [query, setQuery] = useState("")
  const [only, setOnly] = useState("all")
  const all = conversationsOf(messages, people, viewer, query, unread)
  const convs = only === "unread" ? all.filter((c) => c.unread) : all
  const search = "Search by name or street"
  const waiting = conversationsOf(messages, people, viewer, "", unread, true).length
  return (
    <FieldShell banner={offline && <OfflineBanner waiting={offline.waiting} />} header={<FieldHeader title={title} />}>
      {failed ? (
        <AdminErrorState kind="error" onRetry={failed.onRetry} />
      ) : loading ? (
        <FieldLoading />
      ) : (
        <div data-slot="conversations" className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input type="search" aria-label={search} placeholder={search} value={query} onChange={(e) => setQuery(e.target.value)} className="h-12 pl-9" />
            </div>
            {onCompose && <HeaderButton label="Send a message" onClick={onCompose}><SquarePen className="size-5" aria-hidden /></HeaderButton>}
          </div>
          <FieldChips label="Messages" value={only} onChange={setOnly} items={[{ value: "all", label: "All" }, { value: "unread", label: "Unread", count: waiting }]} />
          {convs.length === 0 ? (
            <EmptyState title={query ? "No customers match." : only === "unread" ? "Nothing needs you." : "No messages yet"} size="sm" className="w-full rounded-lg border border-border bg-background" />
          ) : (
            <ul aria-label="Conversations" className="flex flex-col gap-2">
              {convs.map((c) => (
                <ConversationRow key={c.person.clientId} c={c} when={dayOf(c.latest.at, TIME_ZONE) === today ? timeOf(c.latest.at) : shortDate(c.latest.at, TIME_ZONE)} onOpen={onOpen} />
              ))}
            </ul>
          )}
        </div>
      )}
    </FieldShell>
  )
}

export interface NeedsListScreenProps {
  viewer: FieldViewer
  /** the rows waiting on this person, in fixed sections, each with its count (the office's own rows) */
  needRows: Attention[]
  onOpenNeed: (href: string) => void
  /** a row's one button (Mark complete, Retry, Send card link, the Open buttons) */
  onNeedAction?: (row: Attention) => Promise<void>
  /** the section the list opens on (the Home line that was pressed) */
  initialKind?: string
  /** whose row it is (a visit's person), for Ryan's person filter */
  personOf?: (row: Attention) => string | undefined
  onBack: () => void
  loading?: boolean
  failed?: { onRetry?: () => void }
  offline?: { waiting: number }
}

/** The Needs action list (Jobber's To do, opened from a line on Home): the office's own rows in sections, the chosen section first, a chip row to narrow, the row actions as built, "‹ Home" to go back. */
export function NeedsListScreen({ viewer, needRows, onOpenNeed, onNeedAction, initialKind, personOf, onBack, loading, failed, offline }: NeedsListScreenProps) {
  const [kind, setKind] = useState(initialKind ?? "all")
  const [who, setWho] = useState("everyone")
  const byWho = needRows.filter((r) => who === "everyone" || personOf?.(r) === who)
  const allSections = needSections(byWho, viewer.role)
  const sections = allSections.filter((g) => kind === "all" || g.section === kind)
  const counted = allSections.reduce((n, g) => n + g.rows.length, 0)
  const peopleNames = [...new Set(needRows.flatMap((r) => (personOf?.(r) ? [personOf(r)!] : [])))]
  return (
    <FieldShell banner={offline && <OfflineBanner waiting={offline.waiting} />} header={<FieldHeader title="Needs action" back={{ label: "Home", onBack }} />}>
      {failed ? (
        <AdminErrorState kind="error" onRetry={failed.onRetry} />
      ) : loading ? (
        <FieldLoading />
      ) : (
        <>
          {allSections.length > 1 && <FieldChips label="Needs action" value={kind} onChange={setKind} items={[{ value: "all", label: "All", count: counted }, ...allSections.map((g) => ({ value: g.section, label: g.section, count: g.rows.length }))]} />}
          {viewer.role === "admin" && peopleNames.length > 1 && <FieldChips label="Person" value={who} onChange={setWho} items={[{ value: "everyone", label: "Everyone" }, ...peopleNames.map((n) => ({ value: n, label: n }))]} />}
          {sections.map(({ section, rows }) => (
            <section key={section} aria-labelledby={`need-${section}`} data-slot="need-section" className="flex flex-col gap-2">
              <SectionHeading id={`need-${section}`} level={2} size="section">{`${section} (${rows.length})`}</SectionHeading>
              <NeedsCard rows={rows} onOpen={onOpenNeed} onAction={onNeedAction} label={section} readOnly={viewer.role !== "admin"} />
            </section>
          ))}
          {needRows.length === 0 && <Notice tone="neutral">Nothing needs you.</Notice>}
        </>
      )}
    </FieldShell>
  )
}

export { MessageThreadScreen } from "./MessageThreadScreen"
export type { MessageThreadScreenProps } from "./MessageThreadScreen"
