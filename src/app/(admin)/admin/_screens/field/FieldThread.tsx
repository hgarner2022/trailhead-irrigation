"use client"

import type { Dispatch, SetStateAction } from "react"
import type { Message } from "@/lib/admin/types"
import { TexterProvider } from "@/components/blocks/company-context"
import { MessageThreadScreen } from "./MessageThreadScreen"
import type { MessagePerson } from "./messages-model"
import type { FieldStop } from "./field-model"
import type { Route } from "../design/walkthrough/routes"

// One customer's conversation inside the app: the screen, the shared red dots (opening a thread reads it for everyone, More marks it unread), the draft kept per customer and what sending adds (a text typed by the person, sent now).
export interface FieldThreadProps {
  person: MessagePerson
  focus?: boolean
  /** the stop the thread was opened from: Back returns to it */
  from?: FieldStop
  messages: Message[]
  setMessages: Dispatch<SetStateAction<Message[]>>
  setUnread: Dispatch<SetStateAction<ReadonlySet<string>>>
  drafts: Record<string, string>
  setDrafts: Dispatch<SetStateAction<Record<string, string>>>
  day: string
  /** minutes since midnight Mountain */
  now: number
  who: string
  find: (id: string) => FieldStop | undefined
  open: (id: string) => void
  go: (r: Route) => void
  onList: () => void
  offline?: { waiting: number }
  /** a number no customer has: open the New customer sheet with the number filled in */
  onNewCustomer?: () => void
}

export function FieldThread({ person, focus, from, messages, setMessages, setUnread, drafts, setDrafts, day, now, who, find, open, go, onList, offline, onNewCustomer }: FieldThreadProps) {
  const id = person.clientId
  return (
    <TexterProvider texter={who}>
    <MessageThreadScreen
      person={person}
      messages={messages}
      today={day}
      onBack={() => (from ? open(from.id) : onList())}
      backLabel={from ? from.street : "Messages"}
      canOpenVisit={(v) => Boolean(find(v))}
      onOpenVisit={open}
      onOpenJob={(j) => go({ screen: "job", id: j })}
      onOpenCustomer={() => go({ screen: "customer", id: person.customerId })}
      draft={drafts[id] ?? ""}
      onDraft={(v) => setDrafts((d) => ({ ...d, [id]: v }))}
      onRead={() => setUnread((u) => (u.has(id) ? new Set([...u].filter((x) => x !== id)) : u))}
      onMarkUnread={() => (setUnread((u) => new Set([...u, id])), onList())}
      onNewCustomer={onNewCustomer}
      focusComposer={focus}
      offline={offline}
      onSend={(text) => (console.info("send message", id), setMessages((all) => [...all, { id: `sent-${all.length + 1}`, clientId: id, channel: "sms", kind: "note", body: text, at: new Date(Date.parse(`${day}T00:00:00Z`) + (now + 420) * 60_000).toISOString(), status: "sent", sentBy: who }]))}
    />
    </TexterProvider>
  )
}
