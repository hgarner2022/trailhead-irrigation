import "server-only"
import { and, eq } from "drizzle-orm"
import type Stripe from "stripe"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { cardColumns } from "@/lib/customer/card"
import { recordEventSafe } from "@/lib/events/record"

/** What a paid Checkout Session's payment intent says about the card: the card itself, Stripe's own receipt, and whether the customer ticked "Save my payment method for future use". */
export interface PaidCard {
  method: Stripe.PaymentMethod | null
  receiptUrl: string | null
  cardKept: boolean
}

/**
 * Reads the payment intent behind a payment-mode Checkout Session (an invoice's, a quote's deposit) with its card and latest charge. The customer's choice at Stripe's unticked
 * save box has two signals, either one meaning ticked: the payment intent carries `setup_future_usage` (Stripe sets it when the box is ticked), or the payment method is attached to
 * the Stripe customer (an unticked one-time payment leaves it unattached). A card the customer kept before also reads as kept, which changes nothing.
 */
export async function paidCardOf(stripe: Stripe, intentId: string): Promise<PaidCard> {
  const intent = await stripe.paymentIntents.retrieve(intentId, { expand: ["latest_charge", "payment_method"] })
  const charge = typeof intent.latest_charge === "object" ? intent.latest_charge : null
  const method = typeof intent.payment_method === "object" ? intent.payment_method : null
  const methodCustomer = method && (typeof method.customer === "string" ? method.customer : method.customer?.id ?? null)
  return { method, receiptUrl: charge?.receipt_url ?? null, cardKept: Boolean(method?.card) && (Boolean(intent.setup_future_usage) || Boolean(methodCustomer)) }
}

/**
 * Keeps the card on the customer, only when they ticked Stripe's box: the card columns, the `card.saved` event, Stripe's default payment method, and the old card detached. A customer
 * who declined keeps whatever card they had; it is never cleared here. Safe to run twice (the second run finds the card already stored).
 */
export async function keepPaidCard(db: Database, stripe: Stripe, organizationId: string, customer: typeof s.customer.$inferSelect, card: PaidCard, session: Stripe.Checkout.Session, now: Date): Promise<void> {
  const { method, cardKept } = card
  if (!method?.card || !cardKept || customer.stripePaymentMethodId === method.id) return
  const columns = cardColumns({ paymentMethodId: method.id, brand: method.card.brand, last4: method.card.last4, expires: `${method.card.exp_year}-${String(method.card.exp_month).padStart(2, "0")}` })
  const stripeCustomerId = customer.stripeCustomerId ?? (typeof session.customer === "string" ? session.customer : session.customer?.id ?? null)
  await db.update(s.customer).set({ ...(stripeCustomerId ? { stripeCustomerId } : {}), ...columns, updatedAt: now }).where(and(eq(s.customer.id, customer.id), eq(s.customer.organizationId, organizationId)))
  await recordEventSafe(db, { organizationId, about: "customer", aboutId: customer.id, customerId: customer.id, kind: "card.saved", detail: { brand: method.card.brand, last4: method.card.last4 }, who: "system", at: now })
  if (stripeCustomerId) await stripe.customers.update(stripeCustomerId, { invoice_settings: { default_payment_method: method.id } })
  if (customer.stripePaymentMethodId) await stripe.paymentMethods.detach(customer.stripePaymentMethodId).catch(() => undefined)
}
