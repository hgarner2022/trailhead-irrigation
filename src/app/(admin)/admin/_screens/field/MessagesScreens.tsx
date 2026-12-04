"use client"

import { useState, type ReactNode } from "react"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { Button } from "@/components/ui/button"
import { FieldHeader, FieldLoading, HeaderButton, OfflineBanner, PinnedBar } from "@/components/blocks/field"
import { telHref } from "@/components/blocks/CustomerCard"
import { ChevronRight, Phone, Search, TriangleAlert } from "lucide-react"
import { MessageThread, statusWords } from "@/components/blocks/MessageThread"
import { Notice } from "@/components/blocks/Notice"
import { EmptyState } from "@/components/blocks/EmptyState"
import { Input } from "@/components/ui/input"
import { TIME_ZONE, shortDate } from "@/lib/admin/format"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TextLink } from "@/components/blocks/TextLink"
import { AdminErrorState } from "@/components/blocks/AdminErrorState"
import type { Message } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { MessageDialog } from "../design/MessageDialog"
import { pausedLine } from "../texts-paused"
import { FieldShell } from "./FieldShell"
import { conversationsOf, threadOf, type MessagePerson } from "./messages-model"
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
  onOpen?: (clientId: string) => void
  title?: string
  loading?: boolean
  failed?: { onRetry?: () => void }
  /** no signal: the list is the phone's copy */
  offline?: { waiting: number }
}

/** One conversation: the customer (for Ryan, with the stop's street), the newest message's first line, when, and a mark when that message was not delivered, in the office's own words (`statusWords`). */
function ConversationRow({ id, title, line, when, trouble, onOpen }: { id: string; title: string; line: string; when: string; trouble?: string; onOpen?: (id: string) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onOpen?.(id)} aria-label={`${title}, ${trouble ?? line}, ${when}`} className="flex min-h-16 w-full cursor-pointer flex-col gap-1 rounded-lg border border-border bg-background p-4 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex items-baseline justify-between gap-3">
          <span className="type-admin-section text-navy [overflow-wrap:anywhere]">{title}</span>
          <span className="shrink-0 type-admin-meta text-muted-foreground">{when}</span>
        </span>
        <span className="line-clamp-1 type-admin-body text-foreground">{line}</span>
        {trouble && (
          <span className="flex items-center gap-1.5 type-admin-meta font-medium text-warning">
            <TriangleAlert className="size-4 shrink-0" aria-hidden />
            {trouble}
          </span>
        )}
      </button>
    </li>
  )
}

// Messages is Jobber's message center: ONE row per customer conversation, newest first, a conversation whose newest message was not delivered pinned first with that message's own delivery words. The search box sits under the title.
// Every row names the person and the stop (the street), for Ryan and for a tech alike. Needs action is its own screen (below), reached from Home's To do section.
export function MessagesScreen({ messages, people, viewer, onOpen, loading, failed, offline, title = "Messages" }: MessagesScreenProps) {
  const [query, setQuery] = useState("")
  const convs = conversationsOf(messages, people, viewer, query)
  const search = "Search by name or street"
  return (
    <FieldShell banner={offline && <OfflineBanner waiting={offline.waiting} />} header={<FieldHeader title={title} />}>
      {failed ? (
        <AdminErrorState kind="error" onRetry={failed.onRetry} />
      ) : loading ? (
        <FieldLoading />
      ) : (
        <div data-slot="conversations" className="flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" aria-label={search} placeholder={search} value={query} onChange={(e) => setQuery(e.target.value)} className="h-12 pl-9" />
          </div>
          {convs.length === 0 ? (
            <EmptyState title={query ? "No customers match." : "No messages yet"} size="sm" className="w-full rounded-lg border border-border bg-background" />
          ) : (
            <ul aria-label="Conversations" className="flex flex-col gap-2">
              {convs.map((c) => (
                <ConversationRow
                  key={c.person.clientId}
                  id={c.person.clientId}
                  title={c.person.street ? `${c.person.name}, ${c.person.street}` : c.person.name}
                  line={c.latest.body}
                  when={shortDate(c.latest.at, TIME_ZONE)}
                  trouble={c.trouble ? statusWords(c.latest) : undefined}
                  onOpen={onOpen}
                />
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

export interface MessageThreadScreenProps {
  person: MessagePerson
  messages: readonly Message[]
  onBack?: () => void
  /** where Back goes, in that screen's name */
  backLabel?: string
  onOpenCustomer?: () => void
  /** the visit the newest message was about, when it is one this person can open */
  onOpenVisit?: () => void
  /** the stop the thread is about in the app's words ("Today, 10 am to 12 pm, 206 Coal Creek Dr"); pressing it opens the stop */
  visitLine?: string
  onSend?: (m: { channel: "text" | "email"; body: string }) => void
  /** texts are paused (`TEXTS_PAUSED`): the office's own line says where the message goes */
  paused?: boolean
  /** no signal: reading is the phone's copy; sending needs signal */
  offline?: { waiting: number }
}

export function MessageThreadScreen({ person, messages, onBack, backLabel = "Messages", onOpenCustomer, onOpenVisit, visitLine, onSend, paused, offline }: MessageThreadScreenProps) {
  const [writing, setWriting] = useState(false)
  const thread = threadOf(messages, person.clientId)
  const phone = person.phone ? formatPhone(person.phone) : ""
  const cannot = paused && !person.email
  return (
    <FieldShell
      banner={offline && <OfflineBanner waiting={offline.waiting} />}
      header={
        <FieldHeader
          title={person.name}
          back={onBack ? { label: backLabel, onBack } : undefined}
          line={onOpenCustomer ? <TextLink touch="inline" underline="hover" weight="medium" onClick={onOpenCustomer} className="-my-3.5 inline-flex min-h-12 items-center">{phone || person.email || "Open customer"}</TextLink> : phone || person.email}
          door={person.phone ? <HeaderButton label={`Call ${person.firstName}`} href={telHref(person.phone)}><Phone className="size-5" aria-hidden /></HeaderButton> : undefined}
        >
          {onOpenVisit && visitLine && (
            <button type="button" onClick={onOpenVisit} data-slot="thread-stop" className="mt-1 flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 text-left type-admin-label text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
              <span className="[overflow-wrap:anywhere]">{visitLine}</span>
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          )}
        </FieldHeader>
      }
      bar={
        <PinnedBar>
          <Button type="button" size="field-primary" className="w-full" disabled={Boolean(offline) || cannot} onClick={() => setWriting(true)}>
            Send a message
          </Button>
        </PinnedBar>
      }
    >
      {paused && <Notice tone="warning">{pausedLine(person)}</Notice>}
      <SectionCard>
        <MessageThread messages={thread} quietAutomatic />
      </SectionCard>
      {writing && (
        <MessageDialog
          facts={{ first: person.firstName, customer: person.name, channel: paused || !phone ? "email" : "text", phone, ...(person.email ? { email: person.email } : {}), firstText: !thread.some((m) => m.channel === "sms"), service: "", amount: "", address: person.street ?? "", dueOn: "" }}
          onClose={() => setWriting(false)}
          onSend={(m) => onSend?.(m)}
        />
      )}
    </FieldShell>
  )
}
