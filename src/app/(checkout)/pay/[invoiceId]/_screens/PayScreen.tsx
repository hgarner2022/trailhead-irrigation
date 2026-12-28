import Image from "next/image"
import { Tick } from "@/components/blocks/Tick"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DEFAULT_COMPANY_DETAILS, textName, type Company } from "@/lib/settings/company"
import { textRyanHref } from "@/lib/portal/words"
import { VisitReport } from "@/components/blocks/VisitReport"
import { PayForm, type PayAction } from "./PayForm"
import { dueWords, introWords, lineTotal, money, paidWords, payLabel, payWithLabel, receiptHref, type PayBill } from "./pay-model"
import { PriceLines, PriceTotal } from "@/components/blocks/PriceLines"

// The pay page: one invoice, as the customer sees it, on a phone first. The Trailhead badge, "Your invoice", the frozen lines, the tax
// line only when there is tax, the total, the due day and one button that opens Stripe's card form. A paid invoice says when and
// links the receipt; a canceled one says so. It shows nothing but the invoice: no contact details, no other customer, no admin
// data. Pure render from props (the page loads the invoice through `invoices.payView`), server component.

export interface PayScreenProps {
  bill: PayBill
  /** opens Stripe's card form (redirects); a stub in stories */
  payAction: PayAction
  /** pays with the card on file in one tap, for a bill that carries `savedCard` (the live page binds `payWithSavedCard`; left out when the visitor was told no card) */
  payWithSavedAction?: PayAction
  /** the business's details (Settings, Company settings) for Text Ryan on a canceled invoice; the seed's when absent */
  company?: Company
}

function Lines({ bill }: { bill: PayBill }) {
  const lines = bill.lines.map((line) => ({ name: line.name, value: money(lineTotal(line)), notes: [line.description, line.quantity > 1 && `${line.quantity} at ${money(line.unitPrice)}`] }))
  return <PriceLines data-slot="pay-lines" lines={bill.tax > 0 ? [...lines, { name: "Tax", value: money(bill.tax) }] : lines} />
}

function Open({ bill, payAction, payWithSavedAction }: PayScreenProps) {
  const saved = bill.savedCard && payWithSavedAction ? { label: payWithLabel(bill, bill.savedCard), action: payWithSavedAction } : undefined
  return (
    <>
      <Lines bill={bill} />
      {bill.report && <VisitReport report={bill.report} className="mt-6" />}
      <PriceTotal
        data-slot="pay-total"
        value={money(bill.total)}
        note={<p data-slot="pay-due" className={bill.status === "overdue" ? "mt-1 text-right type-meta font-medium text-warning" : "mt-1 text-right type-meta text-muted-foreground"}>{dueWords(bill)}</p>}
      />
      {!saved && <p className="mt-6 type-meta text-foreground">To keep this card for future visits, tick “Save my payment method for future use” on the next page.</p>}
      <div className={saved ? "mt-6" : "mt-3"}>
        <PayForm label={payLabel(bill)} action={payAction} saved={saved} />
      </div>
      <p className="mt-4 type-meta text-muted-foreground">Paid by check, Venmo or cash already? Nothing to do.</p>
    </>
  )
}

function Paid({ bill }: { bill: PayBill }) {
  return (
    <>
      <Lines bill={bill} />
      {bill.report && <VisitReport report={bill.report} className="mt-6" />}
      <PriceTotal data-slot="pay-total" value={money(bill.total)} />
      <p data-slot="pay-paid" className="mt-6 flex items-center gap-2 type-body font-medium text-positive-deep">
        <Tick className="size-5 text-current" />
        {paidWords(bill)}
      </p>
      {/* The receipt right here (UX audit row 13): our printable receipt page, the one receipt address, which carries the card receipt link inside it. */}
      <Button asChild variant="outline" size="lg" className="mt-4 w-full">
        <a href={receiptHref(bill)}>View the receipt</a>
      </Button>
      <Button asChild variant="link" size="lg" className="mt-2 w-full font-semibold text-primary-deep underline underline-offset-2">
        <a href="/account">Open your Trailhead account</a>
      </Button>
    </>
  )
}

function Canceled({ company }: { company: Company }) {
  const link = "font-medium text-primary-dark underline underline-offset-2 hover:text-primary-deep"
  return (
    <div data-slot="pay-cancelled" className="border-y border-border py-6">
      <p className="type-body font-medium text-foreground">This invoice was canceled.</p>
      <p className="mt-1 type-meta text-muted-foreground">
        {"Nothing is due. "}
        <a href={textRyanHref(`Hi ${company.contactName}, I have a question about a canceled invoice.`, company)} className={link}>
          {textName(company)}
        </a>
        {" if you have a question, at "}
        <a href={company.phoneTel} className={link}>
          {company.phoneDisplay}
        </a>
        .
      </p>
    </div>
  )
}

export function PayScreen({ bill, payAction, payWithSavedAction, company = DEFAULT_COMPANY_DETAILS }: PayScreenProps) {
  return (
    <main data-slot="pay-screen" className="flex min-h-dvh justify-center px-4 py-8 sm:py-12">
      <Card className="h-fit w-full max-w-(--page-form)">
        <CardContent className="p-5 pt-5 sm:p-8 sm:pt-8">
          <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={57} height={40} className="h-12 w-auto" priority />
          <h1 className="mt-5 type-title text-navy">Your invoice</h1>
          <p className="mt-2 mb-6 type-body text-muted-foreground">
            {introWords(bill)}
          </p>
          {bill.status === "cancelled" ? <Canceled company={company} /> : bill.status === "paid" ? <Paid bill={bill} /> : <Open bill={bill} payAction={payAction} payWithSavedAction={payWithSavedAction} />}
        </CardContent>
      </Card>
    </main>
  )
}
