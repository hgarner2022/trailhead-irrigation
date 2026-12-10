"use client"

import { createContext, useContext, useMemo, useState, type ReactNode } from "react"
import type { Attention } from "@/lib/admin/types"
import { MessagesDrawer } from "@/components/blocks/messages/MessagesDrawer"
import { replyRows, unreadCount } from "@/components/blocks/messages/conversation-model"
import { useConversations } from "@/components/blocks/messages/use-conversations"
import { ALL_MESSAGES } from "../../field/field-fixture"
import { INITIALLY_READ } from "@/lib/admin/fixtures/world-messages"
import { messagePeople } from "../../field/field-app-lists"
import { rowOf } from "./jobs-data"
import type { ConfirmFacts } from "../confirm-copy"
import type { Route } from "./routes"

// The office walkthrough's Messages, as the deep screens need them (docs/plans/2026-12-04-messages-two-way-research.md): the rows of customers' texts that wait (Home's Needs action reads them, one per red dot) and the way to open
// one conversation in the drawer. The walk keeps the state and provides this; a screen outside the walk gets none.
export interface WalkMessages {
  /** one Home row per conversation that waits for a reply: "Nick Larson texted: Gate will be unlocked." */
  rows: Attention[]
  /** open the drawer on this conversation (a client id) */
  open: (clientId: string) => void
}

const Context = createContext<WalkMessages | null>(null)
export const WalkMessagesProvider = Context.Provider
export const useWalkMessages = () => useContext(Context)

// The host: the conversations' state, the drawer and the numbers the shell and Home read. One hook so the walk's file stays small.

const VIEWER = { role: "admin" as const, me: "me", customerIds: [] as string[] }
/** 11:20 am Mountain on the sample day, in minutes: where a text typed in the drawer is dated. */
const SENT_AT = "2026-11-12T18:27:00Z"

export function useWalkMessagesHost({ go, onNewCustomer }: { go: (route: Route) => void; onNewCustomer: (phone: string) => void }): {
  count: number
  openList: () => void
  value: WalkMessages
  drawer: ReactNode
  redirect: { value: (facts: ConfirmFacts) => void; handles: (facts: ConfirmFacts) => boolean }
} {
  const [people] = useState(messagePeople)
  const convo = useConversations(ALL_MESSAGES, people, INITIALLY_READ)
  const [shown, setShown] = useState<{ open: boolean; thread: string | null; focus: boolean }>({ open: false, thread: null, focus: false })
  const rows = useMemo(() => replyRows(convo.messages, people, VIEWER, convo.unread), [convo.messages, convo.unread, people])
  const open = (clientId: string | null, focus = false) => setShown({ open: true, thread: clientId, focus })
  const jobOf = (visitId: string) => (rowOf(`job-${visitId}`) ? `job-${visitId}` : rowOf(visitId) ? visitId : undefined)
  const drawer = (
    <MessagesDrawer
      open={shown.open}
      onOpenChange={(o) => setShown((s) => ({ ...s, open: o }))}
      thread={shown.thread}
      onThread={(t) => setShown((s) => ({ ...s, thread: t, focus: false }))}
      messages={convo.messages}
      people={people}
      viewer={VIEWER}
      unread={convo.unread}
      drafts={convo.drafts}
      today="2026-11-12"
      onDraft={convo.setDraft}
      onSend={(id, text) => convo.send(id, text, "Ryan", SENT_AT)}
      onRead={convo.read}
      onMarkUnread={convo.markUnread}
      onOpenCustomer={(id) => (setShown((s) => ({ ...s, open: false })), go({ screen: "customer", id }))}
      canOpenVisit={(v) => Boolean(jobOf(v))}
      onOpenVisit={(v) => (setShown((s) => ({ ...s, open: false })), go({ screen: "job", id: jobOf(v)!, visit: v }))}
      onOpenJob={(j) => (setShown((s) => ({ ...s, open: false })), go({ screen: "job", id: j }))}
      onNewCustomer={(phone) => (setShown((s) => ({ ...s, open: false })), onNewCustomer(phone))}
      focusComposer={shown.focus}
    />
  )
  return {
    count: unreadCount(convo.messages, people, VIEWER, convo.unread),
    openList: () => open(null),
    value: { rows, open: (id) => open(id) },
    drawer,
    redirect: { value: (f) => { const p = people.find((x) => x.name === (f.customer ?? "")); if (p) open(p.clientId, true) }, handles: (f) => people.some((x) => x.name === (f.customer ?? "")) },
  }
}
