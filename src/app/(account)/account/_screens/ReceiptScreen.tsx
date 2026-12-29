import Image from "next/image"
import { VisitReport } from "@/components/blocks/VisitReport"
import { Card, CardContent } from "@/components/ui/card"
import type { ReceiptOutType } from "@/api/v1/portal/schemas"
import { receiptNumber } from "@/emails/format"
import { fullDay, METHOD_PHRASE } from "@/lib/portal/words"
import { PrintButton } from "./PrintButton"
import { PriceLines, PriceTotal } from "@/components/blocks/PriceLines"
import { usd } from "@/lib/portal/words"
import { PageContainer } from "@/components/ui/page-container"
import { Grid } from "@/components/ui/grid"

// The printable receipt for one payment, built from the payment row: who paid, for what, how and when. It is the receipt for a check, Venmo or cash
// payment, which has no card receipt; a card payment's page also links the card receipt. "What we did" (the visit's checklist and the photos shared with the customer) sits under the
// amount when the receipt carries a report. The account header and the buttons stay off the paper.

export function ReceiptScreen({ receipt }: { receipt: ReceiptOutType }) {
  const how = METHOD_PHRASE[receipt.method] ?? receipt.method
  const isCheck = receipt.method === "check"
  return (
    <PageContainer as="main" width="form" data-slot="account-receipt" className="space-y-4 py-8 print:max-w-none print:p-0">
      <Card className="print:border-0 print:shadow-none">
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h1 className="type-title text-navy">Receipt</h1>
              <p className="type-body text-muted-foreground">{receipt.paidOn ? `Paid ${fullDay(receipt.paidOn)}` : "Paid"}</p>
            </div>
            <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={57} height={40} className="h-10 w-auto" />
          </div>
          <Grid as="dl" columns="label-column" gapX="lg" gapY="snug">
            {/* the same number the receipt email carries, so a customer quoting it to Ryan matches both */}
            <dt className="type-label text-muted-foreground">Receipt number</dt>
            <dd data-slot="receipt-number" className="type-body text-foreground">{receiptNumber(receipt.id)}</dd>
            <dt className="type-label text-muted-foreground">From</dt>
            <dd className="type-body text-foreground">{receipt.business.name}, <span className="whitespace-nowrap">{receipt.business.phone}</span></dd>
            <dt className="type-label text-muted-foreground">Paid by</dt>
            <dd className="type-body text-foreground">{receipt.customerName}</dd>
            {receipt.address && (
              <>
                <dt className="type-label text-muted-foreground">Property</dt>
                <dd className="type-body text-foreground">{receipt.address}</dd>
              </>
            )}
            {receipt.jobName && receipt.lines.length === 0 && (
              <>
                <dt className="type-label text-muted-foreground">For</dt>
                <dd className="type-body text-foreground">{receipt.jobName}</dd>
              </>
            )}
            <dt className="type-label text-muted-foreground">How</dt>
            <dd className="type-body text-foreground">{receipt.reference && !isCheck ? `${how[0]!.toUpperCase()}${how.slice(1)}, ${receipt.reference}` : `${how[0]!.toUpperCase()}${how.slice(1)}`}</dd>
            {isCheck && receipt.reference && (
              <>
                <dt className="type-label text-muted-foreground">Check number</dt>
                <dd className="type-body text-foreground">{receipt.reference}</dd>
              </>
            )}
          </Grid>
          <div>
            {receipt.lines.length > 0 && <PriceLines lines={receipt.lines.map((l) => ({ name: l.quantity > 1 ? `${l.name} × ${l.quantity}` : l.name, value: usd(l.quantity * l.unitPrice) }))} />}
            <PriceTotal label="Amount paid" value={usd(receipt.amount)} />
          </div>
          {receipt.report && <VisitReport report={receipt.report} className="border-t border-border pt-5" />}
        </CardContent>
      </Card>
      <div className="flex flex-wrap items-center gap-4 print:hidden">
        <PrintButton />
        {receipt.receiptUrl && (
          <a href={receipt.receiptUrl} target="_blank" rel="noreferrer" className="-my-3 inline-block py-3 type-body font-semibold text-primary-deep underline underline-offset-2">
            View the card receipt
          </a>
        )}
      </div>
    </PageContainer>
  )
}
