"use client"

import { useRef, useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import type { QuoteViewOutType } from "@/api/v1/quotes/schemas"
import { QuoteScreen } from "./QuoteScreen"
import { quoteViewFromApi, statusFromApi } from "./quote-from-api"
import { money, quoteOf } from "./quote-view"

// The live quote page: the prototype's `QuoteScreen` over the API's view. Approve is one tap and the server decides once (a double tap answers the same approved quote); Decline asks first, as the
// prototype's does, and tells Ryan. A quote with a deposit shows its line and "Approve and pay $300": that press is `pay`, which sends the customer to Stripe's card page (the action redirects
// and never answers) and the quote is approved only when the payment went through; it answers the quote as it stands when the deposit was already paid. The actions come bound to this one quote
// and its link by the page (`.bind`), and answer the quote as it stands, so a quote decided or changed a moment ago shows what is true. The saved-card page is not built: no "Add your card".

export type QuoteAction = () => Promise<{ ok: true; view: QuoteViewOutType } | { ok: false; message: string }>

export function QuoteLive({ view: first, approve, decline, pay }: { view: QuoteViewOutType; approve: QuoteAction; decline: QuoteAction; /** "Approve and pay": Stripe's card page for the deposit */ pay?: QuoteAction }) {
  const [view, setView] = useState(first)
  const [asking, setAsking] = useState(false)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState("")
  const busy = useRef(false)
  const quote = quoteViewFromApi(view)

  const run = async (action: QuoteAction) => {
    if (busy.current) return { ok: true as const }
    busy.current = true
    setPending(true)
    try {
      const out = await action()
      if (out.ok) {
        setView(out.view)
        setProblem("")
        return { ok: true as const }
      }
      setProblem(out.message)
      return out
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return (
    <>
      <QuoteScreen quote={quote} status={statusFromApi(view.status)} depositPaid={view.depositPaid} addCard={false} pending={pending} problem={problem} onApprove={() => void run(quote.deposit && pay ? pay : approve)} onDecline={() => setAsking(true)} />
      {asking && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setAsking(false)}
          title="Decline this quote?"
          message={`You are declining the quote for ${quoteOf(quote)}, ${money(quote.total)}. Ryan is told.`}
          confirmLabel="Decline the quote"
          destructive
          slot="decline-quote-dialog"
          onConfirm={() => run(decline)}
        />
      )}
    </>
  )
}
