import "server-only"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { invoicesGet } from "@/api/v1/invoices/handlers"
import { db } from "@/db"
import { readAppUrl } from "@/lib/env"
import { getStripe } from "@/lib/stripe/client"
import { settleFromCardForm } from "@/lib/stripe/invoice-checkout"
import { receiptPath } from "@/lib/portal/receipt-path"
import { customerCtx } from "../../../account-data"
import { NotACustomer } from "../../../_screens/NotACustomer"

export const metadata: Metadata = { title: "Receipt" }
export const dynamic = "force-dynamic"

/**
 * The receipt of an invoice's payment, for the page Stripe returns to, which knows only the invoice: it opens the printable receipt of the payment that settled it (`receiptPath`), the one
 * receipt address (journeys audit finding 23). The customer's own invoice only; an invoice not paid yet, or another customer's, is not found.
 */
export default async function InvoiceReceiptPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params
  const ctx = await customerCtx()
  if (!ctx) return <NotACustomer />
  const read = () =>
    callApi(ctx, invoicesGet, { id: invoiceId }).catch((error) => {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) notFound()
      throw error
    })
  let invoice = await read()
  // Quicker than Stripe's notice: the card form is read and the payment written now, so the receipt is there.
  if (!invoice.paymentId) {
    const settled = await settleFromCardForm(db(), getStripe(), invoiceId, readAppUrl()).catch((error) => {
      console.error("Could not read the card form for a receipt", error instanceof Error ? error.message : "unknown error")
      return false
    })
    if (settled) invoice = await read()
  }
  if (!invoice.paymentId) notFound()
  redirect(receiptPath(invoice.paymentId))
}
