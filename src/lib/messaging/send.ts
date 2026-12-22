import "server-only"
import { eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { renderEmail } from "@/emails/render"
import { emailBookPath } from "@/lib/booking/server/book-links"
import { loadCompany } from "@/lib/settings/server/company"
import { TEXT_ONLY_KINDS } from "@/sms/texts"
import { enqueue, MAX_ATTEMPTS } from "@/lib/queue"
import { currentConsent, mayMessage, MARKETING_KINDS, RETIRED_KINDS } from "./consent"
import { PAUSED_NO_EMAIL, textsPaused } from "./paused"
import { savedTemplates } from "./saved"
import { CONTACT_NOBODY_REASON, isContactBlocked } from "@/lib/contact-nobody"
import { sendEmailLogged, type LoggedEmailSender } from "./resend"
import { unsubscribePostUrl, unsubscribeUrl } from "./tokens"
import { recordTwilioHealth } from "./health"
import { reportForMessage } from "@/lib/checklist/server/report-message"
import { readTwilioEnv, sendTextNow, TwilioRejectedError, type TextSender } from "./twilio"

export type MessageRow = typeof s.messageLog.$inferSelect

export interface SendDeps {
  email: LoggedEmailSender
  sms: TextSender
  /** whether a text can go at all; false until Twilio's registration is done */
  smsConfigured: () => boolean
}

export const defaultDeps: SendDeps = { email: sendEmailLogged, sms: sendTextNow, smsConfigured: () => readTwilioEnv() !== null }

export type SendOutcome = "sent" | "skipped" | "gone"

const skip = (db: Database, row: MessageRow, reason: string) =>
  db.update(s.messageLog).set({ status: "skipped", error: reason, updatedAt: new Date() }).where(eq(s.messageLog.id, row.id))

/**
 * What a marketing email adds when it goes out: the signed Unsubscribe link for the footer (built here from the customer's id, so a row queued without one still gets it) and the two headers
 * Gmail and Yahoo ask of a bulk sender (RFC 8058 one-click: `List-Unsubscribe` with an https address the mail provider can POST to, and `List-Unsubscribe-Post`). Nothing for any other kind,
 * and nothing when the row carries no origin to build the address from.
 */
export function marketingExtras(kind: string, data: Record<string, unknown> | null, customerId: string): { data: Record<string, unknown> | null; headers?: Record<string, string> } {
  const origin = data && typeof data.origin === "string" ? data.origin : null
  if (!(MARKETING_KINDS as readonly string[]).includes(kind) || !data || !origin) return { data }
  return {
    data: { ...data, unsubscribeUrl: unsubscribeUrl(origin, customerId) },
    headers: { "List-Unsubscribe": `<${unsubscribePostUrl(origin, customerId)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  }
}

/** A text that cannot go becomes the same message by email, once: key `<key>~email`, so a replay adds nothing. */
async function emailInstead(db: Database, row: MessageRow, customer: typeof s.customer.$inferSelect): Promise<void> {
  if (!customer.email || row.kind === "note" || TEXT_ONLY_KINDS.includes(row.kind)) return
  const rendered = renderEmail(row.kind, row.data, await savedTemplates(db, row.organizationId), await loadCompany(db, row.organizationId), emailBookPath())
  const added = await db
    .insert(s.messageLog)
    .values({ organizationId: row.organizationId, customerId: row.customerId, visitId: row.visitId, channel: "email", kind: row.kind, key: `${row.key}~email`, to: customer.email, subject: rendered?.subject ?? row.subject ?? "A message from Trailhead", body: row.body, data: row.data, status: "queued" })
    .onConflictDoNothing()
    .returning({ id: s.messageLog.id })
  if (added[0]) await enqueue(db, row.organizationId, "message", added[0].id, { messageId: added[0].id })
}

/**
 * Sends one `message_log` row: through Resend for email or Twilio for sms, checked once more against the customer's consent.
 * Stores the provider id on success. A provider error is stored on the row and thrown so the queue retries; `final` marks
 * the row `failed` on the last attempt. A text with no Twilio sender is `skipped` with reason `no-sms-sender`, and one Twilio rejects (401, 403, error 20003) with `sms-sender-rejected`; both go by email, and the last attempt's state is kept as the `twilio` health.
 */
export async function sendMessageRow(db: Database, messageId: string, opts: { deps?: SendDeps; final?: boolean; now?: Date } = {}): Promise<SendOutcome> {
  const deps = opts.deps ?? defaultDeps
  const now = opts.now ?? new Date()
  const [row] = await db.select().from(s.messageLog).where(eq(s.messageLog.id, messageId))
  if (!row || row.status !== "queued") return "gone"
  // A message the app no longer sends, still waiting from before it was retired: kept as not sent, and nothing goes in its place.
  if ((RETIRED_KINDS as readonly string[]).includes(row.kind)) { await skip(db, row, "retired"); return "skipped" }
  const [customer] = await db.select().from(s.customer).where(eq(s.customer.id, row.customerId))
  if (!customer) { await skip(db, row, "no-customer"); return "skipped" }

  const consent = await currentConsent(db, customer.id)
  if (!mayMessage(consent, row.kind, row.channel, Boolean(customer.phone))) {
    await skip(db, row, "no-consent")
    if (row.channel === "sms" && !consent.smsStopped) await emailInstead(db, row, customer)
    return "skipped"
  }
  // A text queued before texts were paused never reaches Twilio: it is kept as not sent and the same message goes by email.
  if (row.channel === "sms" && textsPaused()) {
    await skip(db, row, customer.email ? "texts paused" : PAUSED_NO_EMAIL)
    await emailInstead(db, row, customer)
    return "skipped"
  }
  if (row.channel === "sms" && !deps.smsConfigured()) {
    await skip(db, row, "no-sms-sender")
    await recordTwilioHealth(db, row.organizationId, "not-set", now)
    await emailInstead(db, row, customer)
    return "skipped"
  }

  try {
    let providerId: string | null
    if (row.channel === "sms") providerId = (await deps.sms({ to: row.to, body: row.body })).id
    else {
      const extras = marketingExtras(row.kind, row.data, customer.id)
      // "What we did" on the receipt and invoice emails, read now (`reportForMessage`); a row whose data already carries one keeps it, and a report that cannot be read never holds the email up
      const report = extras.data && !extras.data.report ? await reportForMessage(db, row).catch(() => null) : null
      if (report) extras.data = { ...extras.data, report }
      const rendered = renderEmail(row.kind, extras.data, await savedTemplates(db, row.organizationId), await loadCompany(db, row.organizationId), emailBookPath())
      providerId = (await deps.email({ to: row.to, subject: rendered?.subject ?? row.subject ?? "A message from Trailhead", text: rendered?.text ?? row.body, html: rendered?.html, ...(extras.headers ? { headers: extras.headers } : {}) })).id
    }
    if (row.channel === "sms") await recordTwilioHealth(db, row.organizationId, "ok", now)
    await db.update(s.messageLog).set({ status: "sent", providerId, error: null, sentAt: now, updatedAt: now }).where(eq(s.messageLog.id, row.id))
    return "sent"
  } catch (error) {
    // Practice mode (docs/PRACTICE_MODE.md): the guard in the sender stopped it before the provider. Kept as not sent, with the reason, and no email takes its place.
    if (isContactBlocked(error)) {
      await skip(db, row, CONTACT_NOBODY_REASON)
      return "skipped"
    }
    // Twilio refusing the account is a setup problem, not a blip: skip the text, send the same message by email, say why once.
    if (row.channel === "sms" && error instanceof TwilioRejectedError) {
      console.warn("Twilio rejected the account credentials (401 or error 20003). Texts go by email until TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are fixed in Vercel.")
      await skip(db, row, "sms-sender-rejected")
      await recordTwilioHealth(db, row.organizationId, "rejected", now)
      await emailInstead(db, row, customer)
      return "skipped"
    }
    const message = error instanceof Error ? error.message : String(error)
    await db.update(s.messageLog).set({ status: opts.final ? "failed" : "queued", error: message.slice(0, 500), updatedAt: now }).where(eq(s.messageLog.id, row.id))
    throw error
  }
}

/** Sends a staff note (see `queueStaffMessage`): rendered from its kind and data, straight through the email sender. */
export async function sendStaffMessage(payload: { kind: string; to: string; data: Record<string, unknown>; channel?: "sms"; body?: string }, deps: SendDeps = defaultDeps): Promise<void> {
  // A text to the office (`queueStaffText`): straight through the text sender, skipped quietly while none is set up (the Home row and the email remain).
  if (payload.channel === "sms") {
    if (deps.smsConfigured()) await deps.sms({ to: payload.to, body: payload.body ?? "" }).catch((error: unknown) => { if (!isContactBlocked(error)) throw error })
    return
  }
  const rendered = renderEmail(payload.kind, payload.data)
  if (!rendered) throw new Error(`No email template for ${payload.kind}`)
  await deps.email({ to: payload.to, subject: rendered.subject, text: rendered.text, html: rendered.html }).catch((error: unknown) => { if (!isContactBlocked(error)) throw error })
}

export { MAX_ATTEMPTS }
