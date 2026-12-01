"use client"

import type { MouseEvent, ReactNode } from "react"
import { TextLink } from "@/components/blocks/TextLink"
import { useToast } from "@/components/blocks/Toast"
import { QuotesList } from "../design/quotes/QuotesList"
import { NewQuoteSheet } from "../design/quotes/NewQuoteSheet"
import { QuotePage } from "../design/quotes/QuotePage"
import { ApprovedJobPage } from "../design/quotes/ApprovedJobPage"
import { QUOTES_NOW, VIA_WORDS } from "../design/quotes/quote-model"
import { useQuoteWorld, type QuoteStore } from "../design/quotes/quote-store"
import { WALK_DATA, partyOfChoice } from "../design/walkthrough/walk-new-job"
import { quotesFor, quoteTarget, type QuoteViewer } from "./quote-access"

// Quotes in the field are the office's own (Hannah, Dec 1 2026: one app). The "+" opens the office's New quote sheet; the quote it makes is the office's `QuoteRecord`, in the same store, shown on the office's Quote page with
// its line editor, its Send a quote dialog, the reminder, Revise, Mark approved (the by-hand yes at the door) and Archive. A quote link anywhere in the field opens that page. A person who sees only their own work sees
// the quotes of their own customers and the ones they made (`quote-access.ts`). Nothing here is the field's own wording or state.

/** Catches a click on any of the office pages' quote and quote-job links inside it and asks the app to open that record: the office's pages stay unchanged and their links work in the field's one shell. */
export function QuoteLinks({ onQuote, onJob, onList, children }: { onQuote: (id: string) => void; onJob: (id: string) => void; onList: () => void; children: ReactNode }) {
  const catchLink = (e: MouseEvent<HTMLDivElement>) => {
    const a = (e.target as HTMLElement).closest("a[href]")
    const target = quoteTarget(a?.getAttribute("href"))
    if (!target) return
    e.preventDefault()
    if (target.kind === "list") onList()
    else (target.kind === "quote" ? onQuote : onJob)(target.id)
  }
  return (
    <div data-slot="field-quote-links" onClickCapture={catchLink}>
      {children}
    </div>
  )
}

export interface FieldNewQuoteProps {
  store: QuoteStore
  viewer: QuoteViewer
  open: boolean
  onOpenChange: (open: boolean) => void
  /** a customer's page opens it with the customer chosen */
  customerId?: string
  onCreated: (quoteId: string) => void
}

/** "+" > Send a quote: the office's New quote sheet. It makes a Draft by hand, as the office does, and the quote's page opens with the cursor in the first empty price. */
export function FieldNewQuote({ store, viewer, open, onOpenChange, customerId, onCreated }: FieldNewQuoteProps) {
  return (
    <NewQuoteSheet
      data={WALK_DATA}
      open={open}
      onOpenChange={onOpenChange}
      customerId={customerId}
      onCreate={({ choice, service }) => onCreated(store.createByHand({ ...partyOfChoice(choice), service: service.name, at: QUOTES_NOW, price: service.price, by: viewer.me }))}
    />
  )
}

/** More > Quotes: the office's Quotes list over the quotes this person may see. */
export function FieldQuotesList({ store, viewer, onNewQuote }: { store: QuoteStore; viewer: QuoteViewer; onNewQuote: () => void }) {
  const toast = useToast()
  const { quotes } = useQuoteWorld(store)
  return (
    <QuotesList
      quotes={quotesFor(Object.values(quotes), viewer)}
      now={QUOTES_NOW}
      onNewQuote={onNewQuote}
      onRemind={(q, { via }) => {
        store.remind(q.id, { via, at: QUOTES_NOW })
        toast(`Reminder sent to ${q.first} by ${VIA_WORDS[via]}`)
      }}
    />
  )
}

/** A quote's own page, or a clear way back when this person may not see it. */
export function FieldQuotePage({ store, viewer, id, autoFocusPrice }: { store: QuoteStore; viewer: QuoteViewer; id: string; autoFocusPrice?: boolean }) {
  const { quotes } = useQuoteWorld(store)
  const quote = quotes[id]
  const visible = quote && quotesFor([quote], viewer).length > 0
  return (
    <div data-slot="field-record">
      {visible ? <QuotePage key={id} store={store} quoteId={id} now={QUOTES_NOW} autoFocusPrice={autoFocusPrice} /> : <p className="type-admin-body text-foreground">That quote is not on your list. <TextLink href="/admin/quotes">Quotes</TextLink></p>}
    </div>
  )
}

/** The job an approved quote made, on the office's own page. */
export function FieldQuoteJob({ store, id }: { store: QuoteStore; id: string }) {
  return (
    <div data-slot="field-record">
      <ApprovedJobPage key={id} store={store} jobId={id} now={QUOTES_NOW} />
    </div>
  )
}
