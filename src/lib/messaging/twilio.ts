import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { guardRecipient } from "@/lib/contact-nobody"
import { readAppUrl, readOptionalEnv } from "@/lib/env"
import { SendRefusedError } from "./refused"

export interface OutgoingText {
  to: string
  body: string
}

export type TextSender = (message: OutgoingText) => Promise<{ id: string }>

export interface TwilioEnv {
  accountSid: string
  authToken: string
  from: string
}

/** Twilio refused the account itself (401, 403, code 20003, "Authentication Error"): retrying cannot help, so the text goes by email. */
export class TwilioRejectedError extends Error {
  constructor(detail: string) {
    super(`Twilio rejected the account credentials: ${detail}`)
    this.name = "TwilioRejectedError"
  }
}

export const isTwilioRejection = (status: number, json: { code?: number; message?: string }): boolean =>
  status === 401 || status === 403 || json.code === 20003 || /authentication error/i.test(json.message ?? "")

/** Twilio is optional until the owner finishes its registration: null while any of the three names is unset. */
export function readTwilioEnv(): TwilioEnv | null {
  const accountSid = readOptionalEnv("TWILIO_ACCOUNT_SID")
  const authToken = readOptionalEnv("TWILIO_AUTH_TOKEN")
  const from = readOptionalEnv("TWILIO_FROM")
  return accountSid && authToken && from ? { accountSid, authToken, from } : null
}

/** Where Twilio reports each text's delivery (the status route), on the public origin like every absolute link; null when the origin is unset, so a send never fails for want of it. */
export const statusCallbackUrl = (): string | null => (readOptionalEnv("APP_URL") ? `${readAppUrl()}/api/webhooks/twilio/status` : null)

/** How long any call to Twilio may take before it is given up: a hung connection must not hold a function (and the queue behind it) until the platform kills it. */
export const TWILIO_TIMEOUT_MS = 10_000

/** One text through Twilio's REST API (basic auth, form body): no SDK. */
export const sendTextNow: TextSender = async ({ to, body }) => {
  // Practice mode (docs/PRACTICE_MODE.md): throws before anything reaches Twilio unless `to` is on the allow list.
  guardRecipient("text", to)
  const env = readTwilioEnv()
  if (!env) throw new SendRefusedError("Twilio is not configured")
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.accountSid}/Messages.json`, {
    method: "POST",
    headers: { authorization: `Basic ${Buffer.from(`${env.accountSid}:${env.authToken}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: to, From: env.from, Body: body, ...(statusCallbackUrl() ? { StatusCallback: statusCallbackUrl()! } : {}) }),
    // No answer in time is thrown as a plain error, never a refusal: the text may have gone, so the retry looks at Twilio before it sends (`alreadyAtTwilio`).
    signal: AbortSignal.timeout(TWILIO_TIMEOUT_MS),
  })
  const json = (await response.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number }
  if (isTwilioRejection(response.status, json)) throw new TwilioRejectedError(`${response.status}${json.code ? ` ${json.code}` : ""}`)
  // A 4xx is Twilio saying no: nothing was sent. Anything else (a 5xx, an answer with no sid) may have gone, and the retry looks before it sends.
  if (response.status >= 400 && response.status < 500) throw new SendRefusedError(`Twilio failed: ${json.message ?? response.status}`)
  if (!response.ok || !json.sid) throw new Error(`Twilio failed: ${json.message ?? response.status}`)
  return { id: json.sid }
}

/** Twilio's messages for one number since a moment, that carry the same words: what a retry asks before it sends, because Twilio documents no idempotency key for a text. */
export type TextFinder = (text: OutgoingText & { since: Date }) => Promise<{ id: string }[]>

const letters = (body: string) => body.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")
/** The same text: letters and digits only (Twilio may swap punctuation), and a trial account's opening words before ours do not count. */
export const sameWords = (sent: string, ours: string) => letters(sent).endsWith(letters(ours))

/** Our clock, the database's and Twilio's differ by seconds; a text made this long before the row still counts as its own. */
const CLOCK_SLACK_MS = 60_000

/** Reads the newest texts to a number (a GET on the message list, same basic auth as the send) and keeps ours with the same words since `since`, newest first. Throws when Twilio cannot say. */
export const findSentTexts: TextFinder = async ({ to, body, since }) => {
  guardRecipient("text", to)
  const env = readTwilioEnv()
  if (!env) throw new SendRefusedError("Twilio is not configured")
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.accountSid}/Messages.json?${new URLSearchParams({ To: to, PageSize: "100" })}`, {
    headers: { authorization: `Basic ${Buffer.from(`${env.accountSid}:${env.authToken}`).toString("base64")}` },
    signal: AbortSignal.timeout(TWILIO_TIMEOUT_MS),
  })
  const json = (await response.json().catch(() => ({}))) as { messages?: { sid: string; body?: string; date_created?: string; direction?: string }[]; message?: string }
  if (!response.ok || !json.messages) throw new Error(`Twilio failed: ${json.message ?? response.status}`)
  return json.messages
    .filter((m) => m.direction !== "inbound" && sameWords(m.body ?? "", body) && Date.parse(m.date_created ?? "") >= since.getTime() - CLOCK_SLACK_MS)
    .map((m) => ({ id: m.sid }))
}

export type TextStatusFetcher = (sid: string) => Promise<{ status: string; errorCode: string | null }>

/** What Twilio now says about one text it accepted (a GET on the message, same basic auth as the send): its status and, when it did not arrive, the error code. */
export const fetchTextStatus: TextStatusFetcher = async (sid) => {
  const env = readTwilioEnv()
  if (!env) throw new Error("Twilio is not configured")
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.accountSid}/Messages/${encodeURIComponent(sid)}.json`, {
    headers: { authorization: `Basic ${Buffer.from(`${env.accountSid}:${env.authToken}`).toString("base64")}` },
    signal: AbortSignal.timeout(TWILIO_TIMEOUT_MS),
  })
  const json = (await response.json().catch(() => ({}))) as { status?: string; error_code?: number | string | null; message?: string }
  if (!response.ok || !json.status) throw new Error(`Twilio failed: ${json.message ?? response.status}`)
  return { status: json.status, errorCode: json.error_code == null ? null : String(json.error_code) }
}

/** Twilio's `X-Twilio-Signature`: base64 HMAC-SHA1 of the full URL plus every form field, name then value, sorted by name. */
export function twilioSignature(url: string, params: Record<string, string>, authToken: string): string {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("")
  return createHmac("sha1", authToken).update(data).digest("base64")
}

export function validateTwilioSignature(url: string, params: Record<string, string>, signature: string | null, authToken: string): boolean {
  if (!signature) return false
  const given = Buffer.from(signature)
  const want = Buffer.from(twilioSignature(url, params, authToken))
  return given.length === want.length && timingSafeEqual(given, want)
}
