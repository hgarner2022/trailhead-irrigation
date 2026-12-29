import "server-only"
import { and, eq, inArray, isNull, notInArray } from "drizzle-orm"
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
import { mountainDayOf } from "@/lib/portal/change-day"
import { SendRefusedError } from "./refused"
import { findSentTexts, readTwilioEnv, sendTextNow, TwilioRejectedError, type TextFinder, type TextSender } from "./twilio"

export type MessageRow = typeof s.messageLog.$inferSelect

export interface SendDeps {
  email: LoggedEmailSender
  sms: TextSender
  /** the texts Twilio already has with these words: asked before a text whose first try has no known end is sent again */
  findTexts: TextFinder
  /** whether a text can go at all; false until Twilio's registration is done */
  smsConfigured: () => boolean
}

export const defaultDeps: SendDeps = { email: sendEmailLogged, sms: sendTextNow, findTexts: findSentTexts, smsConfigured: () => readTwilioEnv() !== null }

export type SendOutcome = "sent" | "skipped" | "gone"

const skip = (db: Database, row: MessageRow, reason: string) =>
  db.update(s.messageLog).set({ status: "skipped", error: reason, sentAt: null, updatedAt: new Date() }).where(eq(s.messageLog.id, row.id))

/** The messages that say when a visit is, counted from the day they were meant to go: late, they say something false ("tomorrow" on the visit's own morning). */
const DAY_TIMED_KINDS: readonly string[] = ["day-before", "date-confirm"]
/** Why such a row was not sent. */
export const STALE_REASON = "stale"

/**
 * Whether a day-before or reminder row no longer says something true, read from the visit as it stands now: the visit is gone, is no longer scheduled, was moved off the day the row was
 * queued for (`data.visit.day`), or that day is today or earlier in Mountain time (a retry that comes round on the visit's own morning). Only those; anything unclear is sent.
 */
async function isStale(db: Database, row: MessageRow, now: Date): Promise<boolean> {
  if (!DAY_TIMED_KINDS.includes(row.kind) || !row.visitId) return false
  const [visit] = await db.select({ status: s.visit.status, day: s.visit.scheduledOn }).from(s.visit).where(eq(s.visit.id, row.visitId))
  if (!visit || visit.status !== "scheduled" || !visit.day) return true
  const queuedFor = (row.data as { visit?: { day?: unknown } } | null)?.visit?.day
  if (typeof queuedFor === "string" && queuedFor !== visit.day) return true
  return visit.day <= mountainDayOf(now)
}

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

/**
 * Whether the customer already has this visit's day in an email, so a day text that cannot go adds none: the booking confirmation of the same visit on the same day, or the Season Pass confirmation that names it.
 * One that failed or was skipped told nobody anything.
 */
async function dayAlreadyEmailed(db: Database, row: MessageRow): Promise<boolean> {
  const day = (row.data as { visit?: { day?: string } } | null)?.visit?.day
  if (row.kind !== "date-set" || !row.visitId || !day) return false
  const sent = await db
    .select({ data: s.messageLog.data })
    .from(s.messageLog)
    .where(and(eq(s.messageLog.organizationId, row.organizationId), eq(s.messageLog.customerId, row.customerId), eq(s.messageLog.channel, "email"), inArray(s.messageLog.kind, ["booking-confirmation", "purchase-confirmation"]), inArray(s.messageLog.status, ["queued", "sent", "delivered"])))
  return sent.some(({ data }) => {
    const d = data as { visit?: { id?: string; day?: string }; visits?: { visit?: { id?: string; day?: string } | null }[] } | null
    return [d?.visit, ...(d?.visits ?? []).map((v) => v.visit)].some((v) => v?.id === row.visitId && v?.day === day)
  })
}

/** A text that cannot go becomes the same message by email, once: key `<key>~email`, so a replay adds nothing. */
async function emailInstead(db: Database, row: MessageRow, customer: typeof s.customer.$inferSelect): Promise<void> {
  if (!customer.email || row.kind === "note" || TEXT_ONLY_KINDS.includes(row.kind)) return
  if (await dayAlreadyEmailed(db, row)) return
  const rendered = renderEmail(row.kind, row.data, await savedTemplates(db, row.organizationId), await loadCompany(db, row.organizationId), emailBookPath())
  const added = await db
    .insert(s.messageLog)
    .values({ organizationId: row.organizationId, customerId: row.customerId, visitId: row.visitId, channel: "email", kind: row.kind, key: `${row.key}~email`, to: customer.email, subject: rendered?.subject ?? row.subject ?? "A message from Trailhead", body: row.body, data: row.data, status: "queued" })
    .onConflictDoNothing()
    .returning({ id: s.messageLog.id })
  if (added[0]) await enqueue(db, row.organizationId, "message", added[0].id, { messageId: added[0].id })
}

/** Resend forgets an idempotency key after 24 hours. */
const EMAIL_KEY_HOURS = 24
/** Resend's key for a message: the same on every try of the same row. */
const sendKey = (id: string) => `message-${id}`

/**
 * Takes the row for one send, before anything leaves: `sent_at` is set while the row is still `queued`, which reads "handed to the provider at, no answer kept yet". A row somebody else took in the meantime answers false.
 * An email keeps the time of its first try, because Resend's key counts from there.
 */
async function takeForSending(db: Database, row: MessageRow, now: Date): Promise<boolean> {
  const taken = await db
    .update(s.messageLog)
    .set({ sentAt: row.channel === "email" ? (row.sentAt ?? now) : now, updatedAt: now })
    .where(and(eq(s.messageLog.id, row.id), eq(s.messageLog.status, "queued"), row.sentAt ? eq(s.messageLog.sentAt, row.sentAt) : isNull(s.messageLog.sentAt)))
    .returning({ id: s.messageLog.id })
  return taken.length > 0
}

/** The provider has the message: written down, and again when the database blinks. When it still fails the row stays taken, so the retry looks before it sends. */
async function markSent(db: Database, row: MessageRow, providerId: string | null, now: Date): Promise<void> {
  for (let tries = 3; ; tries--) {
    try {
      await db.update(s.messageLog).set({ status: "sent", providerId, error: null, sentAt: now, updatedAt: now }).where(eq(s.messageLog.id, row.id))
      return
    } catch (error) {
      if (tries <= 1) throw error
      await new Promise((done) => setTimeout(done, 200))
    }
  }
}

/** The Twilio id of this row's own text when an earlier try did reach Twilio, else null. A text another row already holds is not this one's. */
async function alreadyAtTwilio(db: Database, row: MessageRow, deps: SendDeps): Promise<string | null> {
  const found = (await deps.findTexts({ to: row.to, body: row.body, since: row.createdAt })).map((t) => t.id)
  if (!found.length) return null
  const others = await db.select({ id: s.messageLog.providerId }).from(s.messageLog).where(and(inArray(s.messageLog.providerId, found), notInArray(s.messageLog.id, [row.id])))
  return found.find((id) => !others.some((o) => o.id === id)) ?? null
}

/**
 * Sends one `message_log` row: through Resend for email or Twilio for sms, checked once more against the customer's consent.
 * Goes once: the row is taken before the send (`takeForSending`), an email carries its own idempotency key, and a text whose earlier try has no known end is looked up at Twilio first; what cannot be
 * confirmed is not sent again but fails, and Home shows the task.
 * Stores the provider id on success. A provider error is stored on the row and thrown so the queue retries; `final` marks
 * the row `failed` on the last attempt. A day-before text or a reminder whose visit has moved, is no longer scheduled, or whose day has come is `skipped` with reason `stale`. A text with no Twilio sender is `skipped` with reason `no-sms-sender`, and one Twilio rejects (401, 403, error 20003) with `sms-sender-rejected`; both go by email, and the last attempt's state is kept as the `twilio` health.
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

  const fail = async (error: unknown, neverLeft = false): Promise<never> => {
    const message = error instanceof Error ? error.message : String(error)
    await db.update(s.messageLog).set({ status: opts.final ? "failed" : "queued", error: message.slice(0, 500), ...(neverLeft ? { sentAt: null } : {}), updatedAt: now }).where(eq(s.messageLog.id, row.id))
    throw error
  }

  // An earlier try of this text has no known end: Twilio says whether it has it, before anything else is decided (a skip would send the same words by email).
  if (row.channel === "sms" && row.sentAt && deps.smsConfigured()) {
    const earlier = await alreadyAtTwilio(db, row, deps).catch((error: unknown) => (isContactBlocked(error) ? null : fail(error)))
    if (earlier) {
      await markSent(db, row, earlier, now)
      return "sent"
    }
  }

  // A day-before text or a reminder that comes round late (a retry after the provider failed, a visit moved or canceled meanwhile): kept as not sent, and nothing goes in its place.
  if (await isStale(db, row, now)) { await skip(db, row, STALE_REASON); return "skipped" }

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

  let providerId: string | null
  try {
    if (row.channel === "sms") {
      if (!(await takeForSending(db, row, now))) return "gone"
      providerId = (await deps.sms({ to: row.to, body: row.body })).id
    } else {
      if (row.sentAt && now.getTime() - row.sentAt.getTime() >= EMAIL_KEY_HOURS * 3_600_000) throw new Error(row.error ?? "no error recorded")
      const extras = marketingExtras(row.kind, row.data, customer.id)
      // "What we did" on the receipt and invoice emails, read now (`reportForMessage`); a row whose data already carries one keeps it, and a report that cannot be read never holds the email up
      const report = extras.data && !extras.data.report ? await reportForMessage(db, row).catch(() => null) : null
      if (report) extras.data = { ...extras.data, report }
      const company = await loadCompany(db, row.organizationId)
      const rendered = renderEmail(row.kind, extras.data, await savedTemplates(db, row.organizationId), company, emailBookPath())
      if (!(await takeForSending(db, row, now))) return "gone"
      providerId = (await deps.email({ fromName: company.name, to: row.to, subject: rendered?.subject ?? row.subject ?? "A message from Trailhead", text: rendered?.text ?? row.body, html: rendered?.html, idempotencyKey: sendKey(row.id), ...(extras.headers ? { headers: extras.headers } : {}) })).id
    }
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
    // Refused by the provider: this try sent nothing. For a text the earlier tries were just looked up; an email's earlier try stays in doubt (a rate limit says nothing about it).
    return fail(error, error instanceof SendRefusedError && (row.channel === "sms" || !row.sentAt))
  }
  await markSent(db, row, providerId, now)
  // A note about the account's health; the text has gone whatever happens to it.
  if (row.channel === "sms") await recordTwilioHealth(db, row.organizationId, "ok", now).catch((error: unknown) => console.error(`Twilio health was not recorded: ${error instanceof Error ? error.message : String(error)}`))
  return "sent"
}

/**
 * Sends a staff note (see `queueStaffMessage`): rendered from its kind and data, straight through the email sender. It has no row of its own, so `item` says which queue item it is: `key` is the email's idempotency key, and
 * `since` (given from the second try on) makes a text look at Twilio before it goes again.
 */
export async function sendStaffMessage(payload: { kind: string; to: string; data: Record<string, unknown>; channel?: "sms"; body?: string }, deps: SendDeps = defaultDeps, item?: { key: string; since?: Date }): Promise<boolean> {
  // A text to the office (`queueStaffText`): straight through the text sender, skipped quietly while none is set up (the Home row and the email remain).
  if (payload.channel === "sms") {
    if (!deps.smsConfigured()) return false
    const text = { to: payload.to, body: payload.body ?? "" }
    const send = async () => { if (!item?.since || !(await deps.findTexts({ ...text, since: item.since })).length) await deps.sms(text) }
    return wentOut(send())
  }
  const rendered = renderEmail(payload.kind, payload.data)
  if (!rendered) throw new Error(`No email template for ${payload.kind}`)
  return wentOut(deps.email({ to: payload.to, subject: rendered.subject, text: rendered.text, html: rendered.html, ...(item ? { idempotencyKey: sendKey(item.key) } : {}) }))
}

/** Whether a send reached the provider: false when practice mode held it back; every other failure is thrown on. */
export const wentOut = (sending: Promise<unknown>): Promise<boolean> => sending.then(() => true, (error: unknown) => { if (isContactBlocked(error)) return false; throw error })

export { MAX_ATTEMPTS }
