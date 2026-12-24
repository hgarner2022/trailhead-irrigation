import "server-only"
import { normalizePhone } from "@/lib/format/contact"
import { readTwilioEnv } from "@/lib/messaging/twilio"

/**
 * The number customers text (the owner, Dec 23 2026): the one Trailhead's texts are sent from, in E.164, so a customer's text reaches the inbound webhook and shows in Messages. Null while
 * Twilio is not configured (the webhook takes nothing then) or the sender is not a ten-digit US phone (a Messaging Service SID, a short code): `companyOf` then reads the company's phone.
 * The ONE place this is decided; every reader takes `Company.textPhone`, `textDisplay` or `phoneSms`.
 */
export function textingPhone(): string | null {
  const from = readTwilioEnv()?.from
  // Phone characters only: a SID's digits alone could look like a phone number.
  return from && /^[+\d\s().-]+$/.test(from) ? normalizePhone(from) : null
}
