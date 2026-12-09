"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/blocks/Toast"
import type { QuotePageData } from "@/lib/admin/requests-quotes-data"
import { linesForApi, reasonKey, quoteChannel, type ArchiveReasonKey } from "@/lib/admin/requests-quotes"
import { archiveQuote, changeQuoteService, markQuoteApproved, remindQuote, reviseQuote, saveQuoteLines, sendQuote } from "../(shell)/requests-quotes-actions"
import { QuotePageView, type QuoteActions } from "./design/quotes/QuotePage"
import { VIA_WORDS, type QuoteLine } from "./design/quotes/quote-model"

// The live Quote page: the reviewed page over one quote, its buttons wired to the API. While the quote is a Draft its lines are held here as they are typed and saved a moment after the last keystroke
// (a price is typed, not submitted); Send saves what is waiting first. A canceled line is struck through until the page is left and is not saved. Every result is a toast, and the page changes state.

const SAVE_AFTER_MS = 600

export function QuoteScreen({ data, now, justMade }: { data: QuotePageData; now: string; justMade?: boolean }) {
  const router = useRouter()
  const toast = useToast()
  const { id, quote: q } = data
  // the lines being edited belong to this quote in this state: once it is sent (or another quote opens) they are read from the server again
  const key = `${id}:${q.state}`
  const [local, setLocal] = useState<{ key: string; lines: QuoteLine[] } | null>(null)
  const lines = q.state === "draft" && local?.key === key ? local.lines : q.lines
  const meta = data.meta
  // the lines as they stand, for a save that fires a moment after the keystroke that made them
  const latest = useRef(lines)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  const added = useRef(0)

  // a quote that is no longer a Draft (or another quote) is read from the server again
  useEffect(() => {
    latest.current = lines
  }, [lines])
  useEffect(() => () => clearTimeout(timer.current), [])

  /** Saves the lines as they are now, after any save already on its way; answers the API's words when it refuses. */
  const save = useCallback(async () => {
    clearTimeout(timer.current)
    const next = linesForApi(latest.current, meta)
    if (next.length === 0) return undefined
    const run = chain.current.then(() => saveQuoteLines(id, next))
    chain.current = run.catch(() => undefined)
    const out = await run
    if (!out.ok) toast(out.message)
    return out.ok ? undefined : { ok: false as const, message: out.message }
  }, [id, meta, toast])
  const soon = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS)
  }, [save])
  const edit = (change: (l: QuoteLine[]) => QuoteLine[]) => {
    const next = change(latest.current)
    latest.current = next
    setLocal({ key, lines: next })
    soon()
  }
  const fail = (out: { ok: false; message: string }) => ({ ok: false as const, message: out.message })

  const actions: QuoteActions = {
    price: (lid, amount) => edit((l) => l.map((x) => (x.id === lid ? { ...x, amount } : x))),
    setLineCanceled: (lid, canceled) => edit((l) => l.map((x) => (x.id === lid ? { ...x, canceled } : x))),
    saveLine: (lid, line) => {
      if (lid) edit((l) => l.map((x) => (x.id === lid ? { ...x, ...line, description: line.description } : x)))
      else edit((l) => [...l, { id: `n${++added.current}`, ...line }])
      toast(lid ? "Line saved" : "Line added")
    },
    removeLine: (lid) => {
      edit((l) => l.filter((x) => x.id !== lid))
      toast("Line removed")
    },
    setDeposit: () => undefined,
    send: async ({ via }) => {
      const saved = await save()
      if (saved) return saved
      const out = await sendQuote(id, via !== "none")
      if (!out.ok) return fail(out)
      toast(via === "none" ? `Quote ${q.id} sent without notifying ${q.first}` : `Quote ${q.id} sent to ${q.first} by ${VIA_WORDS[via]}`)
    },
    changeService: async ({ name, price }) => {
      const at = Math.max(0, latest.current.findIndex((l) => l.name === q.service))
      const next = latest.current.length ? latest.current.map((l, i) => (i === at ? { ...l, name, amount: price ?? 0 } : l)) : [{ id: "n0", name, amount: price ?? 0 }]
      const out = await changeQuoteService(id, name, linesForApi(next, meta), at)
      if (!out.ok) return fail(out)
      setLocal(null)
      toast(`Service changed from ${q.service} to ${name}`)
    },
    remind: async () => {
      const out = await remindQuote(id)
      if (!out.ok) return fail(out)
      toast(`Reminder sent to ${q.first} by ${VIA_WORDS[quoteChannel(q)]}`)
    },
    revise: async () => {
      const out = await reviseQuote(id)
      if (!out.ok) return fail(out)
      toast(`Quote ${q.id} is Replaced. ${out.data.number} is a new Draft.`)
      router.push(`/admin/quotes/${encodeURIComponent(out.data.id)}`)
    },
    approve: async ({ tell }) => {
      const out = await markQuoteApproved(id, tell)
      if (!out.ok) return fail(out)
      toast(tell ? `Quote ${q.id} approved. Job created. ${q.first} was told.` : `Quote ${q.id} approved. Job created. ${q.first} was not told.`)
    },
    archive: async (reason) => {
      const out = await archiveQuote(id, reasonKey(reason) as ArchiveReasonKey)
      if (!out.ok) return fail(out)
      toast(`Archived as ${reason}`)
    },
  }
  const shown = useMemo(() => ({ ...q, lines }), [q, lines])
  return <QuotePageView quote={shown} job={data.job} others={data.others} timeline={data.timeline} actions={actions} now={now} live autoFocusPrice={justMade} />
}
