import { NextResponse } from "next/server"
import { callApi } from "@/api/core/call"
import { consentUnsubscribe } from "@/api/v1/consent/handlers"
import { ctxForUnsubscribe } from "@/lib/admin/api-ctx"
import { customerOfUnsubscribeToken } from "@/lib/messaging/tokens"
import { clientIpFrom } from "../../(checkout)/season-pass/checkout/client-ip"

// The one-click unsubscribe of RFC 8058, the address in a marketing email's `List-Unsubscribe` header. A mail provider (Gmail, Yahoo, Apple) POSTs here with the body `List-Unsubscribe=One-Click`
// when the person presses its own Unsubscribe button; the signed token in the address is the only credential and the call is the same one the page's button makes (`consent.unsubscribe`, as
// the visitor of that link). A GET never changes anything: it sends a person who opened this address to the page, where the one button is.

export const dynamic = "force-dynamic"

const tokenOf = (request: Request) => new URL(request.url).searchParams.get("token")

export async function POST(request: Request) {
  const customerId = customerOfUnsubscribeToken(tokenOf(request))
  if (!customerId) return new NextResponse("Not found", { status: 404 })
  const ctx = await ctxForUnsubscribe(customerId, { clientIp: clientIpFrom(request.headers) })
  if (!ctx) return new NextResponse("Not found", { status: 404 })
  await callApi(ctx, consentUnsubscribe, { id: customerId })
  return new NextResponse("OK", { status: 200 })
}

export async function GET(request: Request) {
  const token = tokenOf(request)
  const to = new URL("/unsubscribe", request.url)
  if (token) to.searchParams.set("token", token)
  return NextResponse.redirect(to, 303)
}
