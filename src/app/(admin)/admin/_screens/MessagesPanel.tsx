"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { MessagesDrawer } from "@/components/blocks/messages/MessagesDrawer"
import { READ_ERROR } from "@/components/blocks/messages/ConversationThread"
import { optedOut } from "@/components/blocks/messages/conversation-model"
import { useMessages } from "@/components/blocks/messages-context"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { LIVE_VIEWER, drawerMessages, drawerPeople, unreadIds, type ConversationRead, type ConversationSummary } from "@/lib/admin/live-conversations"
import type { AdminData } from "@/lib/admin/types"
import { BLOCKED_LINE, pausedLine, useNumberBlocked, useTextsPaused } from "./texts-paused"
import { textConsentLine } from "./VisitEditText"

// The live Messages (docs/plans/2026-12-04-two-way-texting-backend.md, Jobber's shared inbox): the prototype's `MessagesDrawer` over real conversations, the ONE docked
// side panel every record opens in, named by the address (`?messages=1` is the list, `?conversation=<id>` one thread). This file only reads and writes: the list and the
// thread come through the server actions when the panel opens, again after a send or a mark and every 30 seconds while it is open (no websockets), and
// `src/lib/admin/live-conversations.ts` turns the API's shapes into the ones the drawer draws, so a story of the drawer and this screen are the same components.
// Opening a thread marks it read for the whole team (a manager's); a tech answers a thread of their own customers (the API shows them no others), has no Mark as
// unread and does not mark a thread read by opening it. Client component.

export const POLL_MS = 30_000
/** A text just sent waits in the queue for a moment: the open thread is read again after each of these waits until it no longer says Queued, then the poll has it. */
const QUEUED_MS = [1_000, 2_000, 4_000, 8_000]

export interface MessagesPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the conversation open, or none for the list */
  conversationId?: string
  data: Pick<AdminData, "clients" | "jobs">
  onOpenConversation: (id: string) => void
  /** back to the list */
  onOpenList: () => void
  onOpenRecord: (key: "customer" | "visit" | "job", id: string) => void
  /** whether the list was what this thread was opened from (Back goes there in place) */
  fromList?: boolean
  onBack?: () => void
  /** a number no customer has: the drawer's "New customer" opens the app's New job with the number filled in (the prototype's way); a manager's only */
  onNewCustomer?: (phone: string) => void
  /** milliseconds between refreshes while open; 0 turns the poll off (tests) */
  pollMs?: number
}

const nowIso = () => new Date().toISOString()

/** The job whose open invoice this is: the drawer carries only open invoices, so a paid one has no button. */
const jobOfInvoice = (data: Pick<AdminData, "jobs">, invoiceId: string): string | undefined => data.jobs?.find((j) => j.invoice?.id === invoiceId)?.id

export function MessagesPanel({ open, onOpenChange, conversationId, data, onOpenConversation, onOpenList, onOpenRecord, fromList, onBack, onNewCustomer, pollMs = POLL_MS }: MessagesPanelProps) {
  const messages = useMessages()
  const paused = useTextsPaused()
  const blocked = useNumberBlocked() && !paused
  const [now, setNow] = useState(nowIso)
  const [rows, setRows] = useState<ConversationSummary[]>([])
  const [listState, setListState] = useState<"loading" | "ok" | "error">("loading")
  const [listError, setListError] = useState("")
  // what was read is kept with the conversation it belongs to, so opening another one shows its loading state without any reset
  const [loaded, setLoaded] = useState<{ id: string; read?: ConversationRead; error?: string } | undefined>()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const shown = useRef<string | undefined>(undefined)
  const actions = messages?.actions
  const setUnread = messages?.setUnread
  const readOnly = messages?.readOnly ?? true

  const loadList = useCallback(async () => {
    if (!actions) return
    const out = await actions.list({})
    setNow(nowIso())
    if (out.ok) {
      setRows(out.data.rows)
      setUnread?.(out.data.unreadCount)
      setListState("ok")
      setListError("")
    } else {
      setListState("error")
      setListError(out.message || READ_ERROR)
    }
  }, [actions, setUnread])

  const setRowUnread = useCallback((id: string, unread: boolean) => setRows((all) => all.map((r) => (r.id === id ? { ...r, unread, unreadCount: unread ? Math.max(1, r.unreadCount) : 0 } : r))), [])

  const loadThread = useCallback(
    async (id: string) => {
      if (!actions) return
      const out = await actions.get(id)
      setNow(nowIso())
      if (shown.current !== id) return
      if (!out.ok) {
        setLoaded({ id, error: out.message || READ_ERROR })
        return
      }
      setLoaded({ id, read: out.data })
      // Opening a thread reads it for the whole team (a manager's); a tech's read leaves it as it is.
      if (!readOnly && out.data.conversation.unread) {
        const read = await actions.markRead(id)
        if (read.ok && shown.current === id) {
          setUnread?.((n) => Math.max(0, n - 1))
          setRowUnread(id, false)
          setLoaded((l) => (l?.read && l.id === id ? { ...l, read: { ...l.read, conversation: { ...l.read.conversation, unread: false, unreadCount: 0 } } } : l))
        }
      }
    },
    [actions, readOnly, setUnread, setRowUnread],
  )

  // The list: read when the panel opens on it and on the poll.
  useEffect(() => {
    if (!open || conversationId || !actions) return
    const first = setTimeout(() => void loadList(), 0)
    const poll = pollMs > 0 ? setInterval(() => void loadList(), pollMs) : undefined
    return () => {
      clearTimeout(first)
      if (poll) clearInterval(poll)
    }
  }, [open, conversationId, actions, loadList, pollMs])

  // One thread: read when it opens and on the poll. The list is read too, so Back finds it as it is.
  useEffect(() => {
    shown.current = open ? conversationId : undefined
    if (!open || !conversationId || !actions) return
    const first = setTimeout(() => void loadThread(conversationId), 0)
    const poll = pollMs > 0 ? setInterval(() => void loadThread(conversationId), pollMs) : undefined
    return () => {
      clearTimeout(first)
      if (poll) clearInterval(poll)
    }
  }, [open, conversationId, actions, loadThread, pollMs])

  const here = conversationId && loaded?.id === conversationId ? loaded : undefined
  const thread = here?.read
  const queued = Boolean(thread?.messages.some((m) => m.delivery?.label === "Queued"))
  useEffect(() => {
    if (!open || !conversationId || !queued) return
    let stopped = false
    let wait: ReturnType<typeof setTimeout>
    const again = (n: number) => {
      if (!stopped && n < QUEUED_MS.length) wait = setTimeout(() => void loadThread(conversationId).then(() => again(n + 1)), QUEUED_MS[n])
    }
    again(0)
    return () => {
      stopped = true
      clearTimeout(wait)
    }
  }, [open, conversationId, queued, loadThread])
  const summary = thread?.conversation
  const emailOf = useCallback((customerId: string) => data.clients.find((c) => c.id === customerId)?.email, [data.clients])
  const people = useMemo(() => drawerPeople(rows, thread, emailOf), [rows, thread, emailOf])
  const all = useMemo(() => drawerMessages(rows, thread, (id) => jobOfInvoice(data, id), conversationId), [rows, thread, data, conversationId])
  const unread = useMemo(() => {
    const ids = unreadIds(rows)
    if (summary) (summary.unread ? ids.add(summary.id) : ids.delete(summary.id))
    return ids
  }, [rows, summary])

  if (!messages || !actions) return null

  const person = people.find((p) => p.clientId === conversationId)
  const stopped = conversationId ? optedOut(all, conversationId) : false
  // The box says what the Send a text dialog says: where it goes, texts paused (it goes by email), or the number is not registered.
  const asClient = { phone: person?.phone, email: person?.email }
  const compose = conversationId
    ? paused
      ? stopped
        ? undefined
        : { blocked: person?.email ? null : pausedLine(undefined), note: person?.email ? pausedLine(asClient) : undefined, sendLabel: "Send email", canSend: Boolean(person?.email) }
      : { note: blocked ? `${BLOCKED_LINE} ${textConsentLine(asClient)}` : textConsentLine(asClient) }
    : undefined

  const send = async (id: string, _whole: string, words: string) => {
    const who = people.find((p) => p.clientId === id)
    if (!who?.customerId) return { ok: false as const, message: "This customer has no mobile number, so a text cannot go." }
    const res = await actions.send(who.customerId, words)
    if (res.ok) {
      // answering is reading: the thread is read for everyone, and the new text is in it on the next read
      if (unread.has(id)) setUnread?.((n) => Math.max(0, n - 1))
      setRowUnread(id, false)
      await loadThread(id)
    }
    return res.ok ? { ok: true as const } : res
  }
  const markUnread = async (id: string) => {
    const res = await actions.markUnread(id)
    if (!res.ok) return { ok: false as const, message: res.message }
    setUnread?.((n) => n + 1)
    setRowUnread(id, true)
    return { ok: true as const }
  }

  return (
    <MessagesDrawer
      open={open}
      onOpenChange={onOpenChange}
      thread={conversationId ?? null}
      onThread={(id) => (id ? onOpenConversation(id) : fromList && onBack ? onBack() : onOpenList())}
      messages={all}
      people={people}
      viewer={LIVE_VIEWER}
      unread={unread}
      drafts={drafts}
      today={dayOf(now, TIME_ZONE)}
      onDraft={(id, v) => setDrafts((d) => ({ ...d, [id]: v }))}
      onSend={send}
      // the thread is read for the team when its texts arrive (`loadThread`), not when its title is shown
      onRead={() => undefined}
      onMarkUnread={readOnly ? undefined : markUnread}
      onOpenCustomer={(id) => onOpenRecord("customer", id)}
      canOpenVisit={() => true}
      onOpenVisit={(id) => onOpenRecord("visit", id)}
      onOpenInvoice={(id) => onOpenRecord("job", id)}
      onNewCustomer={readOnly ? undefined : onNewCustomer}
      listStatus={{ loading: listState === "loading", error: listState === "error" ? listError : undefined, onRetry: () => void loadList() }}
      threadStatus={conversationId ? { loading: !here?.read && !here?.error, error: here?.error, onRetry: () => void loadThread(conversationId) } : undefined}
      threadReady={Boolean(thread)}
      compose={compose}
    />
  )
}
