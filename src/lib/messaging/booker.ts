import "server-only"
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { renderEmail } from "@/emails/render"
import type { BookingConfirmationData, VisitFacts } from "@/emails/types"
import { recordEventSafe } from "@/lib/events/record"
import { enqueue } from "@/lib/queue"
import { loadCompany } from "@/lib/settings/server/company"
import { SMS_TEMPLATES } from "@/sms/texts"
import { currentConsent } from "./consent"
import { phoneForms } from "./conversations"
import { textsPaused } from "./paused"
import { isFirstText, savedTemplates } from "./saved"
import { defaultDeps, sendStaffMessage, wentOut, type SendDeps } from "./send"
import { TwilioRejectedError } from "./twilio"

/**
 * The confirmation for the person who booked, when the address is on file under a different email (the owner, Dec 23 2026). They are not the customer the visit belongs to, so nothing is written on that
 * customer's record: like a note to the office it is a `message` queue item with no `message_log` row. What became of it is a `message.sent` event on the JOB and the visit (staff only, `customer_id` empty, so it is
 * in no customer's story), with the booker's first name and the address it went to in `detail`. The words are the booking confirmation's and the date text's own, and they carry the booker's
 * first name, the service, the day and time and the address as typed. There is no link to the account or to the visit: the signed visit link opens the visit AS the customer on file (their name, change, cancel, photos).
 */
export interface BookerPayload extends Record<string, unknown> {
  booker: true
  channel: "email" | "sms"
  email: string
  phone: string | null
  data: BookingConfirmationData
}

export interface BookerRequest {
  organizationId: string
  visitId: string
  origin: string
  facts: VisitFacts
  /** the address as the booker typed it, with the town its ZIP names */
  address: string
  town: string
  contact: { firstName: string; email: string; phone: string | null }
  reach: "text" | "email" | "both"
  /** the number the customer on file is being texted this same booking at, if any: one phone is not told twice */
  alreadyTexted: string | null
}

export async function queueBookerConfirmation(db: Database, r: BookerRequest): Promise<void> {
  const { id, name, day, startTime, minutes, icsUrl, person } = r.facts
  const visit: VisitFacts = { id, name, day, startTime, who: null, ...(person ? { person } : {}), address: r.address, location: `${r.address}, ${r.town}`, icsUrl, ...(minutes ? { minutes } : {}) }
  const data: BookingConfirmationData = { origin: r.origin, firstName: r.contact.firstName, accountUrl: "", signInUrl: "", serviceName: name.toLowerCase(), visit }
  const payload = (channel: "email" | "sms"): BookerPayload => ({ booker: true, channel, email: r.contact.email, phone: r.contact.phone, data })
  const wantsText = r.reach !== "email" && Boolean(r.contact.phone)
  const wantsEmail = r.reach !== "text" || !wantsText
  if (wantsEmail) await enqueue(db, r.organizationId, "message", `booker:${r.visitId}:email`, payload("email"))
  // Beside the email a text that cannot go adds nothing, so it is left to the sender only when it is the one message (`sendBookerMessage` then sends the email instead).
  if (wantsText && r.contact.phone !== r.alreadyTexted) await enqueue(db, r.organizationId, "message", `booker:${r.visitId}:sms`, { ...payload("sms"), emailed: wantsEmail })
}

/** Whether this number answered STOP: any customer who holds it stopped, or the newest STOP or START it sent is a STOP. */
async function numberStopped(db: Database, organizationId: string, phone: string): Promise<boolean> {
  const holders = await db.select({ id: s.customer.id }).from(s.customer).where(and(eq(s.customer.organizationId, organizationId), inArray(s.customer.phone, phoneForms(phone))))
  for (const c of holders) if ((await currentConsent(db, c.id)).smsStopped) return true
  const [word] = await db
    .select({ keyword: s.inboundMessage.keyword })
    .from(s.inboundMessage)
    .where(and(eq(s.inboundMessage.organizationId, organizationId), inArray(s.inboundMessage.fromPhone, phoneForms(phone)), isNotNull(s.inboundMessage.keyword)))
    .orderBy(desc(s.inboundMessage.receivedAt))
    .limit(1)
  return word?.keyword === "stop"
}

/** What became of a booker's message, on the job's and the visit's story for the office. The id makes it one line however often the queue runs the item. Never breaks the send. */
async function recordOutcome(db: Database, organizationId: string, p: BookerPayload, channel: "email" | "sms", status: "sent" | "skipped" | "failed"): Promise<void> {
  const visitId = p.data.visit.id
  const [visit] = await db.select({ jobId: s.visit.jobId }).from(s.visit).where(and(eq(s.visit.id, visitId), eq(s.visit.organizationId, organizationId)))
  if (!visit) return
  await recordEventSafe(db, {
    id: `evt_booker_${visitId}_${channel}_${status}`, organizationId, about: "job", aboutId: visit.jobId, customerId: null, jobId: visit.jobId, visitId, kind: "message.sent", who: "system",
    detail: { message: channel === "email" ? "booking-confirmation" : "date-set", channel, status, name: p.data.firstName, ...(channel === "email" ? { email: p.email } : { phone: p.phone }) },
  })
}

/** Sends one of the booker's messages (the `message` queue handler): the same senders, once-only keys and practice mode as every other; a text that cannot go goes by email unless the email goes anyway. `final` is the queue's last try. */
export async function sendBookerMessage(db: Database, organizationId: string, p: BookerPayload, deps: SendDeps = defaultDeps, item?: { key: string; since?: Date; final?: boolean }): Promise<void> {
  const company = await loadCompany(db, organizationId)
  const tell = async (channel: "email" | "sms", send: () => Promise<boolean>) => {
    try {
      await recordOutcome(db, organizationId, p, channel, (await send()) ? "sent" : "skipped")
    } catch (error) {
      if (item?.final && !(error instanceof TwilioRejectedError)) await recordOutcome(db, organizationId, p, channel, "failed")
      throw error
    }
  }
  const byEmail = async () => {
    const rendered = renderEmail("booking-confirmation", { ...p.data }, undefined, company)!
    await tell("email", () => wentOut(deps.email({ to: p.email, subject: rendered.subject, text: rendered.text, html: rendered.html, ...(item ? { idempotencyKey: `message-${item.key}` } : {}) })))
  }
  if (p.channel === "email") return byEmail()
  const instead = async () => { if (!p.emailed) await byEmail() }
  if (!p.phone || textsPaused() || !deps.smsConfigured() || (await numberStopped(db, organizationId, p.phone))) return instead()
  const to = p.phone
  const body = SMS_TEMPLATES["date-set"](p.data, { optOut: await isFirstText(db, organizationId, to), templates: await savedTemplates(db, organizationId), company })
  try {
    await tell("sms", () => sendStaffMessage({ kind: "", to, data: {}, channel: "sms", body }, deps, item))
  } catch (error) {
    if (!(error instanceof TwilioRejectedError)) throw error
    await instead()
  }
}
