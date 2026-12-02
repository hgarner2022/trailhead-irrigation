"use client"

import { useState, type ReactNode } from "react"
import { SectionHeading } from "@/components/blocks/SectionHeading"
import { Button } from "@/components/ui/button"
import { FieldHeader, FieldLoading, OfflineBanner, PinnedBar } from "@/components/blocks/field"
import { MessageThread, messageMeta } from "@/components/blocks/MessageThread"
import { Notice } from "@/components/blocks/Notice"
import { PhoneList } from "@/components/blocks/PhoneList"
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

// Messages, the field app's third tab (Hannah, Dec 2 2026; Storybook only, nothing is sent). The list is one row per customer with the last message they were sent and how it went, in the office's own words
// (`messageMeta`: "Reminder · text · Nov 11 · Delivered", "Not delivered: Filtered by the carrier"); a conversation whose last message had trouble comes first. The thread is the office's `MessageThread` (the app's own
// messages as quiet rows, a text a person wrote as a bubble) and the reply is the office's `MessageDialog`, opened by the ONE pinned button "Send a message": the same opener, count, preview and first-text opt-out line.
// Messages are one-way in the office today, so there is no inbound reply and no unread dot here (flagged in docs/plans/2026-12-01-field-flows.md).

export interface MessagesScreenProps {
  messages: readonly Message[]
  people: readonly MessagePerson[]
  viewer: FieldViewer
  onOpen?: (clientId: string) => void
  /** "Inbox" in the app: the same list under what needs an answer */
  title?: string
  /** above the conversations: Needs action (the office's own block) */
  top?: ReactNode
  loading?: boolean
  failed?: { onRetry?: () => void }
  /** no signal: the list is the phone's copy */
  offline?: { waiting: number }
}

export function MessagesScreen({ messages, people, viewer, onOpen, loading, failed, offline, title = "Messages", top }: MessagesScreenProps) {
  const [query, setQuery] = useState("")
  const rows = conversationsOf(messages, people, viewer, query).map((c) => ({ id: c.person.clientId, title: c.person.name, line: c.latest.body, when: messageMeta(c.latest) }))
  return (
    <FieldShell banner={offline && <OfflineBanner waiting={offline.waiting} />} header={<FieldHeader title={title} />}>
      {top}
      {top && <SectionHeading level={2} size="section">Messages</SectionHeading>}
      {failed ? <AdminErrorState kind="error" onRetry={failed.onRetry} /> : loading ? <FieldLoading /> : <PhoneList rows={rows} query={query} onQuery={setQuery} placeholder="Search by name or street" onOpen={onOpen} emptyTitle={query ? "No customers match." : "No messages yet"} />}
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
  onSend?: (m: { channel: "text" | "email"; body: string }) => void
  /** texts are paused (`TEXTS_PAUSED`): the office's own line says where the message goes */
  paused?: boolean
  /** no signal: reading is the phone's copy; sending needs signal */
  offline?: { waiting: number }
}

export function MessageThreadScreen({ person, messages, onBack, backLabel = "Messages", onOpenCustomer, onOpenVisit, onSend, paused, offline }: MessageThreadScreenProps) {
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
          line={
            <span className="flex flex-wrap items-center gap-x-4">
              {phone || person.email}
              {onOpenCustomer && <TextLink touch="inline" underline="hover" weight="medium" onClick={onOpenCustomer} className="-my-3.5 inline-flex min-h-12 items-center">Open customer</TextLink>}
              {onOpenVisit && <TextLink touch="inline" underline="hover" weight="medium" onClick={onOpenVisit} className="-my-3.5 inline-flex min-h-12 items-center">Open visit</TextLink>}
            </span>
          }
        />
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
