import "server-only"
import { reportError, reporting } from "@/lib/sentry/report"
import { db } from "@/db"
import { readAppUrl } from "@/lib/env"
import { receiveInboundText } from "@/lib/messaging/inbound-store"
import { readTwilioEnv, validateTwilioSignature } from "@/lib/messaging/twilio"

export const dynamic = "force-dynamic"
/** Seconds this function may run before the platform stops it (the most the Hobby plan gives). */
export const maxDuration = 60

const EMPTY = '<?xml version="1.0" encoding="UTF-8"?><Response/>'
const xml = (status: number) => new Response(EMPTY, { status, headers: { "content-type": "text/xml" } })

/**
 * Twilio's inbound webhook. STOP and START still write their consent row; every text is also stored once per Twilio sid for the team's inbox
 * (`receiveInboundText`). The signature is checked against the public URL; an unsigned or wrong request gets 403, and
 * 503 while Twilio is not configured. A payload with no sender is answered 200 and stored nowhere. The reply is always empty (no automatic answer goes to
 * the customer): Twilio's Advanced Opt-Out answers STOP and HELP itself. A database error answers 500 so Twilio retries; the sid makes the retry safe.
 */
async function run(request: Request) {
  const env = readTwilioEnv()
  if (!env) return xml(503)
  const form = await request.formData()
  const params: Record<string, string> = {}
  for (const [key, value] of form.entries()) if (typeof value === "string") params[key] = value
  if (!validateTwilioSignature(`${readAppUrl()}/api/webhooks/twilio`, params, request.headers.get("x-twilio-signature"), env.authToken)) return xml(403)
  if (!params.From) return xml(200)
  try {
    await receiveInboundText(db(), { from: params.From, body: params.Body ?? "", sid: params.MessageSid, numMedia: params.NumMedia })
  } catch (error) {
    console.error(`inbound text was not stored: ${error instanceof Error ? error.message : String(error)}`)
    reportError(error, "webhook-twilio-inbound", { step: "store-inbound-text" })
    return xml(500)
  }
  return xml(200)
}

export const POST = reporting("webhook-twilio-inbound", run)
