import "server-only"
import { and, eq, inArray, isNotNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { renderEmail } from "@/emails/render"
import { OPT_OUT, SMS_TEMPLATES, TEXT_ONLY_KINDS, type SmsKind } from "@/sms/texts"
import { openText } from "@/sms/opening"
import { typedBy } from "./texter"
import { enqueue } from "@/lib/queue"
import { readAppUrl } from "@/lib/env"
import { normalizePhone } from "@/lib/format/contact"
import { currentConsent, mayMessage } from "./consent"
import { PAUSED_NO_EMAIL, textsPaused } from "./paused"
import { isFirstText, savedTemplates } from "./saved"
import { shortenLinks } from "./short-link"
import { emailBookPath } from "@/lib/booking/server/book-links"
import { loadCompany } from "@/lib/settings/server/company"

export type MessageKind = "purchase-confirmation" | "booking-confirmation" | "date-set" | "date-moved" | "day-before" | "date-confirm" | "on-the-way" | "receipt" | "refund" | "card-failed" | "card-expiring" | "cancelled" | "visit-cancelled" | "visit-cancelled-by-us" | "note" | "invoice" | "invoice-reminder" | "quote" | "quote-reminder" | "quote-approved"

/** The kinds that go by text: one channel each, the customer's mobile, and by email instead when there is none or texts are off. */
const BY_TEXT = new Set<string>(Object.keys(SMS_TEMPLATES))

export interface MessageRequest {
  organizationId: string
  customerId: string
  visitId?: string | null
  kind: MessageKind
  /** with `kind` and the customer, makes the row unique: a repeat of the same event adds nothing */
  key: string
  /** the template's arguments (see `src/emails/types.ts`); stored on the row so the HTML is built when it is sent */
  data: Record<string, unknown>
}

/**
 * The channel a kind of message would go by for this customer, or null when it cannot reach them: a text kind goes to the
 * mobile unless there is none or the customer sent STOP, then by email; a customer with neither gets nothing. While `TEXTS_PAUSED` is on
 * every text kind goes by email or nowhere. A customer whose `contact_by` is email gets a kind that has an email form by email, never by text
 * (no stored answer, text or both: as before). The one rule
 * `queueMessage` sends by and `invoices.send` checks before it writes an invoice.
 */
export async function messageChannel(db: Database, customer: Pick<typeof s.customer.$inferSelect, "id" | "phone" | "email"> & { contactBy?: "text" | "email" | "both" | null }, kind: string): Promise<"sms" | "email" | null> {
  const consent = await currentConsent(db, customer.id)
  const hasPhone = Boolean(customer.phone)
  // Contact by email (the customer's own answer, or the office's on their page): a message that has an email form never goes by text. It is the
  // rule only while an email is on file: with none, the answer cannot be kept and the message goes as it would with no answer stored (a text), so the customer is still reached. A text with no email form (on my way) still goes by text.
  if (customer.contactBy === "email" && customer.email && BY_TEXT.has(kind) && !TEXT_ONLY_KINDS.includes(kind) && !textsPaused()) return customer.email && mayMessage(consent, kind, "email", hasPhone) ? "email" : null
  // Texts are paused (Twilio error 30034): a text kind goes by email when the customer has one and may get it, else nowhere.
  if (BY_TEXT.has(kind) && textsPaused()) return customer.email && mayMessage(consent, kind, "email", hasPhone) ? "email" : null
  if (BY_TEXT.has(kind) && customer.phone && mayMessage(consent, kind, "sms", hasPhone)) return "sms"
  if (customer.email && !TEXT_ONLY_KINDS.includes(kind) && mayMessage(consent, kind, "email", hasPhone)) return "email"
  return null
}

/**
 * Records one message for a customer on the channel its kind uses, through the consent gate, and queues the send. A text kind
 * goes to the customer's mobile; with no mobile, or after a STOP, the same message goes by email. Returns whether a row was added.
 */
export async function queueMessage(db: Database, req: MessageRequest): Promise<boolean> {
  const [customer] = await db.select().from(s.customer).where(eq(s.customer.id, req.customerId))
  if (!customer || customer.organizationId !== req.organizationId) return false
  const channel = await messageChannel(db, customer, req.kind)
  const common = { organizationId: req.organizationId, customerId: customer.id, visitId: req.visitId ?? null, kind: req.kind, key: req.key, data: req.data, status: "queued" as const }

  let values: typeof s.messageLog.$inferInsert | null = null
  if (channel === "sms") {
    const optOut = await isFirstText(db, req.organizationId, customer.phone!)
    const words = textBody(req, optOut, await savedTemplates(db, req.organizationId), await loadCompany(db, req.organizationId))
    // The text carries short links; `data` keeps the long ones, which the same message by email uses (`emailInstead`).
    values = { ...common, channel: "sms", to: customer.phone!, subject: null, body: await shortenLinks(db, req.organizationId, typeof req.data.origin === "string" ? req.data.origin : readAppUrl(), words) }
  } else if (channel === "email") {
    const noTwin = TEXT_ONLY_KINDS.includes(req.kind)
    // A text with no email twin (on my way) goes as a plain email of the text's own words while texts are paused.
    const company = await loadCompany(db, req.organizationId)
    const data = noTwin ? { origin: readAppUrl(), firstName: customer.firstName, plainBody: textBody(req, false, await savedTemplates(db, req.organizationId), company) } : req.data
    const rendered = renderEmail(req.kind, data, await savedTemplates(db, req.organizationId), company, emailBookPath())
    if (!rendered) throw new Error(`No email template for ${req.kind}`)
    values = { ...common, data, channel: "email", to: customer.email!, subject: rendered.subject, body: rendered.text }
  } else if (BY_TEXT.has(req.kind) && textsPaused()) {
    // Paused and nobody to email: kept as a row that was never sent, with the reason, so the admin shows it. Nothing is queued.
    await db.insert(s.messageLog).values({ ...common, channel: customer.phone ? "sms" : "email", to: customer.phone ?? customer.email ?? "none", subject: null, body: textBody(req, false, await savedTemplates(db, req.organizationId), await loadCompany(db, req.organizationId)), status: "skipped", error: PAUSED_NO_EMAIL }).onConflictDoNothing()
    return false
  }
  if (!values) return false
  const [added] = await db.insert(s.messageLog).values(values).onConflictDoNothing().returning({ id: s.messageLog.id })
  if (!added) return false
  await enqueue(db, req.organizationId, "message", added.id, { messageId: added.id })
  return true
}

/** The words of the text a request would have sent. */
const textBody = (req: MessageRequest, optOut: boolean, templates: Awaited<ReturnType<typeof savedTemplates>>, company?: Awaited<ReturnType<typeof loadCompany>>) => SMS_TEMPLATES[req.kind as SmsKind](req.data as never, { optOut, templates, company })

export type StaffKind = "admin-alert" | "not-closed-crew"

/**
 * A note to the office: one `message` queue item per active owner or admin with an email (the `person` table; a tech never
 * gets one), sent as the kind's email with no `message_log` row (it is not a customer message and needs no consent). `key`
 * makes it once per event and person.
 */
export async function queueStaffMessage(db: Database, organizationId: string, kind: StaffKind, key: string, data: Record<string, unknown>): Promise<number> {
  const staff = await db
    .select({ email: s.person.email })
    .from(s.person)
    // Owner and admin run the office, so they hear about passes, charges and unclosed days (and the crew summary, which goes to the same two roles); a tech hears nothing from the office yet.
    .where(and(eq(s.person.organizationId, organizationId), inArray(s.person.role, ["owner", "admin"]), isNotNull(s.person.email), eq(s.person.active, true)))
  let queued = 0
  for (const p of staff) {
    if (!p.email) continue
    if (await enqueue(db, organizationId, "message", `${kind}:${key}:${p.email}`, { staff: true, kind, to: p.email, data })) queued++
  }
  return queued
}

/** The same kind of note to ONE person who works here (the answer to their time off request). `key` makes it once per event. */
export async function queueStaffNote(db: Database, organizationId: string, to: string, key: string, data: Record<string, unknown>): Promise<void> {
  await enqueue(db, organizationId, "message", `admin-alert:${key}:${to}`, { staff: true, kind: "admin-alert", to, data })
}

/**
 * A text to the office: one `message` queue item per active owner or admin with a mobile number (a tech hears nothing), sent through the same sender as a customer's
 * text but with no `message_log` row and no opt-out line (it is a note to staff, not a customer message). `key` makes it once per event and person. Nothing is queued for
 * a person with no number, and the sender skips it quietly while no text sender is set up, so the Home row and the email remain the record.
 */
export async function queueStaffText(db: Database, organizationId: string, key: string, body: string): Promise<number> {
  const staff = await db
    .select({ phone: s.person.phone })
    .from(s.person)
    .where(and(eq(s.person.organizationId, organizationId), inArray(s.person.role, ["owner", "admin"]), isNotNull(s.person.phone), eq(s.person.active, true)))
  let queued = 0
  for (const p of staff) {
    const to = normalizePhone(p.phone)
    if (!to) continue
    if (await enqueue(db, organizationId, "message", `staff-text:${key}:${to}`, { staff: true, channel: "sms", to, body })) queued++
  }
  return queued
}

export const NOTE_MAX = 320

/**
 * A one-off text from the office: free text, transactional, to the customer's mobile only (never by email), through the same
 * consent check as every text. Answers why it was refused instead of falling back to email.
 */
export async function queueNote(db: Database, req: { organizationId: string; customerId: string; visitId?: string | null; text: string; key: string; sentBy?: string | null; /** the name the text opens with; left out, the person who typed it (`sentBy`) */ from?: string | null }): Promise<{ ok: true; id: string; channel?: "sms" | "email" } | { ok: false; reason: "no-phone" | "stopped" | "no-customer" | "paused-no-email" }> {
  const [customer] = await db.select().from(s.customer).where(eq(s.customer.id, req.customerId))
  if (!customer || customer.organizationId !== req.organizationId) return { ok: false, reason: "no-customer" }
  const consent = await currentConsent(db, customer.id)
  const company = await loadCompany(db, req.organizationId)
  const person = req.from === undefined ? await typedBy(db, req.organizationId, req.sentBy) : req.from
  // Texts are paused: the office's text goes by email, in the text's own words, or is refused when the customer has no email.
  if (textsPaused()) {
    if (!customer.email || !mayMessage(consent, "note", "email", Boolean(customer.phone))) return { ok: false, reason: "paused-no-email" }
    const words = openText(req.text.trim(), company, person)
    const data = { origin: readAppUrl(), firstName: customer.firstName, plainBody: words }
    const rendered = renderEmail("note", data, undefined, company)!
    const [sent] = await db
      .insert(s.messageLog)
      .values({ organizationId: req.organizationId, customerId: customer.id, visitId: req.visitId ?? null, channel: "email", kind: "note", key: req.key, to: customer.email, subject: rendered.subject, body: rendered.text, data, status: "queued", sentBy: req.sentBy ?? null })
      .returning({ id: s.messageLog.id })
    await enqueue(db, req.organizationId, "message", sent!.id, { messageId: sent!.id })
    return { ok: true, id: sent!.id, channel: "email" }
  }
  if (!customer.phone) return { ok: false, reason: "no-phone" }
  if (!mayMessage(consent, "note", "sms", true)) return { ok: false, reason: "stopped" }
  const text = await shortenLinks(db, req.organizationId, readAppUrl(), req.text.trim())
  const body = `${openText(text, company, person)}${(await isFirstText(db, req.organizationId, customer.phone)) ? ` ${OPT_OUT}` : ""}`
  const [added] = await db
    .insert(s.messageLog)
    .values({ organizationId: req.organizationId, customerId: customer.id, visitId: req.visitId ?? null, channel: "sms", kind: "note", key: req.key, to: customer.phone, subject: null, body, data: null, status: "queued", sentBy: req.sentBy ?? null })
    .returning({ id: s.messageLog.id })
  await enqueue(db, req.organizationId, "message", added!.id, { messageId: added!.id })
  return { ok: true, id: added!.id }
}
