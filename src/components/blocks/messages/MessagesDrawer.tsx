"use client"

import { useEffect, useRef } from "react"
import { Ellipsis, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { Message } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { telHref } from "../CustomerCard"
import { SidePanel } from "../SidePanel"
import { ConversationList } from "./ConversationList"
import { ThreadBody, threadActions } from "./ConversationThread"
import { ThreadComposer } from "./ThreadComposer"
import { blockedFor, isUnknown, threadOf, type ConversationViewer, type MessagePerson } from "./conversation-model"

// The office's Messages (Jobber's web app: an icon in the top bar opens a drawer with the conversation list, and a conversation opens in the same drawer). It is the docked side panel of every record, never a page or a modal of
// its own: the list (the phone's own `ConversationList`) and, one step in, the thread (the phone's bubbles and box) with a back arrow to the list, More and Call at the top and the reply box as the drawer's footer. One
// implementation, two containers. Pure props: the caller keeps the messages, the red dots and the drafts, and what opening a customer or a record does.

export interface MessagesDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the conversation open in the drawer (a client id), or null for the list */
  thread: string | null
  onThread: (clientId: string | null) => void
  messages: readonly Message[]
  people: readonly MessagePerson[]
  viewer: ConversationViewer
  unread: ReadonlySet<string>
  drafts: Record<string, string>
  today: string
  onDraft: (clientId: string, value: string) => void
  /** the whole text as it goes out ("Trailhead: ...") */
  onSend: (clientId: string, text: string) => void
  /** the thread was shown: it is read for everyone */
  onRead: (clientId: string) => void
  onMarkUnread: (clientId: string) => void
  onOpenCustomer?: (customerId: string) => void
  canOpenVisit?: (visitId: string) => boolean
  onOpenVisit?: (visitId: string) => void
  onOpenJob?: (jobId: string) => void
  /** a number no customer has: the app's own New customer, the number filled in */
  onNewCustomer?: (phone: string) => void
  /** the box takes the focus (a Send a message button opened this thread) */
  focusComposer?: boolean
}

export function MessagesDrawer({ open, onOpenChange, thread: id, onThread, messages, people, viewer, unread, drafts, today, onDraft, onSend, onRead, onMarkUnread, onOpenCustomer, canOpenVisit, onOpenVisit, onOpenJob, onNewCustomer, focusComposer }: MessagesDrawerProps) {
  const person = id ? people.find((p) => p.clientId === id) : undefined
  const thread = person ? threadOf(messages, person.clientId) : []
  const end = useRef<HTMLDivElement>(null)
  // opening a thread reads it for everyone; it opens at the newest message and a new one brings it back down
  useEffect(() => {
    if (open && person) onRead(person.clientId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, person?.clientId])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open && person) end.current?.scrollIntoView?.({ block: "end" })
  }, [open, person?.clientId, thread.length])
  const known = person ? !isUnknown(person.clientId) : false
  const phone = person?.phone ? formatPhone(person.phone) : ""
  const actions = person ? threadActions({ known, onMarkUnread: () => (onMarkUnread(person.clientId), onThread(null)), onOpenCustomer: onOpenCustomer ? () => (onOpenCustomer(person.customerId), onOpenChange(false)) : undefined }) : []
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={person ? person.name : "Messages"}
      description={person ? [person.street, phone].filter(Boolean).join(" · ") || undefined : undefined}
      back={person ? { label: "Messages", onClick: () => onThread(null) } : undefined}
      pills={
        person && (
            <div className="flex items-center justify-end gap-2">
              {person.phone && (
                <Button asChild variant="outline" size="touch">
                  <a href={telHref(person.phone)} aria-label={`Call ${person.firstName || phone}`}>
                    <Phone className="size-4" aria-hidden />
                    Call
                  </a>
                </Button>
              )}
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" size="touch" aria-label="More">
                    <Ellipsis className="size-4" aria-hidden />
                    More
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {actions.map((a) => (
                    <DropdownMenuItem key={a.label} onSelect={a.onSelect}>
                      {a.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
        )
      }
      footer={
        person && (
          <ThreadComposer
            inline
            first={person.firstName || phone}
            draft={drafts[person.clientId] ?? ""}
            onDraft={(v) => onDraft(person.clientId, v)}
            firstText={thread.length === 0}
            onSend={(t) => onSend(person.clientId, t)}
            blocked={blockedFor(messages, person)}
            replacement={known ? undefined : <Button type="button" variant="outline" size="touch" onClick={() => onNewCustomer?.(person.phone ?? "")}>New customer</Button>}
            autoFocus={focusComposer}
          />
        )
      }
    >
      {person ? (
        <div data-slot="drawer-thread" className="flex flex-col gap-4">
          <ThreadBody thread={thread} today={today} canOpenVisit={canOpenVisit} onOpenVisit={onOpenVisit} onOpenJob={onOpenJob} />
          <div ref={end} aria-hidden />
        </div>
      ) : (
        <ConversationList messages={messages} people={people} viewer={viewer} unread={unread} today={today} bleed={false} onOpen={(c) => onThread(c)} />
      )}
    </SidePanel>
  )
}
