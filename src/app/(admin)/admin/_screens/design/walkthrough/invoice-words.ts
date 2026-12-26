// What an invoice page says about its own dates (Dec 3 2026, round 2): the reminders, the messages and the history are written from the invoice's sent and due days and today, so a "was due" line
// can never name another day than the invoice's. The line's description is the catalogue's for its service, never another service's.
import { shortDate } from "@/lib/admin/format"
import type { Message } from "@/lib/admin/types"
import type { TimelineLine } from "@/lib/events/timeline"
import { SERVICE_LIST, type ServiceKind } from "@/lib/services"
import type { InvoiceListRow, InvoicePageData, ReminderHow, ReminderRow } from "../invoice-fixtures"

const KIND_OF_JOB: Record<string, ServiceKind> = { "Spring turn-on": "turn-on", "Fall blowout": "blowout", "Sprinkler repair": "repair", "Mid-season inspection": "inspection" }

/** The catalogue's own description of a job's service. */
export const descriptionOf = (jobName: string): string | undefined => SERVICE_LIST.find((s) => s.kind === KIND_OF_JOB[jobName])?.description

const plusDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

const PLAN: readonly { how: ReminderHow; offset: number; words: string }[] = [
  { how: "Scheduled, 3 days before due", offset: -3, words: "3 days before due" },
  { how: "Scheduled, on the due date", offset: 0, words: "on the due date" },
  { how: "Scheduled, 7 days after due", offset: 7, words: "7 days after due" },
]

interface Who { phone: string; first: string }

/** The reminders already sent (on or before today and after the invoice went out), the next one scheduled, and the messages and history they leave. */
export function reminderWords(r: InvoiceListRow, who: Who, amount: string, today: string): Pick<InvoicePageData, "reminders" | "schedule" | "messages" | "notes"> {
  const days = PLAN.map((p) => ({ ...p, on: plusDays(r.dueOn, p.offset) })).filter((p) => p.on > r.sentOn)
  const sent = days.filter((p) => p.on <= today)
  const next = days.find((p) => p.on > today)
  const job = r.jobName.toLowerCase()
  const dueWord = r.dueOn < today ? "was due" : "is due"
  const msg = (id: string, iso: string, kind: Message["kind"], body: string): Message => ({ id, clientId: "c-1", jobId: "job-1", channel: "sms", kind, body, at: `${iso}T17:00:00Z`, status: "delivered" })
  const line = (id: string, iso: string, what: string, actor: string): TimelineLine => ({ id, at: `${iso}T17:00:00Z`, actor, what, kind: "event" })
  const newest = [...sent].reverse()
  return {
    reminders: newest.map((p, i): ReminderRow => ({ id: `r${sent.length - i}`, sentOn: shortDate(p.on), sortAt: p.on, how: p.how, to: who.phone, words: "Delivered" })),
    schedule: r.status === "paid" || r.status === "canceled" ? null : next ? { next: `${shortDate(next.on)}, ${next.words}` } : null,
    messages: [
      ...newest.map((p, i) => msg(`m${sent.length - i + 1}`, p.on, "invoice-reminder", `Hello from Trailhead Lawn & Irrigation. A reminder that your ${amount} invoice for the ${job} ${dueWord} ${shortDate(r.dueOn)}. Pay here: trailheadirrigation.com/pay/${r.number.slice(-4)}`)),
      msg("m1", r.sentOn, "invoice", `Hello from Trailhead Lawn & Irrigation. Invoice ${r.number} for your ${job}, ${amount}, due ${shortDate(r.dueOn)}.`),
    ],
    notes: [
      ...newest.map((p, i) => line(`n${sent.length - i + 1}`, p.on, `Reminder texted, ${p.words}`, "Trailhead")),
      line("n1", r.sentOn, `Sent invoice ${r.number}, ${amount}, due ${shortDate(r.dueOn)}`, "Ryan"),
    ],
  }
}
