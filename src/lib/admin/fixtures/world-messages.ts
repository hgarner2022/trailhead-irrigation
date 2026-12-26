// EVERY MESSAGE OF THE ONE SAMPLE WORLD (Dec 4 2026). Each customer's messages are worked out from that customer's records in `world.ts` (their visits: the day, the exact start time, who is coming, the price and the payments), written by the
// real renderers (`SMS_TEMPLATES`, `renderEmail`), so a thread can only say what the customer's records say: a day-set text a few days before the visit, the day-before text at 4 pm the day before, On my way a few minutes before the
// start, the receipt email when it was paid. Nothing is dated after today, and nothing is sent for a day that has not come. The customers' replies are SAMPLE: the live system ignores every inbound text but STOP and START
// (`src/lib/messaging/inbound.ts`; docs/plans/2026-12-04-messages-two-way-research.md), so a reply here is a short sentence that fits that customer's visit and nothing more. The phone's threads are the texts; the office's customer page shows all of them.
import { SMS_TEMPLATES } from "@/sms/texts"
import { renderEmail } from "@/emails/render"
import type { VisitFacts } from "@/emails/types"
import type { Message, Visit } from "../types"
import { SAMPLE_NOW, WORLD_VISITS, worldClient } from "./world"

const ORIGIN = "https://www.trailheadirrigation.com"
const MST_HOURS = 7
/** the instant of "HH:MM" Mountain on an ISO day (November: standard time, UTC-7) */
export const atMountain = (day: string, hhmm: string): string => new Date(new Date(`${day}T${hhmm}:00Z`).getTime() + MST_HOURS * 3_600_000).toISOString().replace(".000Z", "Z")
const addDays = (day: string, n: number): string => new Date(new Date(`${day}T12:00:00Z`).getTime() + n * 86_400_000).toISOString().slice(0, 10)
const addMinutes = (iso: string, n: number): string => new Date(new Date(iso).getTime() + n * 60_000).toISOString().replace(".000Z", "Z")
const NAME: Record<string, string> = { "turn-on": "spring turn-on", blowout: "fall blowout", repair: "repair", inspection: "mid-season inspection" }

/** Andrea Dalton's one record in the world: a repair on Tuesday, November 3, paid by card the same day. She has no Season Pass (the office walkthrough's `andrea-repair` job). */
export const ANDREA_REPAIR: Visit = {
  id: "andrea-repair", clientId: "c100", clientName: "Andrea", town: "Erie", kind: "repair", status: "completed", isPass: false, jobberUrl: "", jobId: "andrea-repair", price: 145, minutes: 60,
  scheduledOn: "2026-11-03", completedOn: "2026-11-03", startTime: "10:00", personId: "person_truck-1", personName: "Ryan Garner", property: { mustBeHome: false, zones: 8 },
  payments: [{ id: "pay-andrea-repair", visitId: "andrea-repair", amount: 145, method: "card", status: "succeeded" }],
}

/** Every visit that has messages: the world's, and Andrea's. */
export const MESSAGE_VISITS: Visit[] = [...WORLD_VISITS, ANDREA_REPAIR]

const first = (name: string | undefined) => (name ?? "").split(" ")[0] || null

/** The customer wrote it: a sample reply (see the top of the file). */
const reply = (id: string, clientId: string, at: string, body: string, visitId?: string): Message => ({ id, clientId, channel: "sms", kind: "note", direction: "in", body, at, status: "delivered", ...(visitId ? { visitId } : {}) })

/** The same facts a text is made of: the visit as the messages know it. */
function factsOf(v: Visit): VisitFacts {
  const c = worldClient(v.clientId)!
  return { id: v.id, name: NAME[v.kind] ?? v.kind, day: v.scheduledOn!, startTime: v.startTime ?? null, who: first(v.personName), address: c.address ?? "", location: `${c.address ?? ""}, ${c.town}`, icsUrl: `${ORIGIN}/api/visits/${v.id}/calendar.ics?token=sample`, visitUrl: `${ORIGIN}/account/visits/${v.id}?t=sample` }
}

/** The text of a visit's day-set, day-before and On my way, and the receipt email, each dated by the visit's own day and time and left out while that moment has not come. */
export function messagesOfVisit(v: Visit, optOut: boolean, now = SAMPLE_NOW): Message[] {
  const c = worldClient(v.clientId)
  if (!c || !v.scheduledOn) return []
  const base = { origin: ORIGIN, firstName: c.firstName, accountUrl: `${ORIGIN}/account`, signInUrl: `${ORIGIN}/account/sign-in` }
  const visit = factsOf(v)
  const start = v.startTime ?? "09:00"
  const sent = (id: string, at: string, kind: "date-set" | "day-before" | "on-the-way", by?: string): Message[] =>
    at <= now ? [{ id: `${id}-${v.id}`, clientId: v.clientId, visitId: v.id, jobId: v.jobId, channel: "sms", kind, body: SMS_TEMPLATES[kind]({ ...base, visit }, { optOut: kind === "date-set" && optOut }), at, status: "sent", deliveryStatus: "delivered", ...(by ? { sentBy: by } : {}) }] : []
  // booked a few days ahead; Andrea first wrote to us the day before her repair
  const daySet = atMountain(v.id === "andrea-repair" ? "2026-11-02" : v.scheduledOn <= "2026-11-12" ? addDays(v.scheduledOn, -4) : "2026-11-10", "09:00")
  const done = v.status === "completed" && v.completedOn
  const out = [
    ...sent("m-set", daySet, "date-set"),
    ...sent("m-before", atMountain(addDays(v.scheduledOn, -1), "16:00"), "day-before"),
    ...(done ? sent("m-way", addMinutes(atMountain(v.scheduledOn, start), -15), "on-the-way", first(v.personName)!) : []),
  ]
  const paid = v.payments?.find((p) => p.status === "succeeded")
  if (done && paid) {
    const at = addMinutes(atMountain(v.scheduledOn, start), v.minutes ?? 30)
    const email = renderEmail("receipt", { ...base, serviceName: visit.name, address: visit.address, paidOn: v.completedOn, paidBy: paid.method === "venmo" ? "Venmo" : null, card: paid.method === "card" ? "Visa ending 4242" : null, amount: paid.amount, who: visit.who, day: v.scheduledOn, number: `R-${v.id.toUpperCase()}` })!
    if (at <= now) out.push({ id: `m-receipt-${v.id}`, clientId: v.clientId, visitId: v.id, jobId: v.jobId, channel: "email", kind: "receipt", body: email.subject, at, status: "delivered", sentBy: undefined })
  }
  return out
}

/** A text from a number that is no customer's: its own conversation, titled with the number. */
export const UNKNOWN_ID = "unknown-1"
export const UNKNOWN_NUMBER = "+19705550177"

const CONVERSATIONS: Message[] = [
  // Nick's repair on the 12th: Ryan asked for the gate, Nick wrote back
  { id: "wm-nick-note", clientId: "c2", visitId: "f3", jobId: "job-f3", channel: "sms", kind: "note", body: "Hey, this is Ryan with Trailhead Lawn & Irrigation. Please leave the side gate unlocked on Thursday.", at: "2026-11-10T18:30:00Z", status: "sent", deliveryStatus: "delivered", sentBy: "Ryan" },
  reply("wm-nick-reply", "c2", "2026-11-12T01:10:00Z", "Gate will be unlocked.", "f3"),
  // Josh, after the day-before text for his 4 pm visit
  reply("wm-josh-reply", "c75", "2026-11-12T00:40:00Z", "Can you come after 5? Nobody is home until then.", "r5"),
  // Chris, after Ryan finished early
  reply("wm-chris-reply", "c19", "2026-11-12T16:20:00Z", "Thanks, looks great.", "r1"),
  // Andrea, after her repair
  reply("wm-andrea-reply", "c100", "2026-11-03T20:10:00Z", "Thank you, it is working great now.", "andrea-repair"),
  // a customer who opted out: the day-before text came, STOP went back (Ryan's repair customer; the backend stores the consent and the office's refusal says so)
  reply("wm-stop", "c65", "2026-11-11T23:40:00Z", "STOP"),
  // a number that is not a customer
  reply("wm-unknown-1", UNKNOWN_ID, "2026-11-12T15:30:00Z", "Hi, do you do fall blowouts in Niwot?"),
]
/** The customers whose newest message has been opened already: Chris's "Thanks" and Andrea's need no answer. The others are unread. */
export const INITIALLY_READ: readonly string[] = ["c19", "c100", "c65"]

/** Every message of the world, oldest first. The day-before text to Paul is the one the carrier filtered (the carrier filtered it). */
export function worldMessages(now = SAMPLE_NOW): Message[] {
  const seen = new Set<string>()
  const generated = [...MESSAGE_VISITS]
    .sort((a, b) => (a.scheduledOn ?? "").localeCompare(b.scheduledOn ?? ""))
    .flatMap((v) => {
      const optOut = !seen.has(v.clientId)
      seen.add(v.clientId)
      return messagesOfVisit(v, optOut, now).map((m) => (v.id === "f4" && m.kind === "day-before" ? { ...m, deliveryStatus: "undelivered", deliveryError: "30007" } : m))
    })
  return [...generated, ...CONVERSATIONS].filter((m) => m.at <= now).sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id))
}

export const WORLD_MESSAGES: Message[] = worldMessages()
