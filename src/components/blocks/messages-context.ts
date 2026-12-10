"use client"

import { createContext, useContext } from "react"
import type { Outcome } from "@/app/(admin)/admin/_screens/action-types"
import type { ConversationRead, ConversationSummary } from "@/lib/admin/live-conversations"

// What the Messages drawer needs from the app, handed down by the admin shell so the page under it never has to carry it: the five server actions
// (`conversations.list|get|markRead|markUnread` and the free-text send), the number of unread conversations the top bar's badge shows, and whether the
// caller may not mark threads (a tech: they answer a thread, and the API gives them no Mark as unread). Without a provider (a bare screen) there is no drawer.

export interface MessageActions {
  /** `conversations.list`: one row per conversation, newest first, with the count of unread ones before the filters */
  list: (input: { q?: string; unread?: boolean }) => Promise<Outcome<{ rows: ConversationSummary[]; unreadCount: number }>>
  /** `conversations.get`: the texts both ways; it does not mark the thread read */
  get: (id: string) => Promise<Outcome<ConversationRead>>
  /** `conversations.markRead`: read for the whole team, and the Home row clears */
  markRead: (id: string) => Promise<Outcome>
  /** `conversations.markUnread`: the newest reply unread, and the Home row comes back */
  markUnread: (id: string) => Promise<Outcome>
  /** `messages.send` kind note: the free-text send the Send a text dialog makes */
  send: (customerId: string, text: string) => Promise<Outcome>
  /** the number of conversations with an unread reply, for the badge */
  unreadCount: () => Promise<Outcome<number>>
}

export interface MessagesContextValue {
  actions: MessageActions
  unread: number
  setUnread: (next: number | ((now: number) => number)) => void
  /** a tech answers a thread but cannot mark it read or unread */
  readOnly: boolean
}

const MessagesContext = createContext<MessagesContextValue | null>(null)
export const MessagesProvider = MessagesContext.Provider
/** The drawer's actions and unread count; null where the shell gave none (no Messages icon, no drawer). */
export const useMessages = (): MessagesContextValue | null => useContext(MessagesContext)
