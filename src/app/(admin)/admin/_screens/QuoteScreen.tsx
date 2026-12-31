"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/blocks/Toast"
import type { QuotePageData } from "@/lib/admin/requests-quotes-data"
import { depositForApi, linesForApi, reasonKey, quoteChannel, type ArchiveReasonKey } from "@/lib/admin/requests-quotes"
import { addRecordNote, archiveQuote, changeQuoteService, markQuoteApproved, remindQuote, reviseQuote, saveQuoteDeposit, saveQuoteLines, sendQuote } from "../(shell)/requests-quotes-actions"
import { addressEditOf, type AddressActions } from "./address-edit"
import { QuotePageView, type QuoteActions } from "./design/quotes/QuotePage"
import { changesService, depositOf, linesTotal, VIA_WORDS, type DepositInput, type QuoteLine } from "./design/quotes/quote-model"

// The live Quote page: the reviewed page over one quote, its buttons wired to the API. While the quote is a Draft its lines are held here as they are typed and saved a moment after the last keystroke
// (a price is typed, not submitted); Send saves what is waiting first. The deposit is held and saved the same way, with the lines, and only while the editor accepts it (a deposit above the total is
// never sent to the API: the editor says what is wrong and Send waits). A canceled line is struck through until the page is left and is not saved. Every result is a toast, and the page changes state.

const SAVE_AFTER_MS = 600

export function QuoteScreen({ data, now, justMade, addressActions }: { data: QuotePageData & { /** a tech reads this page */ tech?: boolean }; now: string; justMade?: boolean; /** adds the property's address while there is none; a technician's page hands none in */ addressActions?: AddressActions }) {
  const router = useRouter()
  const toast = useToast()
  const { id, quote: q } = data
  // the lines being edited belong to this quote in this state: once it is sent (or another quote opens) they are read from the server again
  const key = `${id}:${q.state}`
  const [local, setLocal] = useState<{ key: string; lines: QuoteLine[] } | null>(null)
  const lines = q.state === "draft" && local?.key === key ? local.lines : q.lines
  // the deposit as it is typed, for this quote in this state; `undefined` is "none"
  const [typed, setTyped] = useState<{ key: string; deposit: DepositInput | undefined } | null>(null)
  const depositDraft = q.state === "draft" && typed?.key === key ? typed.deposit : q.depositDraft
  // the lines as they stand, for a save that fires a moment after the keystroke that made them
  const latest = useRef(lines)
  // the deposit a save should write, and whether one is waiting
  const latestDeposit = useRef(depositDraft)
  const depositWaiting = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  const added = useRef(0)

  // a quote that is no longer a Draft (or another quote) is read from the server again
  useEffect(() => {
    latest.current = lines
  }, [lines])
  useEffect(() => {
    latestDeposit.current = depositDraft
  }, [depositDraft])
  useEffect(() => () => clearTimeout(timer.current), [])

  /** Saves the lines as they are now, after any save already on its way; answers the API's words when it refuses. */
  const save = useCallback(async () => {
    clearTimeout(timer.current)
    const next = linesForApi(latest.current)
    if (next.length === 0) return undefined
    // the deposit goes with the lines (after them: it is checked against what they come to), and only one the editor accepts
    const deposit = latestDeposit.current
    const withDeposit = depositWaiting.current && depositOf(linesTotal(latest.current), deposit ?? { mode: "none", value: "" }).problem === ""
    if (withDeposit) depositWaiting.current = false
    const run = chain.current.then(async () => {
      const saved = await saveQuoteLines(id, next)
      return saved.ok && withDeposit ? saveQuoteDeposit(id, depositForApi(deposit)) : saved
    })
    chain.current = run.catch(() => undefined)
    const out = await run
    if (!out.ok) toast(out.message)
    return out.ok ? undefined : { ok: false as const, message: out.message }
  }, [id, toast])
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
    saveLine: async (lid, { item, ...line }) => {
      // a picked item brings its catalogue service and tax flag, one typed by hand has neither, and an edited line that kept its item keeps both
      const source = item === undefined ? {} : { serviceKey: item?.key, taxable: item?.taxable ?? false }
      const was = lid ? latest.current.find((x) => x.id === lid) : undefined
      const newId = lid ? "" : `n${++added.current}`
      const change = (l: QuoteLine[]) => (lid ? l.map((x) => (x.id === lid ? { ...x, ...line, description: line.description, ...source } : x)) : [...l, { id: newId, ...line, ...source }])
      // the quote's own service line became something else: the quote is for that now, saved at once so a refusal is said in the dialog
      if (was && changesService(q, was, line.name)) {
        const run = chain.current.then(() => changeQuoteService(id, line.name, linesForApi(change(latest.current))))
        chain.current = run.catch(() => undefined)
        const out = await run
        if (!out.ok) return fail(out)
      }
      edit(change)
      toast(lid ? "Line saved" : "Line added")
    },
    removeLine: (lid) => {
      edit((l) => l.filter((x) => x.id !== lid))
      toast("Line removed")
    },
    setDeposit: (input) => {
      const next = input.mode === "none" ? undefined : input
      latestDeposit.current = next
      depositWaiting.current = true
      setTyped({ key, deposit: next })
      soon()
    },
    send: async ({ via }) => {
      const saved = await save()
      if (saved) return saved
      const out = await sendQuote(id, via !== "none")
      if (!out.ok) return fail(out)
      toast(via === "none" ? `Quote ${q.id} sent without notifying ${q.first}` : `Quote ${q.id} sent to ${q.first} by ${VIA_WORDS[via]}`)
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
    approve: async ({ deposit, tell }) => {
      // the card is never recorded by hand: a deposit handed over is a check, cash or Venmo
      const handed = deposit && deposit.how !== "card" ? { how: deposit.how, ...(deposit.reference ? { reference: deposit.reference } : {}) } : undefined
      const out = handed ? await markQuoteApproved(id, tell, handed) : await markQuoteApproved(id, tell)
      if (!out.ok) return fail(out)
      toast(tell ? `Quote ${q.id} approved. Job created. ${q.first} was told.` : `Quote ${q.id} approved. Job created. ${q.first} was not told.`)
    },
    archive: async (reason) => {
      const out = await archiveQuote(id, reasonKey(reason) as ArchiveReasonKey)
      if (!out.ok) return fail(out)
      toast(`Archived as ${reason}`)
    },
  }
  const shown = useMemo(() => ({ ...q, lines, depositDraft }), [q, lines, depositDraft])
  const address = addressEditOf({ propertyId: data.propertyId, street: q.street, town: q.town }, addressActions)
  return <QuotePageView quote={shown} address={address} job={data.job} others={data.others} timeline={data.timeline} savedItems={data.savedItems} tech={data.tech} actions={actions} now={now} live onAddNote={async (text) => { const out = await addRecordNote("quote", data.id, text); return out.ok ? { ok: true as const, line: out.data } : out }} autoFocusPrice={justMade} />
}
