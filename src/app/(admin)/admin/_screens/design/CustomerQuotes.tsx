import { RecordList, RecordRowEnd, RECORD_ROW } from "@/components/blocks/RecordPanel"
import { SectionCard } from "@/components/blocks/SectionCard"
import { StatusPill } from "@/components/blocks/StatusPill"
import { TextLink } from "@/components/blocks/TextLink"
import { cn } from "@/lib/utils"
import { recordHref } from "@/components/blocks/record-preview-model"
import type { CustomerQuoteRow } from "./customer-types"

// The customer's quotes on their page (Hannah, Nov 22 2026: a quote is its own record, and "New quote" is on a customer's page and in More). Each row is the quote's number (the row's one link), what it is for, its
// amount and its status; the card's action makes a new one for this customer. A customer with no quote has no Quotes card at all (Hannah, Nov 25 2026: an empty card sat second on every
// customer page, above the Season Pass and the money): New quote is still under More in the page's header. Pure props.

export function CustomerQuotes({ quotes, customerId, canCreate = true }: { quotes: readonly CustomerQuoteRow[]; customerId: string; /** the live admin makes a quote from a request, so its Quotes card has no New quote */ canCreate?: boolean }) {
  if (quotes.length === 0) return null
  return (
    <SectionCard
      title="Quotes"
      id="quotes-h"
      action={canCreate ? <TextLink href={`/admin/quotes?new=1&customer=${customerId}`}>New quote</TextLink> : undefined}
    >
      <RecordList data-slot="customer-quotes">
        {quotes.map((q) => (
          <li key={q.id} className={cn("flex items-center", RECORD_ROW)}>
            <span className="block min-w-0 flex-1">
              <TextLink href={recordHref.quote(q.id)} weight="medium">
                <span className="sr-only">Quote:</span>{" "}
                {q.id}
              </TextLink>
              <span className="block text-muted-foreground">{`${q.service}, ${q.amount}`}</span>
            </span>
            <RecordRowEnd>
              <StatusPill status={q.status} label={q.statusLabel} />
            </RecordRowEnd>
          </li>
        ))}
      </RecordList>
    </SectionCard>
  )
}
