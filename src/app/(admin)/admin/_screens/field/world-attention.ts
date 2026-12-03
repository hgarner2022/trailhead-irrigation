// The office's Needs action rows about the one sample world's day (Dec 3 2026): a visit left open on an earlier day, a text that did not arrive, and the snapshot's own rows (a card that did not go through, a cancelled pass), dated on the
// sample day. The team app's Home and Needs action read it, and so does the office's Home, so the two list the same rows (`src/lib/one-world.test.ts`). Pure.
import type { Attention, AdminData } from "@/lib/admin/types"
import { shortDate } from "@/lib/admin/format"
import { undeliveredMessage } from "@/lib/messaging/delivery-report"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import { LATE_VISITS, MESSAGES, MESSAGE_CLIENTS } from "./field-fixture"
import { customerIdOf } from "../design/walkthrough/jobs-data"

export interface WorldAttention {
  late: Attention[]
  unsent: Attention[]
  snapshot: Attention[]
}

/**
 * The snapshot's own rows, each pointed at a record the one world has (Dec 3 2026, round 2): the failed card is Christopher Bishop's (his page opens), the pass the failed task and the expiring card are about is Dale Whitaker's
 * TH-2027-0011 (his job opens), and the canceled pass TH-2027-0009 is left out because no canceled pass is in the Jobs list.
 */
function snapshotRows(): Attention[] {
  const dale = "dale-pass-2027"
  const rows = (snapshot as unknown as AdminData).attention.filter((a) => a.kind !== "pass-cancelled")
  return rows.map((a): Attention => {
    const { passId: _passId, ...rest } = a
    if (a.kind === "charge-failed") return { ...rest, customerId: customerIdOf("Christopher Bishop") }
    if (a.kind === "jobs-failed") return { ...rest, passId: dale, jobId: dale, message: "A task for pass TH-2027-0011 did not finish; retrying" }
    return { ...rest, passId: dale, jobId: dale }
  })
}

export function worldAttention(day: string): WorldAttention {
  const at = (hh: string) => `${day}T${hh}:00Z`
  return {
    late: LATE_VISITS.map((v, i): Attention => ({ kind: "not-closed", key: v.id, visitId: v.id, message: `${v.clientName}'s ${v.kind} on ${shortDate(v.scheduledOn!)} is late`, since: at(`0${5 + i}`) })),
    unsent: MESSAGES.filter((m) => m.deliveryStatus === "undelivered" && m.visitId).map((m): Attention => ({ kind: "text-undelivered", key: m.id, visitId: m.visitId, since: m.at, message: undeliveredMessage(MESSAGE_CLIENTS.find((c) => c.id === m.clientId)?.firstName ?? "", m.kind, m.deliveryError) })),
    snapshot: snapshotRows().map((a, i): Attention => ({ ...a, since: at(`1${i}`) })),
  }
}
