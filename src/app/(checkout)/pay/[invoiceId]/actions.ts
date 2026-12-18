"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { invoicesPayWithSavedCard } from "@/api/v1/invoices/handlers"
import { db } from "@/db"
import { noCardFormLine, noInvoiceLine } from "@/lib/settings/company"
import { loadCompany } from "@/lib/settings/server/company"
import { ctxForInvoice } from "@/lib/admin/api-ctx"
import { readAppUrl } from "@/lib/env"
import { verifyToken } from "@/lib/messaging/tokens"
import { getStripe } from "@/lib/stripe/client"
import { startBillPayment, type StartBillPayment } from "@/lib/stripe/invoice-checkout"
import { clientIpFrom } from "../../season-pass/checkout/client-ip"
import { PAY_RETRY, SAVED_CARD_DECLINED } from "./_screens/pay-model"

/**
 * The pay page's button: checks the signed link again, then sends the customer to Stripe's card form for the invoice (in
 * `src/lib/stripe/invoice-checkout.ts`, tested without Next). An invoice that is paid or canceled, or a form that would not open,
 * answers one sentence for the page to show; success redirects and never returns.
 */
export async function startPayment(invoiceId: string, token: string): Promise<{ message: string } | undefined> {
  let result: StartBillPayment
  try {
    result = await startBillPayment(db(), getStripe(), { invoiceId, token, origin: readAppUrl() })
  } catch {
    result = { ok: false, message: noCardFormLine(await loadCompany()) }
  }
  if (result.ok) redirect(result.url)
  return { message: result.message }
}

/**
 * The pay page's one tap, "Pay $145 with Visa ending 4242": checks the signed link again, then charges the card on file for the invoice through `invoices.payWithSavedCard`
 * as the visitor of that link (the only proof the page takes; the call can only pay this one invoice, its exact total, to the business). Paid goes to the thank-you page;
 * a declined card, or an invoice that cannot be paid now, answers one sentence and leaves "Use a different card" (the card form) as it was. A request that fails on the
 * way answers "Try again.": pressing again sends the same charge to Stripe, which makes one payment.
 */
export async function payWithSavedCard(invoiceId: string, token: string): Promise<{ message: string } | undefined> {
  if (!verifyToken("invoice-pay", invoiceId, token)) return { message: "This link didn't work. Use the link in your text or email." }
  let paid = false
  try {
    const ctx = await ctxForInvoice(invoiceId, { clientIp: clientIpFrom(await headers()) })
    if (!ctx) return { message: noInvoiceLine(await loadCompany()) }
    const out = await callApi(ctx, invoicesPayWithSavedCard, { id: invoiceId })
    if (out.outcome === "declined") return { message: SAVED_CARD_DECLINED }
    paid = true
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) return { message: error.message }
    if (error instanceof ApiError && error.status === 422) return { message: SAVED_CARD_DECLINED }
    return { message: PAY_RETRY }
  }
  if (paid) redirect(`/pay/${invoiceId}/paid`)
  return undefined
}
