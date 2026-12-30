// The texts, one per kind that goes by text: date-set, date-moved, the two-week check, the day-before reminder, on the way,
// and the invoice with its reminder (docs/plans/2026-11-18-messages-design.md section 4; the words are Hannah's of Dec 23 2026). Each opens
// "Hey, this is Ryan with Trailhead Lawn & Irrigation." when somebody is on the visit, else "Hello from Trailhead Lawn & Irrigation." (`openText`, the name from Settings), says the fact first, carries one link, and ends "Reply STOP to opt out." on a customer's first text only (`optOut`; the queue
// decides by whether the number has had a text before). Plain ASCII, so a part holds 160 characters. The words are
// built here with the full signed link; the queue swaps it for a short one (`shortenLinks`, `/l/<code>`). The middle of the day-of texts and of the invoice
// reminder is what the office may edit (`bodyOf` in src/emails/editable.ts); everything else here is locked.
import { visitCancelledMoney } from "@/emails/account-messages"
import { cutoffAt, mountainDayOf } from "@/lib/portal/change-day"
import { ACCOUNT_NAME, businessOf, monthDay, noteLine, shortDay, timeText, type Company } from "@/emails/format"
import { callLine } from "@/lib/settings/company"
import type { CanceledByUsData } from "@/emails/account-messages"
import { openText, texterName } from "./opening"
import { bodyOf, fillTemplate, withoutHello, type EditableMessage, type Overrides } from "@/emails/editable"
import type { InvoiceData, QuoteData, VisitCancelledData, VisitData } from "@/emails/types"
import { quoteApprovedText, quoteReminderText, quoteText, type QuoteFacts } from "@/lib/portal/quote-words"

export const OPT_OUT = "Reply STOP to opt out."

export interface TextOptions {
  /** false once this number has had a text before; the default is the first-text form */
  optOut?: boolean
  /** saved words from Settings › Messages */
  templates?: Overrides
  /** the business's details (Settings, Company settings), read when the text is queued; absent reads the seed */
  company?: Company
}

const tail = (o?: TextOptions) => (o?.optOut === false ? "" : ` ${OPT_OUT}`)

/** "Mon, Apr 26": the last day a customer may change the visit online (the day before the cut-off midnight, so a Wednesday visit reads Monday at the default; `days` is the saved closed days, `VisitFacts.cutoffDays`). */
export const lastChangeDay = (day: string, days?: number) => shortDay(mountainDayOf(new Date(cutoffAt({ scheduledOn: day }, days).getTime() - 1)))


/**
 * The link every text about a visit ends with: that visit's own page, signed so it opens already signed in. The day-set text says "Need to move it?", the moved text "Need a different time?", and the
 * two-weeks-out text adds the last day to change online; the day-before text says only "Here are your details:" (the cut-off has passed by then, so it offers no change); on my way says "See your
 * visit:". A move that must be answered asks for the YES, and one that kept its day says "Doesn't work? Pick another day:". Without a signed link (an older row) it is the plain account link.
 */
const visitLinkTail = (key: EditableMessage["key"], v: VisitData["visit"], accountUrl: string, asked = false, sameDay = false, company?: Company) => {
  const url = v.visitUrl
  // No account and no visit link: the person who booked at an address on file under another email (src/lib/messaging/booker.ts).
  // A text never says "Text Ryan at" the number it came from (Hannah, Dec 28 2026): with no link there is nothing to add.
  if (!url && !accountUrl) return ""
  // The day before, the online cut-off has passed, so the text says nothing about changing or canceling (Hannah, Dec 28 2026: "If they can't cancel it, we shouldn't say that"): the details, and that is all.
  if (key === "day-before") return url ? `Here are your details: ${url}` : accountUrl ? `Your ${ACCOUNT_NAME}: ${accountUrl}` : ""
  if (!url) return `Your ${ACCOUNT_NAME}: ${accountUrl}`
  if (key === "on-the-way") return `See your visit: ${url}`
  if (asked) return `Reply YES or pick another day: ${url}`
  if (key === "date-confirm") return `Need to move it? You can until ${lastChangeDay(v.day, v.cutoffDays)}: ${url}`
  if (key === "date-set") return `Need to move it? ${url}`
  return sameDay ? `Doesn't work? Pick another day: ${url}` : `Need a different time? ${url}`
}

/** a part of a text with the space before it, or nothing */
const spaced = (part: string) => (part ? ` ${part}` : "")

const visitText = (key: EditableMessage["key"], d: VisitData, o?: TextOptions) => {
  const v = d.visit
  // Who the text is from. When the opening names them the words say "I" (`fillTemplate` `speaker`), never the name again.
  const person = v.person ?? v.who
  const speaker = Boolean(texterName(person))
  // A move Ryan made says his line after the words, and for a property that must be home asks for the YES instead of "Another day?" (and the link says the same: reply or pick).
  const asked = key === "date-moved" && v.asked === true && Boolean(v.visitUrl)
  // The day stayed and Ryan gave a time: one locked sentence that says the time (the editable "is now" words would call the same day a move).
  const sameDay = key === "date-moved" && v.sameDay === true && Boolean(v.startTime)
  let middle = sameDay && v.startTime ? `Your ${v.name} is still ${shortDay(v.day)}, now at ${timeText(v.startTime)}.` : fillTemplate(withoutHello(bodyOf(o?.templates, key, "sms")), { service: v.name, address: v.address, day: shortDay(v.day), time: v.startTime ? timeText(v.startTime) : null, who: person, speaker })
  if (asked && !sameDay) middle = middle.replace(/\s*Another day\?\s*$/, "")
  const note = key === "date-moved" ? noteLine(v.note) : ""
  return `${openText(middle, o?.company, person)}${note ? ` ${note}` : ""}${spaced(visitLinkTail(key, v, d.accountUrl, asked, sameDay, o?.company))}${tail(o)}`
}

export const dateSetText = (d: VisitData, o?: TextOptions) => visitText("date-set", d, o)
export const dateMovedText = (d: VisitData, o?: TextOptions) => visitText("date-moved", d, o)
export const dateConfirmText = (d: VisitData, o?: TextOptions) => visitText("date-confirm", d, o)
/** "I'll see you tomorrow" when the visit has a person, "We will see you tomorrow" when it has none. */
export const dayBeforeText = (d: VisitData, o?: TextOptions) => visitText("day-before", d, o)
/** Sent from the visit panel's "On my way" button. */
export const onTheWayText = (d: VisitData, o?: TextOptions) => visitText("on-the-way", d, o)

/** The invoice: the amount, the due day and the pay link. Not edited by the office. */
export const invoiceText = (d: InvoiceData, o?: TextOptions) => `${openText(`your invoice for the ${d.visitName} is ${dollarsOf(d.total)}, due ${monthDay(d.dueOn)}. You can pay here: ${d.payUrl}`, o?.company)}${tail(o)}`
export const invoiceReminderText = (d: InvoiceData, o?: TextOptions) =>
  `${openText(fillTemplate(withoutHello(bodyOf(o?.templates, "invoice-reminder", "sms")), { service: d.visitName, amount: dollarsOf(d.total), due: monthDay(d.dueOn), payLink: d.payUrl }), o?.company)}${tail(o)}`

/** "Your repair at 480 Briggs St on Thu, Dec 31 is canceled, and nothing was charged."; when money was paid, what happens to it is a sentence of its own. */
const canceledWords = (d: Pick<VisitCancelledData, "serviceName" | "address" | "day" | "paid" | "person">, company?: Company) =>
  openText(`your ${d.serviceName}${d.address ? ` at ${d.address}` : ""}${d.day ? ` on ${shortDay(d.day)}` : ""} is canceled${d.paid > 0 ? `. ${visitCancelledMoney(d.paid)}` : ", and nothing was charged."}`, company, d.person)

/** The confirmation after a customer cancels a visit from their account: the fact, what is and is not charged and the account link. Not edited by the office. */
export const visitCancelledText = (d: VisitCancelledData, o?: TextOptions) => `${canceledWords(d, o?.company)} ${d.visitUrl ? `See your visit: ${d.visitUrl}` : `Your ${ACCOUNT_NAME}: ${d.accountUrl}`}${tail(o)}`

/** The text after the office cancels a visit (docs/plans/2026-11-20-customer-messages-inventory.md row 8): the fact, what was and was not charged, Ryan's one line when he typed one, the phone and the visit's link. Not edited by the office. */
export const visitCancelledByUsText = (d: CanceledByUsData, o?: TextOptions) => {
  const note = noteLine(d.note)
  return `${canceledWords(d, o?.company)}${note ? ` ${note}` : ""} ${callLine(businessOf(o?.company).company)} See your visit: ${d.visitUrl}${tail(o)}`
}

const dollarsOf = (n: number) => `$${n.toLocaleString("en-US")}`

/** The facts a quote text is built from (`src/lib/portal/quote-words.ts`, Hannah's words); the data row is the quote email's. The deposit is named only when the quote asks for one. */
const quoteFacts = (d: QuoteData): QuoteFacts & { depositPaid?: boolean } => ({ first: d.firstName, service: d.serviceName, address: d.address, total: dollarsOf(d.total), ...(d.deposit ? { deposit: dollarsOf(d.deposit) } : {}), number: d.number, link: d.quoteUrl, depositPaid: d.depositPaid })

/** The text that carries a quote's link, sent only when a person presses Send. Not edited by the office. */
export const quoteSendText = (d: QuoteData, o?: TextOptions) => `${quoteText(quoteFacts(d), o?.company)}${tail(o)}`
/** Sent only when a person presses Remind. */
export const quoteRemindText = (d: QuoteData, o?: TextOptions) => `${quoteReminderText(quoteFacts(d), o?.company)}${tail(o)}`
/** The confirmation after the customer approves from the link. */
export const quoteApprovedSendText = (d: QuoteData, o?: TextOptions) => `${quoteApprovedText(quoteFacts(d), o?.company)}${tail(o)}`

export const SMS_TEMPLATES = { "date-set": dateSetText, "date-moved": dateMovedText, "day-before": dayBeforeText, "date-confirm": dateConfirmText, "on-the-way": onTheWayText, invoice: invoiceText, "invoice-reminder": invoiceReminderText, "visit-cancelled": visitCancelledText, "visit-cancelled-by-us": visitCancelledByUsText, quote: quoteSendText, "quote-reminder": quoteRemindText, "quote-approved": quoteApprovedSendText }
export type SmsKind = keyof typeof SMS_TEMPLATES

/** Kinds with no email twin: a text or nothing (on my way means nothing a day later). */
export const TEXT_ONLY_KINDS: readonly string[] = ["on-the-way"]
