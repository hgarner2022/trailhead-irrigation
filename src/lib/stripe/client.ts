import "server-only"
import Stripe from "stripe"
import { e2eEndpoint } from "@/lib/e2e-endpoints"
import { ContactBlockedError, stripeMoneyBlocked } from "@/lib/contact-nobody"
import { readOptionalEnv, readStripeSecretKey } from "@/lib/env"

export type { Stripe }

let client: Stripe | undefined

/** The calls that move money or open a payment page. While practice mode is on and the key is not a test key, each one throws `ContactBlockedError` before Stripe is touched. */
const MONEY_CALLS: Record<string, readonly string[]> = {
  paymentIntents: ["create", "confirm", "capture"],
  charges: ["create", "capture"],
  refunds: ["create"],
  "checkout.sessions": ["create"],
}

/** Practice mode (docs/PRACTICE_MODE.md) with a key that is not `sk_test_`: nothing that moves money may run. Read at the moment of use. */
export const stripeMoneyBlockedNow = (): boolean => stripeMoneyBlocked(readOptionalEnv("STRIPE_SECRET_KEY"))

/** Wraps one resource (`stripe.refunds`) so its money calls pass through the guard; every other method (retrieve, list, update, webhooks) is untouched. */
function guardedResource(resource: object, methods: readonly string[]): object {
  return new Proxy(resource, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver)
      if (typeof prop === "string" && methods.includes(prop) && typeof value === "function") {
        return (...args: unknown[]) => {
          if (stripeMoneyBlockedNow()) throw new ContactBlockedError("money")
          return (value as (...a: unknown[]) => unknown).apply(target, args)
        }
      }
      return typeof value === "function" ? value.bind(target) : value
    },
  })
}

/** The whole client, with the resources in MONEY_CALLS guarded. Exported for the test; callers use `getStripe`. */
export function guardStripe(stripe: Stripe): Stripe {
  return new Proxy(stripe, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver)
      if (typeof prop !== "string") return value
      if (prop === "checkout" && value && typeof value === "object") {
        return new Proxy(value as object, {
          get(inner, innerProp, innerReceiver) {
            const sub = Reflect.get(inner, innerProp, innerReceiver)
            return innerProp === "sessions" && sub && typeof sub === "object" ? guardedResource(sub, MONEY_CALLS["checkout.sessions"]!) : sub
          },
        })
      }
      const methods = MONEY_CALLS[prop]
      return methods && value && typeof value === "object" ? guardedResource(value, methods) : value
    },
  })
}

/** End-to-end runs only (src/lib/e2e-endpoints.ts): Stripe's API address is a pretend Stripe on this machine. Unset everywhere else, and then the SDK's own address is used. */
function stripeEndpoint(): Stripe.StripeConfig | undefined {
  const local = e2eEndpoint("E2E_STRIPE_API_URL")
  if (!local) return undefined
  return { protocol: local.protocol === "https:" ? "https" : "http", host: local.hostname, port: Number(local.port || (local.protocol === "https:" ? 443 : 80)) }
}

/** The Stripe client, built on first use from `STRIPE_SECRET_KEY` so importing this module never needs the environment. Everything else takes `stripe` as an argument, and tests pass a stub. */
export function getStripe(): Stripe {
  client ??= guardStripe(new Stripe(readStripeSecretKey(), stripeEndpoint()))
  return client
}

/** Dollars (whole, as the database holds them) to the cents Stripe wants. Cents never leave this folder. */
export const toCents = (dollars: number) => Math.round(dollars * 100)

/** A Stripe card error, which is a decline and not a fault: recognised by its `type` so a stub can throw one without the SDK. */
export function isCardError(error: unknown): error is { type: "StripeCardError"; message: string; payment_intent?: { id?: string } } {
  return typeof error === "object" && error !== null && (error as { type?: unknown }).type === "StripeCardError"
}
