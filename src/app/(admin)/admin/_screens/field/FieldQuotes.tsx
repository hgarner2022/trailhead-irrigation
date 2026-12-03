"use client"

import { NewQuoteSheet } from "../design/quotes/NewQuoteSheet"
import { QUOTES_NOW } from "../design/quotes/quote-model"
import type { QuoteStore } from "../design/quotes/quote-store"
import { WALK_DATA, partyOfChoice } from "../design/walkthrough/walk-new-job"
import type { AdminData } from "@/lib/admin/types"
import type { QuoteViewer } from "./quote-access"

// Quotes in the field are the office's own (Hannah, Dec 1 2026: one app). The "+" opens the office's New quote sheet; the quote it makes is the office's `QuoteRecord`, in the walkthrough's one quote store, shown on the office's
// Quote page (editor, Send a quote dialog, reminder, Revise, Mark approved by hand, Archive) through the same routes as More > Quotes. A person who sees only their own work sees the quotes of their own customers and the ones they made
// (`quote-access.ts`). Nothing here is the field's own wording or state.

export interface FieldNewQuoteProps {
  store: QuoteStore
  viewer: QuoteViewer
  open: boolean
  onOpenChange: (open: boolean) => void
  /** a customer's page opens it with the customer chosen */
  customerId?: string
  data?: AdminData
  onCreated: (quoteId: string) => void
}

/** "+" > Send a quote: the office's New quote sheet. It makes a Draft by hand, as the office does, and the quote's page opens with the cursor in the first empty price. */
export function FieldNewQuote({ store, viewer, open, onOpenChange, customerId, data = WALK_DATA, onCreated }: FieldNewQuoteProps) {
  return (
    <NewQuoteSheet
      data={data}
      open={open}
      onOpenChange={onOpenChange}
      customerId={customerId}
      onCreate={({ choice, service }) => onCreated(store.createByHand({ ...partyOfChoice(choice), service: service.name, at: QUOTES_NOW, price: service.price, by: viewer.me }))}
    />
  )
}
