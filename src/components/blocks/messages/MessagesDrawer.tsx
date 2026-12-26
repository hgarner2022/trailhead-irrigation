"use client"

import { useEffect, useRef, useState } from "react"
import { Ellipsis, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { Message } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { telHref } from "../CustomerCard"
import { SidePanel } from "../SidePanel"
import { ConversationList } from "./ConversationList"
import { ReadState, ThreadBody, threadActions, type ReadStatus } from "./ConversationThread"
import { ThreadComposer } from "./ThreadComposer"
import { blockedFor, isUnknown, threadOf, type ConversationViewer, type MessagePerson } from "./conversation-model"

// The office's Messages (Jobber's web app: an icon in the top bar opens a drawer with the conversation list, and a conversation opens in the same drawer). It is the docked side panel of every record, never a page or a modal of
// its own: the list (the phone's own `ConversationList`) and, one step in, the thread (the phone's bubbles and box) with a back arrow to the list, More and Call at the top and the reply box as the drawer's footer. One
// implementation, two containers. Pure props: the caller keeps the messages, the red dots and the drafts, and what opening a customer or a record does. The prototypes hand it sample messages; the live app hands it the same shapes read
// from `conversations.*` (`src/lib/admin/live-conversations.ts`) and, because it waits on a server, the optional states below: reading, a refusal, a thread not read yet.

type Refusal = { ok: false; message: string }
type Answer = void | { ok: true } | Refusal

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
  /** the whole text as it goes out ("Hello from Trailhead Lawn & Irrigation. ...") and the words alone; the live app sends the words and may answer the API's refusal, shown under the box */
  onSend: (clientId: string, text: string, words: string) => Answer | Promise<Answer>
  /** the thread was shown: it is read for everyone */
  onRead: (clientId: string) => void
  /** More's Mark as unread, then back to the list; none for a tech, who has no way to mark a thread. It may answer a refusal, shown under the title. */
  onMarkUnread?: (clientId: string) => Answer | Promise<Answer>
  onOpenCustomer?: (customerId: string) => void
  canOpenVisit?: (visitId: string) => boolean
  onOpenVisit?: (visitId: string) => void
  onOpenJob?: (jobId: string) => void
  onOpenInvoice?: (jobId: string) => void
  /** a number no customer has: the app's own New customer, the number filled in */
  onNewCustomer?: (phone: string) => void
  /** the box takes the focus (a Send a message button opened this thread) */
  focusComposer?: boolean
  /** the live app reads its list: it is being read, or could not be */
  listStatus?: ReadStatus
  /** the open thread is being read, or could not be; until it is, the title says Messages and there is no box */
  threadStatus?: ReadStatus
  /** the thread has been read: only then is it read for everyone (the live app waits for the texts to arrive) */
  threadReady?: boolean
  /** the box's own words when the live rules say more than the prototype's: why nothing can be sent (null: nothing blocks it), what is said over the box, a warning above that, the button's words, and whether there is anywhere to send */
  compose?: { blocked?: string | null; note?: string; notice?: string; sendLabel?: string; canSend?: boolean }
}

export function MessagesDrawer({ open, onOpenChange, thread: id, onThread, messages, people, viewer, unread, drafts, today, onDraft, onSend, onRead, onMarkUnread, onOpenCustomer, canOpenVisit, onOpenVisit, onOpenJob, onOpenInvoice, onNewCustomer, focusComposer, listStatus, threadStatus, threadReady = true, compose }: MessagesDrawerProps) {
  const person = id ? people.find((p) => p.clientId === id) : undefined
  const thread = person ? threadOf(messages, person.clientId) : []
  const end = useRef<HTMLDivElement>(null)
  const [problem, setProblem] = useState<{ id: string; message: string } | undefined>()
  // a thread the address names that is not among the rows yet: the list must not flash while it is read
  const pending = Boolean(id) && !person
  // opening a thread reads it for everyone; it opens at the newest message and a new one brings it back down
  useEffect(() => {
    if (open && person && threadReady) onRead(person.clientId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, person?.clientId, threadReady])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open && person) end.current?.scrollIntoView?.({ block: "end" })
  }, [open, person?.clientId, thread.length])
  const known = person ? !isUnknown(person.clientId) : false
  const phone = person?.phone ? formatPhone(person.phone) : ""
  const markUnread = async (clientId: string) => {
    setProblem(undefined)
    const out = await onMarkUnread?.(clientId)
    if (out && !out.ok) setProblem({ id: clientId, message: out.message })
    else onThread(null)
  }
  const actions = person ? threadActions({ known, onMarkUnread: onMarkUnread ? () => void markUnread(person.clientId) : undefined, onOpenCustomer: onOpenCustomer ? () => onOpenCustomer(person.customerId) : undefined }) : []
  const blocked = person ? (compose?.blocked !== undefined ? (compose.blocked ?? undefined) : blockedFor(messages, person)) : undefined
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={person ? person.name : "Messages"}
      description={person ? [person.street, phone].filter(Boolean).join(" · ") || undefined : undefined}
      back={person || pending ? { label: "Messages", onClick: () => onThread(null) } : undefined}
      pills={
        person && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-end gap-2">
              {person.phone && (
                <Button asChild variant="outline" size="touch">
                  <a href={telHref(person.phone)} aria-label={`Call ${person.firstName || phone}`}>
                    <Phone className="size-4" aria-hidden />
                    Call
                  </a>
                </Button>
              )}
              {actions.length > 0 && (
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
              )}
            </div>
            {problem?.id === person.clientId && (
              <p role="alert" className="type-admin-body text-destructive">
                {problem.message}
              </p>
            )}
          </div>
        )
      }
      footer={
        person &&
        !threadStatus?.error &&
        (known || Boolean(onNewCustomer)) && (
          <ThreadComposer
            inline
            first={person.firstName || phone}
            draft={drafts[person.clientId] ?? ""}
            onDraft={(v) => onDraft(person.clientId, v)}
            firstText={thread.length === 0}
            onSend={(t, words) => onSend(person.clientId, t, words)}
            blocked={blocked}
            note={compose?.note}
            notice={compose?.notice}
            sendLabel={compose?.sendLabel}
            canSend={compose?.canSend}
            email={compose?.sendLabel === "Send email"}
            replacement={known ? undefined : <Button type="button" variant="outline" size="touch" onClick={() => onNewCustomer?.(person.phone ?? "")}>New customer</Button>}
            autoFocus={focusComposer}
          />
        )
      }
    >
      {person ? (
        <div data-slot="drawer-thread" className="flex flex-col gap-4">
          <ThreadBody thread={thread} today={today} canOpenVisit={canOpenVisit} onOpenVisit={onOpenVisit} onOpenJob={onOpenJob} onOpenInvoice={onOpenInvoice} status={threadStatus} />
          <div ref={end} aria-hidden />
        </div>
      ) : pending ? (
        <ReadState status={threadStatus ?? { loading: true }} />
      ) : (
        <ConversationList messages={messages} people={people} viewer={viewer} unread={unread} today={today} bleed={false} onOpen={(c) => onThread(c)} status={listStatus} />
      )}
    </SidePanel>
  )
}
