import "server-only"
import { randomUUID } from "node:crypto"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { readAppUrl } from "@/lib/env"
import { baseData, loadVisitFacts } from "@/lib/messaging/data"
import { currentConsent, mayMessage } from "@/lib/messaging/consent"
import { textsPaused } from "@/lib/messaging/paused"
import { NOTE_MAX, messageChannel, queueNote } from "@/lib/messaging/queue"
import { isFirstText, savedTemplates } from "@/lib/messaging/saved"
import { shortenLinks } from "@/lib/messaging/short-link"
import { dayBeforeIfRunPassed } from "@/lib/messaging/day-before"
import { queueDateMessage } from "@/lib/scheduling/server/notify"
import { renderEmail } from "@/emails/render"
import { loadCompany } from "@/lib/settings/server/company"
import { withoutOpening } from "@/sms/opening"
import { dateMovedText } from "@/sms/texts"
import { visitName } from "@/lib/events/names"
import { recordEvent, whoOf } from "@/lib/events/record"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Id, idInput } from "../shared"
import { loadVisit } from "./queries"

// Notify the customer of a move (docs/plans/2026-11-25-scheduler-design.md decision D5 and 7.8): a move texts no one on its own, and the toast's Notify the customer opens the message already written,
// the existing date-moved words filled for this visit with its new day, the exact time when one was chosen and the signed one-visit link. The person may edit it, then Send. The same words and the
// same link go from the Move dialog's "Move and text the customer". Both calls follow the queue, the consent gate (STOP), TEXTS_PAUSED, the first-text opt-out line and the 160/320 rule.

const PreviewOut = z.object({
  channel: z.enum(["sms", "email"]).nullable().describe("How the customer would be told: a text to the mobile, or an email when there is no phone number (or texts are paused); null when they cannot be reached."),
  text: z.string().describe("The ready-written words, with the new day, the time when one was chosen and the visit's link. Without the opening (\"Hey, this is Ryan with Trailhead Lawn & Irrigation.\", or \"Hello from ...\" when nobody is on the visit) and the opt-out line, which are added when it is sent."),
  subject: z.string().nullable().describe("An email's subject line."),
  editable: z.boolean().describe("The words of a text may be edited before Send; an email goes as written."),
  optOut: z.boolean().describe("The first text this number gets ends with \"Reply STOP to opt out.\""),
  reason: z.string().nullable().describe("Why the customer cannot be told, in plain words."),
})

async function loadMoved(ctx: Ctx, id: string) {
  const { visit } = await loadVisit(ctx, id)
  if (visit.status !== "scheduled" || !visit.scheduledOn) throw new ApiError("unprocessable", "Only a scheduled visit has a new day to tell the customer")
  const [customer] = await ctx.db.select().from(s.customer).where(and(eq(s.customer.id, visit.customerId), eq(s.customer.organizationId, ctx.organizationId)))
  if (!customer) throw notFound("Customer")
  return { visit, customer, day: visit.scheduledOn }
}

/** Why nobody can be told, in the words messages.send uses. */
async function whyNot(ctx: Ctx, customer: typeof s.customer.$inferSelect): Promise<string> {
  if (textsPaused() && !customer.email) return "Texts are paused and this customer has no email."
  if (customer.phone && !mayMessage(await currentConsent(ctx.db, customer.id), "date-moved", "sms", true)) return "This customer replied STOP, so no texts can go until they reply START."
  return "This customer has no phone number or email to tell."
}

export const visitsNotifyPreview = defineHandler({
  name: "visits.notifyPreview",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "GET",
  path: "/visits/{id}/notify-preview",
  scope: "write",
  summary: "The message Notify the customer would send for a moved visit, already written: the date-moved words (the office's saved wording when it has one) with the visit's new day, the exact time when one was chosen and the signed one-visit link, and how it would go (a text, or an email when there is no phone number). Nothing is queued or sent.",
  input: idInput,
  output: PreviewOut,
  async run(ctx, input) {
    const { visit, customer, day } = await loadMoved(ctx, input.id)
    const channel = await messageChannel(ctx.db, customer, "date-moved")
    if (!channel) return { channel: null, text: "", subject: null, editable: false, optOut: false, reason: await whyNot(ctx, customer) }
    const origin = readAppUrl()
    const facts = await loadVisitFacts(ctx.db, visit.id, origin, day)
    if (!facts) throw new ApiError("unprocessable", "That visit is unscheduled")
    const data = { ...baseData(origin, customer), visit: facts }
    const templates = await savedTemplates(ctx.db, ctx.organizationId)
    if (channel === "email") {
      const rendered = renderEmail("date-moved", data, templates)
      return { channel, text: rendered?.text ?? "", subject: rendered?.subject ?? null, editable: false, optOut: false, reason: null }
    }
    // the short link the text will carry, so what the person reads (and may edit) is what goes
    const body = await shortenLinks(ctx.db, ctx.organizationId, origin, dateMovedText(data as never, { optOut: false, templates, company: await loadCompany(ctx.db, ctx.organizationId) }))
    return { channel, text: withoutOpening(body), subject: null, editable: true, optOut: await isFirstText(ctx.db, ctx.organizationId, customer.phone!), reason: null }
  },
})

export const visitsNotifyMove = defineHandler({
  name: "visits.notifyMove",
  tech: { refs: (i) => [["visit", i.id]] },
  method: "POST",
  path: "/visits/{id}/notify",
  scope: "write",
  summary: "Tell the customer their visit moved, with the message `visits.notifyPreview` shows. `text` is the words as the person edited them (a text only); left out, the ready-written words go. A text to the mobile, or the date-moved email when there is no phone number; a customer who replied STOP, or texts paused with no email, is refused in plain words. Records one `visit.notified` event.",
  input: z.object({ id: Id, text: z.string().trim().min(1).max(NOTE_MAX).optional().describe("The edited words of a text, up to 320 characters, as the preview gave them (with the link). Ignored for an email.") }),
  output: z.object({ channel: z.enum(["sms", "email"]) }),
  async run(ctx, input) {
    const { visit, customer, day } = await loadMoved(ctx, input.id)
    const channel = await messageChannel(ctx.db, customer, "date-moved")
    if (!channel) throw new ApiError("unprocessable", await whyNot(ctx, customer))
    const key = `notify-${visit.id}-${randomUUID()}`
    if (channel === "sms") {
      let words = input.text
      const origin = readAppUrl()
      const facts = await loadVisitFacts(ctx.db, visit.id, origin, day)
      if (!facts) throw new ApiError("unprocessable", "That visit is unscheduled")
      if (!words) {
        const body = dateMovedText({ ...baseData(origin, customer), visit: facts } as never, { optOut: false, templates: await savedTemplates(ctx.db, ctx.organizationId), company: await loadCompany(ctx.db, ctx.organizationId) })
        words = withoutOpening(body)
      }
      const note = await queueNote(ctx.db, { organizationId: ctx.organizationId, customerId: customer.id, visitId: visit.id, text: words, key, sentBy: whoOf(ctx), from: facts.person ?? null })
      if (!note.ok) throw new ApiError("unprocessable", note.reason === "no-phone" ? "This customer has no phone number to text." : note.reason === "paused-no-email" ? "Texts are paused and this customer has no email." : "This customer replied STOP, so no texts can go until they reply START.")
    } else {
      const queued = await queueDateMessage(ctx.db, visit, "date-moved", day, { key })
      if (!queued) throw new ApiError("unprocessable", "This customer could not be told")
    }
    await recordEvent(ctx.db, { organizationId: ctx.organizationId, about: "visit", aboutId: visit.id, customerId: visit.customerId, jobId: visit.jobId, visitId: visit.id, kind: "visit.notified", detail: { name: visitName(visit.kind), day, channel, ...(visit.startTime ? { startTime: visit.startTime } : {}) }, who: whoOf(ctx), at: ctx.now })
    // Told that it is tomorrow, after today's day-before run has gone: that message goes now, once.
    await dayBeforeIfRunPassed(ctx.db, visit.id, ctx.now)
    return { channel }
  },
})
