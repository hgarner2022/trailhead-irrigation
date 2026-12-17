"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { quotesApprove, quotesDecline, quotesStartDeposit, quotesView } from "@/api/v1/quotes/handlers"
import type { QuoteViewOutType } from "@/api/v1/quotes/schemas"
import { ctxForQuote } from "@/lib/admin/api-ctx"
import { BUSINESS } from "@/emails/format"
import { clientIpFrom } from "../../season-pass/checkout/client-ip"
import { resolveQuoteLink } from "../quote-link"

export type QuoteDecision = { ok: true; view: QuoteViewOutType } | { ok: false; message: string }

const TRY_AGAIN = `Try again. Text or call Ryan at ${BUSINESS.phone}.`

/**
 * The page's two buttons. Each checks the signed link again, then calls the API as the visitor of that one quote (the only call that visitor may make, and only for that quote). A repeat press, a
 * double tap and a quote that was decided or changed a moment ago all answer the quote as it stands now, so the page shows what is true; the backend does the deciding once.
 */
async function decide(number: string, token: string, handler: typeof quotesApprove | typeof quotesDecline): Promise<QuoteDecision> {
  const found = await resolveQuoteLink(number, token)
  if (!found) return { ok: false, message: TRY_AGAIN }
  const ctx = await ctxForQuote(found.id, { clientIp: clientIpFrom(await headers()) })
  if (!ctx) return { ok: false, message: TRY_AGAIN }
  try {
    return { ok: true, view: await callApi(ctx, handler, { id: found.id }) }
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) {
      try {
        return { ok: true, view: await callApi(ctx, quotesView, { id: found.id }) }
      } catch {
        return { ok: false, message: TRY_AGAIN }
      }
    }
    return { ok: false, message: TRY_AGAIN }
  }
}

/**
 * "Approve and pay": checks the signed link again, then asks for Stripe's card page for this quote's deposit, as the visitor of that one quote, and sends the customer there (a redirect, so
 * it never answers). Nothing is approved here: the quote is approved when the payment went through. A deposit that was already paid answers the approved quote; a quote that was decided or
 * changed a moment ago answers the quote as it stands; a card page that would not open answers one sentence for the page to show.
 */
export async function payQuoteDeposit(number: string, token: string): Promise<QuoteDecision> {
  const found = await resolveQuoteLink(number, token)
  if (!found) return { ok: false, message: TRY_AGAIN }
  const ctx = await ctxForQuote(found.id, { clientIp: clientIpFrom(await headers()) })
  if (!ctx) return { ok: false, message: TRY_AGAIN }
  let url: string | null = null
  let view: QuoteViewOutType
  try {
    const started = await callApi(ctx, quotesStartDeposit, { id: found.id })
    url = started.url
    view = started.view
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 409) return { ok: false, message: TRY_AGAIN }
    try {
      view = await callApi(ctx, quotesView, { id: found.id })
    } catch {
      return { ok: false, message: TRY_AGAIN }
    }
  }
  if (url) redirect(url)
  return { ok: true, view }
}

export async function approveQuote(number: string, token: string): Promise<QuoteDecision> {
  return decide(number, token, quotesApprove)
}

export async function declineQuote(number: string, token: string): Promise<QuoteDecision> {
  return decide(number, token, quotesDecline)
}
