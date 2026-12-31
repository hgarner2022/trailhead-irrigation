"use client"

import { useMemo, useRef, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useToast } from "@/components/blocks/Toast"
import { archiveQuotes, deleteQuotes } from "../(shell)/bulk-actions"
import { createQuote, remindQuote } from "../(shell)/requests-quotes-actions"
import { quoteChannel, reasonKey, type ArchiveReasonKey } from "@/lib/admin/requests-quotes"
import type { AdminData } from "@/lib/admin/types"
import { quoteFor, quoteInputOf } from "./NewJobQuote"
import { NewQuoteSheet } from "./design/quotes/NewQuoteSheet"
import { QuotesList } from "./design/quotes/QuotesList"
import type { QuoteTab } from "./design/quotes/quote-list-model"
import { VIA_WORDS, type QuoteRecord } from "./design/quotes/quote-model"

// The live Quotes list: the reviewed list over the organization's quotes (a tech's: only the ones they made). A number opens the quote's own page; Remind sends the reminder of a quote that is waiting.
// New quote, the page's one filled button, is the address `?new=1` (a customer's page leads here too, with `&customer=<id>`): the page then hands the reviewed New quote sheet the customers to search
// (`newQuote`), the sheet makes one Draft quote (`quotes.create`, after `customers.create` for a customer typed in) and Ryan lands on the quote's page. Nothing is sent.
export interface QuotesScreenProps {
  quotes: QuoteRecord[]
  ids: Record<string, string>
  now: string
  initialTab?: QuoteTab
  /** the New quote sheet is open: the customers it searches and, from a customer's page, the customer it is for */
  newQuote?: { data: AdminData; customerId?: string }
  /** bulk archive and delete are the office's: a tech has no checkboxes */
  office?: boolean
}

export function QuotesScreen({ quotes, ids, now, initialTab, newQuote, office = false }: QuotesScreenProps) {
  const toast = useToast()
  const router = useRouter()
  const [, start] = useTransition()
  // once the quote is made Ryan is on his way to its page: the sheet closing must not take him back to the list
  const made = useRef(false)
  const hrefOf = useMemo(() => (number: string) => `/admin/quotes/${encodeURIComponent(ids[number] ?? number)}`, [ids])
  return (
    <>
      <QuotesList
        quotes={quotes}
        now={now}
        live
        initialTab={initialTab}
        hrefOf={hrefOf}
        onNewQuote={() => start(() => router.push("/admin/quotes?new=1"))}
        {...(office
          ? {
              onArchive: async (picked: { id: string }[], reason: string) => {
                const out = await archiveQuotes(picked.map((q) => ids[q.id] ?? q.id), reasonKey(reason) as ArchiveReasonKey)
                return out.ok ? { ok: true as const } : { ok: false as const, message: out.message }
              },
              onDelete: async (picked: { id: string }[]) => {
                const out = await deleteQuotes(picked.map((q) => ids[q.id] ?? q.id))
                return out.ok ? { ok: true as const } : { ok: false as const, message: out.message }
              },
            }
          : {})}
        onRemind={async (q) => {
          const out = await remindQuote(ids[q.id] ?? q.id)
          if (!out.ok) return { ok: false as const, message: out.message }
          toast(`Reminder sent to ${q.first} by ${VIA_WORDS[quoteChannel(q)]}`)
          return { ok: true as const }
        }}
      />
      {newQuote && (
        <NewQuoteSheet
          key={newQuote.customerId ?? "new"}
          data={newQuote.data}
          open
          customerId={newQuote.customerId}
          onOpenChange={(open) => !open && !made.current && router.replace("/admin/quotes")}
          onCreate={async ({ choice, service, pick }) => {
            const out = await createQuote(quoteInputOf(choice, service, pick, newQuote.data.clients))
            if (!out.ok) return { ok: false as const, message: out.message }
            const who = quoteFor(choice, newQuote.data)
            made.current = true
            // replaced, not added: Back from the new quote goes where Ryan came from, never to a fresh New quote sheet
            router.replace(`/admin/quotes/${encodeURIComponent(out.data.id)}?new=1`)
            toast(`Quote created for ${who}`)
            return { ok: true as const }
          }}
        />
      )}
    </>
  )
}
