"use client"

import { useEffect, useState } from "react"
import { Ellipsis, Phone } from "lucide-react"
import { FieldHeader, FieldSheet, HeaderButton, OfflineBanner, useFieldColumn } from "@/components/blocks/field"
import { cn } from "@/lib/utils"
import { telHref } from "@/components/blocks/CustomerCard"
import { EmptyState } from "@/components/blocks/EmptyState"
import type { Message } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { pausedLine } from "../texts-paused"
import { FieldShell } from "./FieldShell"
import { threadOf, type MessagePerson } from "./messages-model"
import { Bubbles } from "./ThreadBubbles"
import { ThreadComposer } from "./ThreadComposer"

// One customer's conversation (Jobber's two-way thread, Dec 4 2026; docs/plans/2026-12-04-messages-two-way-research.md): texts both ways as bubbles, who sent each of ours, the time and how it went, a button under a message about a
// visit or a job that opens it, the reply box pinned at the bottom, and More with "Mark as unread" and "Open customer". It opens at the newest message. The replies are sample data until two-way texting is built.

export interface MessageThreadScreenProps {
  person: MessagePerson
  messages: readonly Message[]
  /** the sample world's today, ISO */
  today?: string
  onBack?: () => void
  /** where Back goes, in that screen's name */
  backLabel?: string
  onOpenCustomer?: () => void
  /** a message's visit, when it is one this person can open */
  canOpenVisit?: (visitId: string) => boolean
  onOpenVisit?: (visitId: string) => void
  onOpenJob?: (jobId: string) => void
  /** the text as it goes out ("Trailhead: ...") */
  onSend?: (text: string) => void
  /** the draft of this thread, kept by the app while someone leaves and comes back */
  draft?: string
  onDraft?: (v: string) => void
  /** More: Mark as unread */
  onMarkUnread?: () => void
  /** the thread was shown: it is read now */
  onRead?: () => void
  /** texts are paused (`TEXTS_PAUSED`): the office's own line says where the message goes */
  paused?: boolean
  /** no signal: reading is the phone's copy; sending needs signal */
  offline?: { waiting: number }
  /** the composer takes the focus (the Text button of a stop, a customer, a job) */
  focusComposer?: boolean
}

export function MessageThreadScreen({ person, messages, today = "2026-11-12", onBack, backLabel = "Messages", onOpenCustomer, canOpenVisit, onOpenVisit, onOpenJob, onSend, draft: given, onDraft, onMarkUnread, onRead, paused, offline, focusComposer }: MessageThreadScreenProps) {
  const { inShell } = useFieldColumn()
  const [more, setMore] = useState(false)
  const [own, setOwn] = useState("")
  const draft = given ?? own
  const setDraft = (v: string) => (onDraft ? onDraft(v) : setOwn(v))
  const thread = threadOf(messages, person.clientId)
  const phone = person.phone ? formatPhone(person.phone) : ""
  const known = !person.clientId.startsWith("unknown")
  useEffect(() => onRead?.(), [onRead])
  // it opens at the newest message, and a new one brings the page back down
  useEffect(() => {
    const down = () => window.scrollTo?.({ top: document.documentElement.scrollHeight })
    down()
    // the pinned box is measured after the first paint and pads the page then: go down again
    const later = window.setTimeout(down, 200)
    return () => window.clearTimeout(later)
  }, [thread.length, person.clientId])
  const blocked = !person.phone ? "No mobile number on file" : paused && !person.email ? pausedLine(person) : undefined
  return (
    <FieldShell
      banner={offline && <OfflineBanner waiting={offline.waiting} />}
      header={
        <div data-slot="thread-head" className={cn("sticky z-20 border-b border-border bg-cream pb-2", inShell ? "top-[4.75rem]" : "top-0")}>
        <FieldHeader
          title={person.name}
          back={onBack ? { label: backLabel, onBack } : undefined}
          line={phone ? <a href={telHref(person.phone!)} className="-my-3.5 inline-flex min-h-12 items-center text-navy underline-offset-2 hover:underline">{phone}</a> : person.email}
          door={
            <div className="flex gap-2">
              {person.phone && <HeaderButton label={`Call ${person.firstName || phone}`} href={telHref(person.phone)}><Phone className="size-5" aria-hidden /></HeaderButton>}
              <HeaderButton label="More" onClick={() => setMore(true)}><Ellipsis className="size-5" aria-hidden /></HeaderButton>
            </div>
          }
        />
        </div>
      }
      bar={<ThreadComposer first={person.firstName || phone} draft={draft} onDraft={setDraft} firstText={thread.length === 0} onSend={(t) => onSend?.(t)} blocked={blocked} note={paused && person.email ? pausedLine(person) : undefined} offline={Boolean(offline)} autoFocus={focusComposer} />}
    >
      {thread.length === 0 ? (
        <EmptyState title="No messages yet" size="sm" className="w-full rounded-lg border border-border bg-background" />
      ) : (
        <Bubbles
          messages={thread}
          today={today}
          recordFor={(m) => (m.visitId && canOpenVisit?.(m.visitId) && onOpenVisit ? { label: "Open visit", onOpen: () => onOpenVisit(m.visitId!) } : m.jobId && onOpenJob && !m.visitId ? { label: "Open job", onOpen: () => onOpenJob(m.jobId!) } : undefined)}
        />
      )}
      <FieldSheet open={more} onOpenChange={setMore} title="More" cancel="Close">
        <div className="flex flex-col pb-2">
          <button type="button" onClick={() => (setMore(false), onMarkUnread?.())} className="flex min-h-12 w-full cursor-pointer items-center rounded-lg px-3 text-left type-admin-body text-foreground outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
            Mark as unread
          </button>
          {onOpenCustomer && known && (
            <button type="button" onClick={() => (setMore(false), onOpenCustomer())} className="flex min-h-12 w-full cursor-pointer items-center rounded-lg px-3 text-left type-admin-body text-foreground outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
              Open customer
            </button>
          )}
        </div>
      </FieldSheet>
    </FieldShell>
  )
}
