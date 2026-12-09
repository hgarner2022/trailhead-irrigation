"use client"

import { useMemo } from "react"
import { useToast } from "@/components/blocks/Toast"
import { remindQuote } from "../(shell)/requests-quotes-actions"
import { quoteChannel } from "@/lib/admin/requests-quotes"
import { QuotesList } from "./design/quotes/QuotesList"
import type { QuoteTab } from "./design/quotes/quote-list-model"
import { VIA_WORDS, type QuoteRecord } from "./design/quotes/quote-model"

// The live Quotes list: the reviewed list over the organization's quotes (a tech's: only the ones they made). A number opens the quote's own page; Remind sends the reminder of a quote that is waiting.
export function QuotesScreen({ quotes, ids, now, initialTab }: { quotes: QuoteRecord[]; ids: Record<string, string>; now: string; initialTab?: QuoteTab }) {
  const toast = useToast()
  const hrefOf = useMemo(() => (number: string) => `/admin/quotes/${encodeURIComponent(ids[number] ?? number)}`, [ids])
  return (
    <QuotesList
      quotes={quotes}
      now={now}
      live
      initialTab={initialTab}
      hrefOf={hrefOf}
      onRemind={async (q) => {
        const out = await remindQuote(ids[q.id] ?? q.id)
        if (!out.ok) return { ok: false as const, message: out.message }
        toast(`Reminder sent to ${q.first} by ${VIA_WORDS[quoteChannel(q)]}`)
        return { ok: true as const }
      }}
    />
  )
}
