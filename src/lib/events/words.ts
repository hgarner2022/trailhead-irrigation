// The words of an event: one sentence per kind, in the words of docs/UX_WRITING.md (marked complete, moved, set; never "closed",
// "failed" or "declined"). Pure, so the API, the admin's shaping and the stories all read the same sentence. The date in front
// of the line ("Nov 17") is the screen's, not this file's.
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { monthDay, monthShort, preferencePhrase } from "@/lib/admin/format"
import { NOT_DONE_LABEL, type NotDoneReason } from "@/lib/admin/visit-defaults"
import { METHOD_WORDS } from "@/lib/money/words"
import { timeText } from "@/emails/format"
import { messageWords } from "./message-words"
import { visitName } from "./names"

/** What the words need of an event: its kind, what it recorded and who did it (the same fields as `EventOut`). */
export interface EventForWords {
  kind: string
  detail: Record<string, unknown>
  who: string
}

export interface EventWords {
  /** "Ryan", "the customer" or "Trailhead" */
  actor: string
  /** the sentence on its own: "Spring turn-on marked complete, paid by Venmo" */
  what: string
  /** the actor and the sentence together: "Ryan: Spring turn-on marked complete, paid by Venmo" */
  text: string
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined)
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const money = (n: number | undefined) => (n === undefined ? undefined : `$${Math.round(n).toLocaleString("en-US")}`)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Apr 22" from a YYYY-MM-DD day or an ISO timestamp (the day as written, never shifted by a zone); undefined for anything else. */
function dayWords(v: unknown): string | undefined {
  const s = str(v)
  if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return undefined
  const { month, day } = monthDay(s)
  return `${monthShort(month)} ${day}`
}

/** "Mon, Nov 23" from a YYYY-MM-DD day (the weekday read in UTC, so no zone shifts it). */
function weekdayDay(v: unknown): string | undefined {
  const s = str(v)
  const base = dayWords(s)
  if (!s || !base) return undefined
  const wd = new Date(`${s.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })
  return `${wd}, ${base}`
}

/** " at 9:00 am" when the event carries a time Ryan chose ("HH:MM"), else "". */
const timeTail = (v: unknown) => {
  const s = str(v)
  return s && /^\d{2}:\d{2}$/.test(s) ? ` at ${timeText(s)}` : ""
}

const methodWords = (v: unknown) => {
  const m = str(v)
  return m ? (METHOD_WORDS[m] ?? m.replace(/_/g, " ")) : undefined
}

const BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover" }
function cardWords(detail: Record<string, unknown>): string {
  const brand = str(detail.brand)
  const last4 = str(detail.last4)
  const name = brand ? (BRANDS[brand.toLowerCase()] ?? cap(brand)) : undefined
  if (name && last4) return `${name} ending ${last4}`
  if (last4) return `card ending ${last4}`
  return name ?? "card"
}

/** The visit's name in the sentence: the one the event carries, the kind's line name for a day-filled row, else "the visit". */
const visitWords = (d: Record<string, unknown>) => str(d.name) ?? (str(d.visit) ? visitName(str(d.visit)!) : "The visit")
/** "invoice INV-2026-0001", or just "invoice" when the number was not recorded. */
const invoiceName = (d: Record<string, unknown>) => (str(d.number) ? `invoice ${str(d.number)}` : "invoice")
/** "quote Q-2027-0007", or just "quote" when the number was not recorded. */
const quoteName = (d: Record<string, unknown>) => (str(d.number) ? `quote ${str(d.number)}` : "quote")
const ARCHIVE_WORDS: Record<string, string> = { "no-answer": "no answer", "not-a-fit": "not a fit", duplicate: "duplicate", spam: "spam", "question-answered": "question answered" }
const archiveWords = (d: Record<string, unknown>) => (str(d.reason) && ARCHIVE_WORDS[str(d.reason)!] ? `, ${ARCHIVE_WORDS[str(d.reason)!]}` : "")
const lower = (s: string) => (s === "The visit" ? "the visit" : s)

const EDIT_LABEL: Record<string, string> = {
  durationMinutes: "length",
  price: "price",
  personId: "who has it",
  accessNote: "access note",
  notes: "notes",
  unscheduled: "day taken back",
}

function editWords(d: Record<string, unknown>): string {
  const name = visitWords(d)
  const parts: string[] = []
  for (const [key, value] of Object.entries(d)) {
    if (key === "name" || key === "visit") continue
    const change = obj(value)
    if (key === "durationMinutes" && num(change.to) !== undefined) parts.push(num(change.from) !== undefined ? `length ${change.from} to ${change.to} minutes` : `length set to ${change.to} minutes`)
    else if (key === "price" && num(change.to) !== undefined) parts.push(num(change.from) !== undefined ? `price ${money(num(change.from))} to ${money(num(change.to))}` : `price set to ${money(num(change.to))}`)
    else if (key === "unscheduled") parts.push("day taken back")
    else parts.push(`${EDIT_LABEL[key] ?? key} changed`)
  }
  return parts.length ? `${name} edited: ${parts.join(", ")}` : `${name} edited`
}

const FIELD_LABEL: Record<string, string> = {
  firstName: "name", lastName: "name", email: "email", phone: "phone", leadSource: "lead source", contactBy: "contact by",
  address: "address", town: "town", zones: "zones", controller: "controller", backflowLocation: "backflow location", gateCode: "gate code",
  mustBeHome: "must be home", accessNote: "access note", contactName: "contact name", contactPhone: "contact phone", notes: "notes",
}
const fieldList = (changed: unknown) => [...new Set(Object.keys(obj(changed)).map((k) => FIELD_LABEL[k] ?? k))]

function consentWords(d: Record<string, unknown>): string {
  if (d.stage === "chosen") return "Marketing choices noted"
  const channels = Array.isArray(d.marketingChannels) ? d.marketingChannels.filter((c): c is string => typeof c === "string") : []
  if (!d.marketingOptIn || channels.length === 0) return "Consent recorded, marketing off"
  const both = channels.includes("sms") && channels.includes("email")
  return `Consent recorded, marketing ${both ? "texts and email" : channels.includes("sms") ? "texts" : "email"} on`
}

function soldWords(d: Record<string, unknown>): string {
  const number = str(d.passNumber)
  const source = str(d.source)
  if (number) {
    const name = `${str(d.name) ?? "Season Pass"} ${number}`
    if (source === "renewal" && d.auto === true) return `${name} carried on from the last season`
    return `${name} ${source === "office" ? "sold by the office" : source === "renewal" ? "renewed" : "bought online"}`
  }
  const name = str(d.name) ?? "Job"
  return `${name} ${source === "website" || source === "site" ? "booked online" : "added by the office"}`
}

/** "Quote asked for online": a job that needs a quote, made from the website's form; "Quote asked for at the office" from the office; "Quote needed" for any other source, so the line is always a whole sentence. */
function requestedWords(d: Record<string, unknown>): string {
  const source = str(d.source)
  return source === "site" ? "Quote asked for online" : source === "office" ? "Quote asked for at the office" : "Quote needed"
}

/** "Rotors, 12 added, 12 × $38", "Drip zone added, $0": a line of a job and what was done to it. */
function lineWords(d: Record<string, unknown>, did: string): string {
  const name = str(d.name) ?? "A line"
  const price = num(d.unitPrice)
  const qty = num(d.quantity) ?? 1
  const tail = price === undefined ? "" : price > 0 ? `, ${qty > 1 ? `${qty} × ` : ""}${money(price)}` : ", $0"
  return `${name} ${did}${tail}`
}

/** The sentence for an event, without the actor. */
function whatOf(e: EventForWords, whoName?: string | null, timing?: SeasonTiming): string {
  const d = e.detail ?? {}
  const name = visitWords(d)
  switch (e.kind) {
    case "job.requested": return requestedWords(d)
    case "job.sold": return soldWords(d)
    case "job.cancelled": return str(d.reason) ? `Job canceled, ${d.reason}` : "Job canceled"
    case "job.line-added": return lineWords(d, "added")
    case "job.line-edited": return lineWords(d, "changed")
    case "job.line-cancelled": return `${str(d.name) ?? "A line"} canceled`
    case "visit.scheduled": return dayWords(d.day) ? `${name} scheduled for ${dayWords(d.day)}` : `${name} scheduled`
    case "visit.moved": {
      const from = dayWords(d.from)
      const to = dayWords(d.day)
      const by = e.who === "customer" ? ", from the account" : ""
      const at = timeTail(d.startTime)
      // an office move says whether the customer was texted, and asked to reply YES; a move with no `texted` fact (an older row, the customer's own) says nothing
      const told = d.quiet === true ? ", not texted" : d.asked === true ? ", customer asked to confirm" : ""
      // the same day with a time Ryan gave: "Repair given a time, Mon, Nov 23 at 9:00 am"
      if (d.sameDay === true && at && weekdayDay(d.day)) return `${name} given a time, ${weekdayDay(d.day)}${at}${told}`
      return `${from && to ? `${name} moved from ${from} to ${to}${at}` : to ? `${name} moved to ${to}${at}` : `${name} moved`}${by}${told}`
    }
    case "visit.confirmed": {
      // marked by staff (a phone YES): the person's name, never an email prefix; only the customer's own YES reads "confirmed by the customer"
      if (e.who === "customer") return `${name} confirmed by the customer`
      const by = whoName?.trim()
      return `Customer confirmed, marked by ${by || "the office"}`
    }
    case "visit.notified": {
      // Notify the customer of a move: who told them and how, from the office
      const how = d.channel === "email" ? "by email" : "by text"
      const to = dayWords(d.day)
      return to ? `Customer told ${name.toLowerCase()} is ${to}, ${how}` : `Customer told ${name.toLowerCase()} moved, ${how}`
    }
    // On my way was pressed: the visit is Active. "On my way sent" only when the text (or the email, while texts are paused) went.
    case "visit.started": return `${name} active${d.texted === true ? ", On my way sent" : ""}`
    case "visit.day-filled": {
      const from = dayWords(d.from)
      const to = dayWords(d.to)
      return to ? `${name} set for ${to}, the next open day${from ? ` after ${from}` : ""}` : `${name} set for the next open day`
    }
    case "visit.move-requested": {
      const week = dayWords(d.preferredWeek)
      const note = str(d.note)
      return `Move requested for ${lower(name)}${week ? `, week of ${week}` : ""}${note ? `: ${note}` : ""}`
    }
    case "visit.done": {
      const paid = str(d.paidBy)
      return `${name} marked complete${paid ? (paid === "bill" ? ", invoice sent" : `, paid by ${methodWords(paid)}`) : ""}`
    }
    case "visit.undone": return `${name} put back to not complete`
    case "visit.not-done": {
      const reason = str(d.reason)
      const why = reason ? (NOT_DONE_LABEL[reason as NotDoneReason] ?? reason) : undefined
      const note = str(d.note)
      return `${name} marked not complete${why ? `, ${why.charAt(0).toLowerCase()}${why.slice(1)}` : ""}${note ? `: ${note}` : ""}`
    }
    case "visit.cancelled": return `${name} canceled${e.who === "customer" ? " from the account" : ""}${str(d.reason) ? `, ${d.reason}` : ""}${d.told === "sms" || d.told === "email" ? `, customer told ${d.told === "email" ? "by email" : "by text"}` : ""}`
    case "visit.skipped": return `${name} skipped`
    case "visit.edited": return editWords(d)
    // "added a photo", "added 2 photos" (the timeline folds one person's run into one line and sets `count`); the line shows the actor beside it
    case "visit.photo_added": return `added ${(num(d.count) ?? 1) > 1 ? `${num(d.count)} photos` : "a photo"}`
    case "visit.photo_removed": return `removed ${(num(d.count) ?? 1) > 1 ? `${num(d.count)} photos` : "a photo"}`
    case "pass.cancelled": {
      const number = str(d.passNumber)
      const reason = str(d.reason)
      return `Season Pass${number ? ` ${number}` : ""} canceled${reason ? `, ${reason}` : ""}`
    }
    case "pass.preference-changed": {
      const kind = str(d.visit)
      const to = str(d.to)
      const label = kind === "turn-on" || kind === "blowout" ? (kind === "turn-on" ? "Spring turn-on" : "Fall blowout") : "The visit"
      if (kind !== "turn-on" && kind !== "blowout") return `${label} Preference changed`
      const phrase = (p: unknown) => (p === "earlier" || p === "recommended" || p === "later" ? preferencePhrase(kind, p, timing) : undefined)
      const from = phrase(d.from)
      return to && phrase(to) ? `${label} Preference changed${from ? ` from ${from}` : ""} to ${phrase(to)}` : `${label} Preference changed`
    }
    case "pass.inspection-added": return money(num(d.amount)) ? `Mid-season inspection added, ${money(num(d.amount))}` : "Mid-season inspection added"
    case "consent": return consentWords(d)
    case "payment.succeeded": {
      const amount = money(num(d.amount))
      const method = methodWords(d.method)
      const forName = str(d.name)
      // "$145 paid by check, Repair": the line name follows the method; without a method it reads "$145 paid for Repair"
      const by = method && method !== "bill" ? ` by ${method}` : ""
      // A one-off invoice paid by card says whether the customer chose to keep the card (Stripe's save box): "$145 paid by card, kept on file".
      const kept = d.method === "card_now" && d.cardKept === true ? ", kept on file" : ""
      return `${amount ?? "Payment"} paid${by}${kept}${forName ? (by ? `, ${forName}` : ` for ${forName}`) : ""}`
    }
    case "payment.failed": {
      const amount = money(num(d.amount))
      const forName = str(d.name)
      return `${amount ? `${amount} payment` : "Payment"}${forName ? ` for ${forName}` : ""} didn't go through`
    }
    case "payment.refunded": {
      const amount = money(num(d.amount))
      const method = methodWords(d.method)
      const reason = str(d.reason)
      return `${amount ?? "Payment"} refunded${method ? `, ${method}` : ""}${reason ? `, ${reason}` : ""}`
    }
    case "invoice.sent": return `${cap(invoiceName(d))} sent${dayWords(d.dueOn) ? `, due ${dayWords(d.dueOn)}` : ""}`
    case "invoice.reminded": return `Reminder sent for ${str(d.number) ? invoiceName(d) : "the invoice"}${dayWords(d.dueOn) ? `, due ${dayWords(d.dueOn)}` : ""}`
    case "invoice.paid": return `${cap(invoiceName(d))} paid${methodWords(d.how) ? `, ${methodWords(d.how)}` : ""}`
    case "invoice.cancelled": return `${cap(invoiceName(d))} voided`
    case "request.received": return "Request received"
    case "request.seen": return "Request opened"
    case "request.archived": return `Request archived${archiveWords(d)}`
    case "request.became-job": return "Request became a job"
    case "request.became-quote": return `Request became ${quoteName(d)}`
    case "quote.created": return `${cap(quoteName(d))} started`
    case "quote.sent": return `${cap(quoteName(d))} sent${money(num(d.total)) ? `, ${money(num(d.total))}` : ""}`
    case "quote.reminded": return `Reminder sent for ${quoteName(d)}`
    case "quote.revised": return `${cap(quoteName(d))} revised`
    case "quote.approved": return `${cap(quoteName(d))} approved${money(num(d.total)) ? `, ${money(num(d.total))}` : ""}`
    case "quote.declined": return `${cap(quoteName(d))} declined`
    case "quote.archived": return `${cap(quoteName(d))} archived${archiveWords(d)}`
    case "card.saved": return `Card saved, ${cardWords(d)}`
    case "card.failed": return `${cap(cardWords(d))} didn't go through`
    case "card.removed": return `Card removed, ${cardWords(d)}`
    case "customer.edited": {
      if (d.created) return "Customer added"
      // the office's marks, in the customer page's own words (design/CustomerPage.tsx)
      if (d.archived === true) return "Archived"
      if (d.archived === false) return d.newWork ? "Active again" : "Back on the Customers list"
      if (d.doNotService === true) return `Marked Do not service${str(d.doNotServiceReason) ? `: ${str(d.doNotServiceReason)}` : ""}`
      if (d.doNotService === false) return "Cleared Do not service"
      const fields = fieldList(d.changed)
      return fields.length ? `Customer details changed: ${fields.join(", ")}` : "Customer details changed"
    }
    case "property.added": return str(d.address) ? `Property added: ${str(d.address)}` : "Property added"
    case "property.edited": {
      const at = obj(d.address)
      const moved = str(at.to) ? (str(at.from) ? `Address changed from ${str(at.from)} to ${str(at.to)}` : `Address added: ${str(at.to)}`) : null
      const fields = fieldList(d.changed).filter((f) => !moved || (f !== "address" && f !== "town"))
      const rest = fields.length ? `Property details changed: ${fields.join(", ")}` : "Property details changed"
      return moved ? (fields.length ? `${moved}. ${rest}` : moved) : rest
    }
    case "message.received": return str(d.preview) ? `Replied by text: ${str(d.preview)}` : "Replied by text"
    // A message to somebody who is not the customer on the record (src/lib/messaging/booker.ts), in the words a `message_log` row reads in the same story.
    case "message.sent": return messageWords(str(d.channel) ?? "email", d.status === "failed" ? "not delivered" : d.status === "skipped" ? "not sent" : "sent", str(d.message) ?? "message")
    case "note": return str(d.text) ?? "Note"
    default: return "Something changed"
  }
}

/** Who did it, in words: the person's first name, "the customer", or "Trailhead" for the scheduler, a webhook, a queue task or an API key. */
export function whoWords(who: string, whoName?: string | null): string {
  if (who === "customer") return "the customer"
  if (who === "system" || who === "api") return "Trailhead"
  if (who === "colleague") return "a colleague" // a tech's story, where a person with no name is never an email
  const first = whoName?.trim().split(/\s+/)[0]
  if (first) return first
  const local = who.split("@")[0] ?? who
  return local ? cap(local) : "Someone"
}

/** The words of an event: who did it, what happened, and both together; `timing` is the saved season dates, for the months of a changed preference. Any kind it does not know reads "Something changed". */
export function eventWords(event: EventForWords, whoName?: string | null, timing?: SeasonTiming): EventWords {
  const actor = whoWords(event.who, whoName)
  const what = whatOf(event, whoName, timing)
  return { actor, what, text: `${actor}: ${what}` }
}

/** The kinds a person without the `write` scope reads: notes, the sale, the pass and the visit. Money, card, consent and contact never reach them. */
const TECH_KIND = /^(note|job\.sold|pass\..+|visit\..+)$/
/** What a tech never reads even inside a kind they may: money, the gate and the way to reach the customer. */
const TECH_STRIPPED = ["amount", "price", "total", "reference", "gateCode", "accessNote", "contactPhone", "email", "phone"] as const

/**
 * An event as a tech may read it: null for a kind they do not see (`payment.*`, `invoice.*`, `card.*`, `consent`,
 * `customer.edited`, `property.added`, `property.edited`, anything unknown), and for the rest the detail without money, gate, access or contact
 * fields and a `who` that is never an email.
 */
export function techEvent<T extends { kind: string; detail: Record<string, unknown>; who?: string; whoName?: string | null }>(event: T): T | null {
  if (!TECH_KIND.test(event.kind)) return null
  const detail = { ...event.detail }
  for (const key of TECH_STRIPPED) delete detail[key]
  // a colleague's email is theirs: a tech reads the person's name (`whoName` stays), or "Trailhead" when the person has none
  const who = event.who?.includes("@") ? (event.whoName?.trim() || "Trailhead") : event.who
  return { ...event, detail, ...(who === undefined ? {} : { who }) }
}
