// The office's Needs action rows about the one sample world's day (Dec 3 2026): a visit left open on an earlier day, a text that did not arrive, and the snapshot's own rows (a card that did not go through, a cancelled pass), dated on the
// sample day. The team app's Home and Needs action read it, and so does the office's Home, so the two list the same rows (`src/lib/one-world.test.ts`). Pure.
import type { Attention, AdminData } from "@/lib/admin/types"
import { shortDate } from "@/lib/admin/format"
import { undeliveredMessage } from "@/lib/messaging/delivery-report"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { LATE_VISITS, MESSAGES, MESSAGE_CLIENTS } from "./field-fixture"

export interface WorldAttention {
  late: Attention[]
  unsent: Attention[]
  snapshot: Attention[]
}

export function worldAttention(day: string): WorldAttention {
  const at = (hh: string) => `${day}T${hh}:00Z`
  return {
    late: LATE_VISITS.map((v, i): Attention => ({ kind: "not-closed", key: v.id, visitId: v.id, message: `${v.clientName}'s ${v.kind} on ${shortDate(v.scheduledOn!)} is late`, since: at(`0${5 + i}`) })),
    unsent: MESSAGES.filter((m) => m.deliveryStatus === "undelivered" && m.visitId).map((m): Attention => ({ kind: "text-undelivered", key: m.id, visitId: m.visitId, since: m.at, message: undeliveredMessage(MESSAGE_CLIENTS.find((c) => c.id === m.clientId)?.firstName ?? "", m.kind, m.deliveryError) })),
    snapshot: (snapshot as unknown as AdminData).attention.map((a, i): Attention => ({ ...a, since: at(`1${i}`) })),
  }
}
