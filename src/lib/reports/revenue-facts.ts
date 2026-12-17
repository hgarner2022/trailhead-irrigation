// The ONE reader of money that came in, for the month totals of the admin data (`monthTotals` in `src/lib/admin/shape.ts`) and for the Revenue
// report (`reports.revenue`). Pure: the payment rows and the Jobber mirror's invoices come in. A dollar of the app's own counts the day it was
// paid (`paid_on`, else the Mountain day the row was made): a succeeded payment, and a refund as its negative row on the day it went back.
// Jobber's history is its PAID invoices by the Mountain month each was issued, and nothing finer: no day, no way it was paid. The two are
// handed back apart, so a screen can always say which is which.

const ZONE = "America/Denver"
const dayIn = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" })
/** the Mountain calendar day of an instant, "2026-11-12" */
export const mountainDay = (at: Date): string => dayIn.format(at)

export type PayMethod = "card" | "check" | "venmo" | "cash" | "other"
export const PAY_METHODS = ["card", "check", "venmo", "cash", "other"] as const satisfies readonly PayMethod[]
const METHOD_OF: Record<string, PayMethod> = { card_on_file: "card", card_now: "card", check: "check", venmo: "venmo", cash: "cash" }

/** one payment of the app's own; a refund is a negative amount on the day it went back */
export interface RevenuePayment {
  paidOn: string
  amount: number
  method: PayMethod
}

export interface RevenueFacts {
  /** the app's own payments, oldest first */
  payments: RevenuePayment[]
  /** Jobber's paid invoices by the month each was issued, "2025-11": 3335 */
  jobber: Record<string, number>
  /** the first day the app has a payment of its own; null while it has none */
  appStart: string | null
}

export interface PaymentFact {
  amount: number
  method: string
  status: string
  paidOn: string | null
  createdAt: Date
}
export interface MirrorInvoiceFact {
  status: string | null
  total: number | null
  issuedAt: Date | null
}

export function revenueFacts(i: { paymentRows: readonly PaymentFact[]; mirrorInvoices: readonly MirrorInvoiceFact[] }): RevenueFacts {
  const payments: RevenuePayment[] = []
  for (const p of i.paymentRows) if (p.status === "succeeded") payments.push({ paidOn: p.paidOn ?? mountainDay(p.createdAt), amount: p.amount, method: METHOD_OF[p.method] ?? "other" })
  payments.sort((a, b) => a.paidOn.localeCompare(b.paidOn))
  const jobber: Record<string, number> = {}
  for (const v of i.mirrorInvoices) {
    if (v.status !== "paid" || !v.issuedAt) continue
    const key = mountainDay(v.issuedAt).slice(0, 7)
    jobber[key] = (jobber[key] ?? 0) + (v.total ?? 0)
  }
  return { payments, jobber, appStart: payments[0]?.paidOn ?? null }
}
