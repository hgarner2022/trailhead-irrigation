"use client"

import { useState, type Dispatch, type SetStateAction } from "react"
import type { Message } from "@/lib/admin/types"
import { initialUnread, type MessagePerson } from "./conversation-model"

// The conversations' state, one implementation for the phone app and the office prototype: the messages, the red dots (shared by everyone, so a thread opened by one person is read for all) and a draft kept per customer while the app is open.
// Nothing is sent: a text typed here is added to the thread as sent now.

export interface Conversations {
  messages: Message[]
  setMessages: Dispatch<SetStateAction<Message[]>>
  unread: ReadonlySet<string>
  setUnread: Dispatch<SetStateAction<ReadonlySet<string>>>
  drafts: Record<string, string>
  setDrafts: Dispatch<SetStateAction<Record<string, string>>>
  setDraft: (clientId: string, value: string) => void
  /** the thread was opened: its red dot goes for everyone */
  read: (clientId: string) => void
  markUnread: (clientId: string) => void
  /** a text typed by a person, sent at `at` */
  send: (clientId: string, text: string, who: string, at: string) => void
}

export function useConversations(initial: readonly Message[], people: readonly MessagePerson[], read: readonly string[]): Conversations {
  const [messages, setMessages] = useState<Message[]>([...initial])
  const [unread, setUnread] = useState<ReadonlySet<string>>(() => initialUnread(initial, people, read))
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  return {
    messages,
    setMessages,
    unread,
    setUnread,
    drafts,
    setDrafts,
    setDraft: (id, v) => setDrafts((d) => ({ ...d, [id]: v })),
    read: (id) => setUnread((u) => (u.has(id) ? new Set([...u].filter((x) => x !== id)) : u)),
    markUnread: (id) => setUnread((u) => new Set([...u, id])),
    send: (id, text, who, at) => (console.info("send message", id), setMessages((all) => [...all, { id: `sent-${all.length + 1}`, clientId: id, channel: "sms", kind: "note", body: text, at, status: "sent", sentBy: who }])),
  }
}
