"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { ConversationList, LIST_ERROR } from "@/components/blocks/ConversationList"
import { ConversationThread } from "@/components/blocks/ConversationThread"
import type { ConversationRead, ConversationSummary, ThreadMessage } from "@/components/blocks/conversation-model"
import { OPTED_OUT_LINE, optedOut } from "@/components/blocks/conversation-model"
import { useMessages } from "@/components/blocks/messages-context"
import { SidePanel } from "@/components/blocks/SidePanel"
import { ThreadComposer } from "@/components/blocks/ThreadComposer"
import type { AdminData } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { BLOCKED_LINE, pausedLine, useNumberBlocked, useTextsPaused } from "./texts-paused"
import { textConsentLine } from "./VisitEditText"

// The Messages drawer (docs/plans/2026-12-04-two-way-texting-backend.md, Jobber's shared inbox): the ONE docked side panel every record opens in, named by
// the address (`?messages=1` is the list, `?conversation=<id>` one thread). The list is `ConversationList`; a thread is `ConversationThread` with the
// composer pinned in the panel's footer, the way the Send a text dialog sends. Opening a thread marks it read for the whole team (a manager's), More has
// Mark as unread and Open customer. Nothing is loaded with the page: the list and the thread are read through the server actions when the panel opens, again
// after a send or a mark, and every 30 seconds while it is open (no websockets). A tech answers a thread of their own customers (the API shows them no others) and has no Mark as unread and does not mark it read by opening it. Client component.

export const POLL_MS = 30_000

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
  /** milliseconds between refreshes while open; 0 turns the poll off (tests) */
  pollMs?: number
}

const nowIso = () => new Date().toISOString()

export function MessagesPanel({ open, onOpenChange, conversationId, data, onOpenConversation, onOpenList, onOpenRecord, fromList, onBack, pollMs = POLL_MS }: MessagesPanelProps) {
  const messages = useMessages()
  const paused = useTextsPaused()
  const blocked = useNumberBlocked() && !paused
  const [now, setNow] = useState(nowIso)
  // the list
  const [q, setQ] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [rows, setRows] = useState<ConversationSummary[]>([])
  const [listState, setListState] = useState<"loading" | "ok" | "error">("loading")
  const [listError, setListError] = useState("")
  // one thread
  // what was read is kept with the conversation it belongs to, so opening another one shows its loading state without any reset
  const [loaded, setLoaded] = useState<{ id: string; read?: ConversationRead; error?: string } | undefined>()
  const [mark, setMark] = useState<{ id: string; message: string } | undefined>()
  const shown = useRef<string | undefined>(undefined)
  const actions = messages?.actions
  const setUnread = messages?.setUnread
  const readOnly = messages?.readOnly ?? true

  const loadList = useCallback(async () => {
    if (!actions) return
    const out = await actions.list({ q, unread: unreadOnly })
    setNow(nowIso())
    if (out.ok) {
      setRows(out.data.rows)
      setUnread?.(out.data.unreadCount)
      setListState("ok")
      setListError("")
    } else {
      setListState("error")
      setListError(out.message || LIST_ERROR)
    }
  }, [actions, q, unreadOnly, setUnread])

  const loadThread = useCallback(
    async (id: string) => {
      if (!actions) return
      const out = await actions.get(id)
      setNow(nowIso())
      if (shown.current !== id) return
      if (!out.ok) {
        setLoaded({ id, error: out.message || LIST_ERROR })
        return
      }
      setLoaded({ id, read: out.data })
      // Opening a thread reads it for the whole team (a manager's); a tech's read leaves it as it is.
      if (!readOnly && out.data.conversation.unread) {
        const read = await actions.markRead(id)
        if (read.ok && shown.current === id) {
          setUnread?.((n) => Math.max(0, n - 1))
          setLoaded((l) => (l?.read && l.id === id ? { ...l, read: { ...l.read, conversation: { ...l.read.conversation, unread: false, unreadCount: 0 } } } : l))
        }
      }
    },
    [actions, readOnly, setUnread],
  )

  // The list: read when the panel opens on it, when the search or the filter changes (the search waits a moment for the typing) and on the poll.
  useEffect(() => {
    if (!open || conversationId || !actions) return
    const id = setTimeout(() => void loadList(), q ? 250 : 0)
    const poll = pollMs > 0 ? setInterval(() => void loadList(), pollMs) : undefined
    return () => {
      clearTimeout(id)
      if (poll) clearInterval(poll)
    }
  }, [open, conversationId, actions, q, unreadOnly, loadList, pollMs])

  // One thread: read when it opens and on the poll.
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

  if (!messages) return null

  if (!conversationId) {
    return (
      <SidePanel open={open} onOpenChange={onOpenChange} title="Messages">
        <ConversationList rows={rows} now={now} q={q} onQ={setQ} unreadOnly={unreadOnly} onUnreadOnly={setUnreadOnly} onOpen={onOpenConversation} loading={listState === "loading"} error={listState === "error" ? listError : undefined} onRetry={() => void loadList()} />
      </SidePanel>
    )
  }

  const here = loaded?.id === conversationId ? loaded : undefined
  const thread = here?.read
  const threadState: "loading" | "ok" | "error" = here?.error ? "error" : thread ? "ok" : "loading"
  const markError = mark?.id === conversationId ? mark.message : ""
  const summary = thread?.conversation
  const client = summary?.customerId ? data.clients.find((c) => c.id === summary.customerId) : undefined
  const asClient = { id: summary?.customerId ?? "", phone: summary?.phone ?? client?.phone, email: client?.email }
  const bubbles: ThreadMessage[] = (thread?.messages ?? []).map((m) => (m.about?.type === "invoice" && !jobOfInvoice(data, m.about.id) ? { ...m, about: null } : m))
  const out = optedOut(bubbles)
  const consent = textConsentLine(asClient)
  const note = paused ? pausedLine(asClient) : blocked ? `${BLOCKED_LINE} ${consent}` : consent
  const canCompose = Boolean(summary?.customerId) && threadState === "ok"
  const markUnread = async () => {
    if (!summary) return
    setMark(undefined)
    const res = await messages.actions.markUnread(summary.id)
    if (!res.ok) return setMark({ id: summary.id, message: res.message })
    setUnread?.((n) => n + 1)
    setLoaded((l) => (l?.read && l.id === summary.id ? { ...l, read: { ...l.read, conversation: { ...l.read.conversation, unread: true, unreadCount: 1 } } } : l))
  }
  const send = async (text: string) => {
    if (!summary?.customerId) return { ok: false as const, message: "This customer has no mobile number, so a text cannot go." }
    const res = await messages.actions.send(summary.customerId, text)
    if (res.ok) {
      // answering is reading: the thread is read for everyone, and the new text is in it on the next read
      if (summary.unread) setUnread?.((n) => Math.max(0, n - 1))
      await loadThread(summary.id)
    }
    return res.ok ? { ok: true as const } : res
  }
  const back = { label: "Messages", onClick: fromList && onBack ? onBack : onOpenList }
  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={summary?.name ?? "Messages"}
      description={summary ? [summary.street, summary.phone ? formatPhone(summary.phone) : null].filter(Boolean).join(" · ") || undefined : undefined}
      back={back}
      pills={
        summary ? (
          <>
            {!readOnly && summary.customerId && (
              <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={summary.unread} onClick={() => void markUnread()}>
                Mark as unread
              </Button>
            )}
            {summary.customerId && (
              <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => onOpenRecord("customer", summary.customerId!)}>
                Open customer
              </Button>
            )}
            {markError && <span role="alert" className="type-admin-body text-destructive">{markError}</span>}
          </>
        ) : undefined
      }
      footer={canCompose ? <ThreadComposer note={note} notice={undefined} replacedBy={out ? OPTED_OUT_LINE : undefined} sendLabel={paused ? "Send email" : "Send text"} canSend={paused ? Boolean(asClient.email) : Boolean(asClient.phone)} onSend={send} /> : undefined}
    >
      <ConversationThread
        messages={bubbles}
        now={now}
        loading={threadState === "loading"}
        error={here?.error}
        onRetry={() => void loadThread(conversationId)}
        onOpenAbout={(about) => {
          if (about.type === "visit") onOpenRecord("visit", about.id)
          else {
            const job = jobOfInvoice(data, about.id)
            if (job) onOpenRecord("job", job)
          }
        }}
      />
    </SidePanel>
  )
}

/** The job whose open invoice this is: the drawer carries only open invoices, so a paid one has no button. */
function jobOfInvoice(data: Pick<AdminData, "jobs">, invoiceId: string): string | undefined {
  return data.jobs?.find((j) => j.invoice?.id === invoiceId)?.id
}
