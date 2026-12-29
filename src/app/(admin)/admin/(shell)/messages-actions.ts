"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { conversationsGet, conversationsList, conversationsMarkRead, conversationsMarkUnread } from "@/api/v1/conversations/handlers"
import { countUnreadConversations } from "@/api/v1/conversations/unread"
import { messagesSend } from "@/api/v1/messages/handlers"
import { loadVisibleScope } from "@/api/v1/visible"
import type { ConversationRead, ConversationSummary } from "@/lib/admin/live-conversations"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { act, failure, nothing, type ActionOutcome } from "./act"

// The Messages drawer's server actions (docs/plans/2026-12-04-two-way-texting-backend.md). The reads are for every signed-in admin, a tech too (the API
// shows a tech only the conversations of customers they have had, with their phone and street) and do not refresh the page, so the drawer can poll them;
// marking read or unread is a manager's; sending is a tech's too (the API holds a tech to the customers on their own visits), run through `act` like every write, which refreshes Home so its row clears or returns.

/** A read: the guard, the signed-in person's context, the handler call. No page refresh, so a poll costs the page nothing. */
async function read<T>(run: (ctx: Awaited<ReturnType<typeof ctxFromSession>>) => Promise<T>): Promise<ActionOutcome<T>> {
  await requireAdmin("tech")
  try {
    return { ok: true, data: await run(await ctxFromSession()) }
  } catch (error) {
    return failure(error)
  }
}

/** `conversations.list`: the inbox, newest first, filtered by name, street or phone and by Unread; the count of unread ones is before the filters. */
export const listConversations = async (input: { q?: string; unread?: boolean }): Promise<ActionOutcome<{ rows: ConversationSummary[]; unreadCount: number }>> =>
  read(async (ctx) => {
    const out = await callApi(ctx, conversationsList, { limit: 100, ...(input.q?.trim() ? { q: input.q.trim() } : {}), ...(input.unread ? { unread: true } : {}) })
    return { rows: out.data, unreadCount: out.unreadCount }
  })

/** `conversations.get`: one conversation's texts. It does not mark it read. */
export const getConversation = async (id: string): Promise<ActionOutcome<ConversationRead>> => read((ctx) => callApi(ctx, conversationsGet, { id }))

/** The number of conversations with an unread reply: the top bar's badge, read by the layout and by the drawer's poll. */
export const unreadMessages = async (): Promise<ActionOutcome<number>> =>
  read(async (ctx) => {
    // a count, not the inbox read for one number (`countUnreadConversations` is held equal to `conversations.list`'s `unreadCount`); a tech's scope first, as `callApi` does
    await loadVisibleScope(ctx)
    return countUnreadConversations(ctx)
  })

/** `conversations.markRead`: read for the whole team; Home's row for it clears. */
export const markConversationRead = async (id: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, conversationsMarkRead, { id })))

/** `conversations.markUnread`: the newest reply unread; Home's row comes back. */
export const markConversationUnread = async (id: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, conversationsMarkUnread, { id })))

/** The composer's send: the same `messages.send` kind note the Send a text dialog makes, so the count rule, the opt-out line, the STOP refusal and the paused switch are the same. Answering reads the thread. A tech may send; the API refuses a customer who is not theirs. */
export const sendConversationText = async (customerId: string, text: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, messagesSend, { customerId, kind: "note", text })), "tech")
