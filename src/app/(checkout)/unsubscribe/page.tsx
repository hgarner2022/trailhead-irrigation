import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { customerOfUnsubscribeToken } from "@/lib/messaging/tokens"
import { UnsubscribeScreen } from "./_screens/UnsubscribeScreen"
import { unsubscribe } from "./actions"

// The page behind the Unsubscribe link of a marketing email: public, never indexed, linked from nothing but that link. Dynamic, like the pay and quote pages. Opening it changes NOTHING (mail
// scanners open links): it shows one button, and only pressing it records the opt-out. The link's token is the only credential (`customer id.signature`, purpose `unsubscribe`); a wrong,
// missing or another purpose's token is a 404. The token never reaches GA4 (`stripSecretParams`).
export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } }

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token: given } = await searchParams
  const token = typeof given === "string" ? given : null
  if (!token || !customerOfUnsubscribeToken(token)) notFound()
  return <UnsubscribeScreen onUnsubscribe={unsubscribe.bind(null, token)} />
}
