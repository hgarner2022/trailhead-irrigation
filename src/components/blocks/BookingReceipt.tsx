import { cn } from "@/lib/utils"
import { PriceLines, PriceTotal, type PriceLine } from "./PriceLines"

// The review step of the booking form, read as a receipt (Hannah, Dec 26 2026: "more of a receipt overview, something easier to read ... clear about when they're charged"). One card: what is booked and when on top, then
// the facts the customer gave (where, access, contact) and the money (side by side from a desktop width), through the ONE price list (`PriceLines`), and the one figure, what is due today, with the plain sentence of
// when the card is charged under it. Nothing here is a link: Back is how an answer is changed. Under the card, one sentence of what happens when the button is pressed. Pure props, server-safe.

export interface ReceiptFact {
  label: string
  /** the answer, one line each */
  value: readonly string[]
}

export interface BookingReceiptProps {
  /** what is booked: "Sprinkler repair", "Season Pass" */
  title: string
  /** quiet words beside it: "8 zones", "2027" */
  detail?: string
  /** the day and exact time of a one-off ("Wednesday, April 28 at 10:30 am"), or what stands in for it; a Season Pass says each visit's on its own line */
  when?: string
  /** what the customer gave, in the order the steps asked */
  facts: readonly ReceiptFact[]
  /** the money: one line per service or visit, a visit's day or preference as the note under its name */
  lines: readonly PriceLine[]
  /** what is due when the button is pressed, and under it when and how the rest is paid */
  due?: { label: string; value: string; note: readonly string[] }
  /** what happens next, under the card */
  happens: string
  className?: string
}

export function BookingReceipt({ title, detail, when, facts, lines, due, happens, className }: BookingReceiptProps) {
  return (
    <div data-slot="booking-receipt" className={cn("space-y-5", className)}>
      <div className="rounded-lg border border-border bg-background px-4 py-5 sm:px-6">
        <div data-slot="receipt-head">
          <h2 className="type-heading text-navy">{title}</h2>
          {detail && <p className="mt-0.5 type-meta text-muted-foreground">{detail}</p>}
          {when && <p data-slot="receipt-when" className="mt-3 type-option text-navy">{when}</p>}
        </div>
        <div className={"md:mt-5 md:grid md:grid-cols-2 md:items-start md:gap-x-8"}>
        <dl data-slot="receipt-facts" className={"mt-5 space-y-4 md:mt-0"}>
          {facts.map((fact) => (
            <div key={fact.label} data-slot="receipt-fact" className="grid grid-cols-[5.5rem_1fr] items-baseline gap-x-4">
              <dt className="type-meta text-muted-foreground">{fact.label}</dt>
              <dd className="min-w-0 type-body break-words text-foreground">
                {fact.value.map((line) => (
                  <span key={line} className="block">{line}</span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <div>
        {lines.length > 0 && <PriceLines lines={lines} className={"mt-5 md:mt-0"} />}
        {due && (
          <PriceTotal
            label={due.label}
            value={due.value}
            valueSlot="receipt-due"
            className={cn(lines.length === 0 && "mt-5 border-t border-border")}
            note={due.note.length > 0 && (
              <p data-slot="receipt-charge" className="mt-2 type-body text-foreground">
                {due.note.map((line) => (
                  <span key={line} className="block">{line}</span>
                ))}
              </p>
            )}
          />
        )}
        </div>
        </div>
      </div>
      <p data-slot="review-happens" className="type-ui-body text-foreground">{happens}</p>
    </div>
  )
}
