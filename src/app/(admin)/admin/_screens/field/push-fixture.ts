// One example of every push, in the office's own words (Storybook only): the crew texts are built by their own builders (`src/emails/messages/prototype-texts.ts`), the rest are Needs action rows as `src/lib/admin/shape.ts`,
// `src/lib/portal/alerts.ts` and `src/lib/messaging/delivery-report.ts` word them. Nothing here is a new sentence.
import { crewAssignedText, newRequestStaffText, quoteDecidedStaffText } from "@/emails/messages/prototype-texts"
import type { Attention } from "@/lib/admin/types"
import { pushBody, type PushId } from "./push-model"

export interface PushSample {
  id: PushId
  body: string
  /** "9:12 am" */
  time: string
  /** the Needs action row the push maps to, when the office has one */
  row?: Attention
}

const row = (kind: Attention["kind"], message: string, since: string, over: Partial<Attention> = {}): Attention => ({ kind, key: `${kind}-push`, message, since, ...over })
const DAY = "2026-11-12"

export const PUSH_NOW = `${DAY}T19:00:00Z`

export const PUSH_SAMPLES: PushSample[] = [
  { id: "crew-assigned", time: "9:12 am", body: pushBody(crewAssignedText({ day: "2026-11-13", startTime: "09:00", serviceName: "Repair", customer: "Paul Anderson", address: "312 Cherry Ave", town: "Lafayette", visitUrl: "https://www.trailheadirrigation.com/admin/schedule?visit=w2" })) },
  { id: "customer-changed", time: "9:40 am", body: "Amy Dawson canceled Repair, Wed, Nov 18, Erie. The day is free.", row: row("customer-changed", "Amy Dawson canceled Repair, Wed, Nov 18, Erie. The day is free.", `${DAY}T16:40:00Z`, { visitId: "w5" }) },
  { id: "quote-decided", time: "10:05 am", body: pushBody(quoteDecidedStaffText({ name: "Andrea Dalton", number: "Q-2026-0007", total: "$1,200", outcome: "approved" })) },
  { id: "new-request", time: "10:30 am", body: pushBody(newRequestStaffText({ name: "Rosa Delgado", service: "Christmas lights", town: "Louisville" })), row: row("quote-request", "New request from Rosa Delgado, Christmas lights, Louisville.", `${DAY}T17:30:00Z`, { customerId: "other-rosa-delgado" }) },
  { id: "charge-failed", time: "10:52 am", body: "The card for Marcus Bell didn't go through; Marcus has the update link", row: row("charge-failed", "The card for Marcus Bell didn't go through; Marcus has the update link", `${DAY}T17:52:00Z`, { customerId: "marcus" }) },
  { id: "not-closed", time: "8:00 am", body: "Nick's repair on Nov 11 is late", row: row("not-closed", "Nick's repair on Nov 11 is late", `${DAY}T15:00:00Z`, { visitId: "f3" }) },
  { id: "text-undelivered", time: "8:20 am", body: "Text not delivered: Paul, date set. Filtered by the carrier.", row: row("text-undelivered", "Text not delivered: Paul, date set. Filtered by the carrier.", `${DAY}T15:20:00Z`, { visitId: "f4" }) },
  { id: "owed", time: "Yesterday", body: "Amy's blowout is complete, $95 unpaid", row: row("owed", "Amy's blowout is complete, $95 unpaid", "2026-11-11T22:00:00Z", { visitId: "f1", jobId: "job-f1" }) },
  { id: "overdue", time: "Yesterday", body: "Marcus Bell's invoice of $145 was due Nov 12", row: row("overdue", "Marcus Bell's invoice of $145 was due Nov 12", "2026-11-11T19:00:00Z", { invoiceId: "inv-35", jobId: "marcus-repair", customerId: "marcus" }) },
  { id: "card-expiring", time: "Yesterday", body: "The card on TH-2027-0008 expires before the October blowout", row: row("card-expiring", "The card on TH-2027-0008 expires before the October blowout", "2026-11-11T18:00:00Z", { passId: "pass-2027" }) },
  { id: "new-pass", time: "Yesterday", body: "New Season Pass: Andrea, Erie, 8 zones", row: row("new-pass", "New Season Pass: Andrea, Erie, 8 zones", "2026-11-11T17:00:00Z", { passId: "pass-2027" }) },
]
