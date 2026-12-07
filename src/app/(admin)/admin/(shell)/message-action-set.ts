import "server-only"
import type { MessageActions } from "@/components/blocks/messages-context"
import { getConversation, listConversations, markConversationRead, markConversationUnread, sendConversationText, unreadMessages } from "./messages-actions"

/** The Messages drawer's actions, as one object the admin layout hands the shell. */
export const messageActions: MessageActions = {
  list: listConversations,
  get: getConversation,
  markRead: markConversationRead,
  markUnread: markConversationUnread,
  send: sendConversationText,
  unreadCount: unreadMessages,
}
