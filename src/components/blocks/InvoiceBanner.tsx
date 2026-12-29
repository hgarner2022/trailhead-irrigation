import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { dueDay } from "@/lib/portal/words"
import { Notice } from "./Notice"
import { usd } from "@/lib/portal/words"

// The invoice an account is waiting to be paid, as one line and one button (docs/plans/2026-11-18-customer-portal-design.md, Home, item 1):
// "Repair: $115 unpaid, due Dec 1" with Pay now, or, once the due day has passed, "Repair: $115 unpaid, past due since Dec 1". The button is
// a link to the pay page, which is signed for this invoice and needs no sign-in. Pay now is the screen's one filled button (docs/DESIGN.md, the one primary): a screen that shows
// the banner draws its other buttons (Book a visit, Pick another day) as outlines. Pure props, server-safe.

export interface InvoiceBannerProps {
  jobName: string
  /** whole dollars */
  total: number
  /** the Mountain day the invoice is due */
  dueOn: string
  status: "sent" | "overdue"
  /** the signed pay page for this invoice */
  payHref: string
  className?: string
}

export function InvoiceBanner({ jobName, total, dueOn, status, payHref, className }: InvoiceBannerProps) {
  const late = status === "overdue"
  return (
    <Notice
      as="section"
      tone={late ? "error" : "info"}
      data-slot="invoice-banner"
      data-status={status}
      aria-label={late ? "Past due invoice" : "Invoice sent"}
      className={cn("type-ui-body font-semibold text-foreground", className)}
      action={
        <Button asChild>
          <a href={payHref}>Pay now</a>
        </Button>
      }
    >
      {late ? `${jobName}: ${usd(total)} unpaid, past due since ${dueDay(dueOn)}` : `${jobName}: ${usd(total)} unpaid, due ${dueDay(dueOn)}`}
    </Notice>
  )
}
