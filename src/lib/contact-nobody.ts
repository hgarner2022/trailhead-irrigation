import "server-only"
import { cleanEmail, normalizePhone } from "@/lib/format/contact"
import { readOptionalEnv } from "@/lib/env"

// Practice mode (docs/PRACTICE_MODE.md). While `CONTACT_NOBODY` is on, nothing reaches Twilio, Resend or a live Stripe account except a
// recipient on `CONTACT_ALLOW`. The guard sits in the three senders (src/lib/messaging/twilio.ts, resend.ts, src/lib/stripe/client.ts), never
// at a call site, and `contact-nobody-sweep.test.ts` fails when a module reaches a provider any other way. Read at the moment of use.

/** The reason a message kept as not sent carries (`message_log.error`) when practice mode stopped it. */
export const CONTACT_NOBODY_REASON = "contact nobody"

export { PRACTICE_MODE_BANNER } from "./contact-nobody-words"

/** Thrown by a guarded sender; the callers that record a send turn it into a skipped row, and every other caller treats it as a refusal. Nothing reached the provider. */
export class ContactBlockedError extends Error {
  readonly channel: "text" | "email" | "money"
  constructor(channel: "text" | "email" | "money") {
    super(CONTACT_NOBODY_REASON)
    this.name = "ContactBlockedError"
    this.channel = channel
  }
}

export const isContactBlocked = (error: unknown): error is ContactBlockedError => error instanceof ContactBlockedError

/** True while `CONTACT_NOBODY` is "on", "1" or "true" (any case). Unset means off, and then nothing here changes anything. */
export function contactNobody(): boolean {
  const value = readOptionalEnv("CONTACT_NOBODY")?.toLowerCase()
  return value === "on" || value === "1" || value === "true"
}

/** `CONTACT_ALLOW`: comma separated emails and phone numbers, each normalised the way the app stores them (lower case emails, E.164 phones). */
export function contactAllowList(): Set<string> {
  const allowed = new Set<string>()
  for (const raw of (readOptionalEnv("CONTACT_ALLOW") ?? "").split(",")) {
    const item = raw.trim()
    if (!item) continue
    if (item.includes("@")) allowed.add(cleanEmail(item))
    else {
      const phone = normalizePhone(item)
      if (phone) allowed.add(phone)
    }
  }
  return allowed
}

/** Whether a recipient may be contacted now: always when the switch is off, otherwise only when on the allow list. */
export function mayContact(to: string): boolean {
  if (!contactNobody()) return true
  const key = to.includes("@") ? cleanEmail(to) : normalizePhone(to)
  return key !== null && contactAllowList().has(key)
}

/** Throws `ContactBlockedError` when the switch is on and `to` is not allowed. Call it first in a sender, before any provider is touched. */
export function guardRecipient(channel: "text" | "email", to: string): void {
  if (!mayContact(to)) throw new ContactBlockedError(channel)
}

/** Money moves only with a Stripe test key while the switch is on. A live key (or none) is blocked outright. */
export function stripeMoneyBlocked(secretKey: string | undefined): boolean {
  return contactNobody() && !(secretKey ?? "").startsWith("sk_test_")
}
