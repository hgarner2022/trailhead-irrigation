import type { Metadata } from "next"
import { PaidThanks } from "../_screens/PaidThanks"

export const metadata: Metadata = { title: "Thank you" }

/** Where Stripe's card form returns after an invoice is paid: the thank-you screen for this invoice (`PaidThanks`). */
export default async function PaidPage({ params }: { params: Promise<{ invoiceId: string }> }) {
  const { invoiceId } = await params
  return <PaidThanks invoiceId={invoiceId} />
}
