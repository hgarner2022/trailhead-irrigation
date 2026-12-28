"use client"

import { Grid } from "@/components/ui/grid"
import Image from "next/image"
import Link from "next/link"
import { MessageSquareText, Phone } from "lucide-react"
import { Tick } from "@/components/blocks/Tick"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useCompany } from "@/components/blocks/company-context"
import { callName, textName } from "@/lib/settings/company"
import { ryanSetsDayLine } from "@/lib/portal/channel-words"
import { receiptPath } from "@/lib/portal/receipt-path"
import { textRyanHref } from "@/lib/portal/words"
import { approveLabel, money, quoteOf, type QuoteStatus, type QuoteView } from "./quote-view"
import { PriceLines, PriceTotal } from "@/components/blocks/PriceLines"
import { cn } from "@/lib/utils"

// The quote page (docs/plans/2026-11-20-requests-and-quotes-research.md, 4.6 and "Deposits and card on file at approval"; Hannah's answers 3 to 7 of
// Nov 20 2026): one quote behind a signed link, on a phone first, built like the pay page. The Trailhead badge, "Your quote", what it includes with its prices, the total,
// the deposit line only when Ryan set one, then Approve and Decline with Text Ryan and Call Ryan beside them. Approve with a deposit goes to Stripe's card page
// and counts only when the payment succeeds; with no deposit it is one tap, and the Approved page offers an optional "Add your card" (never required, never part of
// Approve). The customer reads "quote", never "job", "line" or "stage", and nothing here promises a time, a refund, a reassurance or an expiry. Pure render over
// props: the flow around it (`QuoteFlow`) keeps the steps. Client component only because Decline opens a dialog in the flow.


export interface QuoteScreenProps {
  quote: QuoteView
  status: QuoteStatus
  /** the deposit went through on Stripe's page: the Approved page says so and names the receipt */
  depositPaid?: boolean
  /** a card was added after Approve: "Visa ending 4242" */
  cardSaved?: string | null
  onApprove?: () => void
  onDecline?: () => void
  onAddCard?: () => void
  /** the live page has no "Add your card" step (the saved-card page is not built): false leaves it out. Default true, the prototype. */
  addCard?: boolean
  /** a decision is on its way: the two buttons wait */
  pending?: boolean
  /** why the last press did not go through, in words */
  problem?: string
}

function Lines({ quote }: { quote: QuoteView }) {
  const lines = quote.lines.map((l) => ({ name: l.name, value: money(l.amount), notes: [l.description] }))
  // the invoice's own word for it, and only when the quote carries tax
  return <PriceLines data-slot="quote-lines" lines={quote.tax ? [...lines, { name: "Tax", value: money(quote.tax) }] : lines} />
}

function Total({ quote, deposit = true }: { quote: QuoteView; deposit?: boolean }) {
  return (
    <>
      <PriceTotal data-slot="quote-total" value={money(quote.total)} />
      {deposit && quote.deposit ? <PriceLines data-slot="quote-deposit" className="mt-4" lines={[{ name: "Deposit due when you approve", value: money(quote.deposit) }]} /> : null}
    </>
  )
}

/** Text Ryan and Call Ryan: the way to a person, beside Approve and Decline. */
function Reach({ quote }: { quote: QuoteView }) {
  return <ReachButtons className="mt-3" text={`I have a question about quote ${quote.number} for ${quoteOf(quote)}.`} />
}

/** The two buttons, side by side: Text Ryan (with the words it opens with) and Call Ryan. */
function ReachButtons({ text, className }: { text: string; className?: string }) {
  const company = useCompany()
  return (
    <Grid data-slot="quote-reach" cols={{ base: 2 }} gap="snug" align="stretch" className={className}>
      <Button asChild variant="outline" size="lg">
        <a href={textRyanHref(`Hi ${company.contactName}, ${text}`, company)}>
          <MessageSquareText aria-hidden className="size-4" />
          {textName(company)}
        </a>
      </Button>
      <Button asChild variant="outline" size="lg">
        <a href={company.phoneTel}>
          <Phone aria-hidden className="size-4" />
          {callName(company)}
        </a>
      </Button>
    </Grid>
  )
}

function Open({ quote, onApprove, onDecline, pending, problem }: Pick<QuoteScreenProps, "quote" | "onApprove" | "onDecline" | "pending" | "problem">) {
  return (
    <>
      <Lines quote={quote} />
      <Total quote={quote} />
      {problem ? (
        <p role="alert" data-slot="quote-problem" className="mt-4 type-body text-destructive">
          {problem}
        </p>
      ) : null}
      <Grid cols={{ sm: 2 }} gap="snug" align="stretch" className="mt-6">
        <Button type="button" size="lg" className="w-full sm:order-2" onClick={onApprove} disabled={pending}>
          {approveLabel(quote)}
        </Button>
        <Button type="button" size="lg" variant="outline" className="w-full sm:order-1" onClick={onDecline} disabled={pending}>
          Decline
        </Button>
      </Grid>
      <Reach quote={quote} />
    </>
  )
}

function Approved({ quote, depositPaid, cardSaved, onAddCard, addCard }: Pick<QuoteScreenProps, "quote" | "depositPaid" | "cardSaved" | "onAddCard" | "addCard">) {
  return (
    <>
      <Lines quote={quote} />
      <Total quote={quote} deposit={false} />
      <p data-slot="quote-approved" className="mt-6 flex items-center gap-2 type-body font-medium text-positive-deep">
        <Tick className="size-5 text-current" />
        Approved
      </p>
      <p data-slot="quote-next" className="mt-2 type-body text-foreground">{ryanSetsDayLine(quote.channel)}</p>
      {depositPaid && quote.deposit ? (
        <>
          {/* only when there is an address the receipt went to (the live page: a customer with no email gets none) */}
          {quote.email && (
            <p data-slot="quote-receipt-line" className="mt-2 type-body text-foreground">
              {`We sent a receipt for your ${money(quote.deposit)} deposit to ${quote.email}.`}
            </p>
          )}
          {quote.depositPaymentId && (
            <Button asChild variant="outline" size="lg" className="mt-4 w-full">
              <Link href={receiptPath(quote.depositPaymentId)}>View the receipt</Link>
            </Button>
          )}
        </>
      ) : cardSaved ? (
        <p data-slot="quote-card-saved" className="mt-2 type-body text-foreground">{`Card added: ${cardSaved}.`}</p>
      ) : addCard === false ? null : (
        <div data-slot="quote-add-card" className="mt-4 border-t border-border pt-4">
          <Button type="button" variant="outline" size="lg" className="w-full" onClick={onAddCard}>
            Add your card
          </Button>
        </div>
      )}
      <Button asChild variant="link" size="lg" className="mt-2 w-full font-semibold text-primary-deep underline underline-offset-2">
        <a href="/account">Open your Trailhead account</a>
      </Button>
    </>
  )
}

function Declined({ quote }: { quote: QuoteView }) {
  return (
    <>
      <div className="border-y border-border py-6" data-slot="quote-declined">
        <p className="type-body font-medium text-foreground">You declined this quote.</p>
        <p className="mt-1 type-meta text-muted-foreground">{`Quote ${quote.number} for ${quoteOf(quote)}, ${money(quote.total)}.`}</p>
      </div>
      <Reach quote={quote} />
    </>
  )
}

function Gone({ title, line, quote }: { title: string; line: string; quote: QuoteView | null }) {
  return (
    <>
      <div className="border-y border-border py-6" data-slot="quote-gone">
        <p className="type-body font-medium text-foreground">{title}</p>
        <p className="mt-1 type-meta text-muted-foreground">{line}</p>
      </div>
      {quote ? (
        <Reach quote={quote} />
      ) : (
        <div className="mt-6 grid gap-3">
          <Button asChild size="lg" className="w-full">
            <a href="/account">Sign in</a>
          </Button>
          <ReachButtons text="my quote link did not open." />
        </div>
      )}
    </>
  )
}

const HEADLINE: Record<QuoteStatus, string> = { open: "Your quote", approved: "Your quote", declined: "Your quote", replaced: "Your quote", "old-link": "We can't open that quote" }

export function QuoteScreen({ quote, status, depositPaid, cardSaved, onApprove, onDecline, onAddCard, addCard, pending, problem }: QuoteScreenProps) {
  const name = useCompany().contactName
  return (
    <main data-slot="quote-screen" data-status={status} className="flex min-h-dvh justify-center px-4 py-8 sm:py-12">
      <Card className="h-fit w-full max-w-(--page-form)">
        <CardContent className="p-5 pt-5 sm:p-8 sm:pt-8">
          <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={57} height={40} className="h-12 w-auto" priority />
          <h1 className="mt-5 type-title text-navy">{HEADLINE[status]}</h1>
          {status !== "old-link" && (
            <p className="mt-2 mb-6 type-body text-muted-foreground">
              Hi {quote.firstName}, here is quote {quote.number} for {quoteOf(quote)}.
            </p>
          )}
          {status === "open" && <Open quote={quote} onApprove={onApprove} onDecline={onDecline} pending={pending} problem={problem} />}
          {status === "approved" && <Approved quote={quote} depositPaid={depositPaid} cardSaved={cardSaved} onAddCard={onAddCard} addCard={addCard} />}
          {status === "declined" && <Declined quote={quote} />}
          {status === "replaced" && <Gone title="This quote was replaced." line={`Text ${name} or call ${name} with a question.`} quote={quote} />}
          {status === "old-link" && <Gone title="This quote link is old or wrong." line={`Sign in, or text or call ${name}.`} quote={null} />}
        </CardContent>
      </Card>
    </main>
  )
}
