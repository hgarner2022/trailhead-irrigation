import "server-only"
import { and, asc, eq, isNotNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { templateOf } from "../template"

/**
 * The service a visit was sold as (Dec 26 2026). `visit.service_id` is written by nothing, so the exact service is read where every sale writes it: the visit's own line
 * (`line_item.service_id`, the zone band of a turn-on, "Water efficiency and drip", "Larger sprinkler repair"), a live line before a canceled one, the oldest first, and only a service of
 * the visit's own kind. A visit no line names a service for (an old visit, an `other` visit) reads the service of its kind as before: the one keyed as the kind, else the first by key.
 */
async function serviceOfVisit(db: Database, organizationId: string, visit: { id: string; kind: typeof s.visit.$inferSelect.kind; serviceId: string | null }) {
  const [ofKind, lines] = await Promise.all([
    db.select().from(s.service).where(and(eq(s.service.organizationId, organizationId), eq(s.service.kind, visit.kind))).orderBy(asc(s.service.key)),
    db
      .select({ serviceId: s.lineItem.serviceId, cancelledAt: s.lineItem.cancelledAt })
      .from(s.lineItem)
      .where(and(eq(s.lineItem.visitId, visit.id), eq(s.lineItem.organizationId, organizationId), isNotNull(s.lineItem.serviceId)))
      .orderBy(asc(s.lineItem.createdAt), asc(s.lineItem.id)),
  ])
  const named = [visit.serviceId, ...lines.filter((l) => !l.cancelledAt).map((l) => l.serviceId), ...lines.filter((l) => l.cancelledAt).map((l) => l.serviceId)]
  for (const id of named) {
    const own = id ? ofKind.find((x) => x.id === id) : undefined
    if (own) return own
  }
  return ofKind.find((x) => x.key === visit.kind) ?? ofKind[0]
}

/**
 * The visit's copy of its service's checklist (docs/DATA_MODEL.md `checklist_item`). Made once, the first time the checklist is opened or at Mark
 * complete: the template of the service it was sold as (`serviceOfVisit`), as it stands THEN, becomes the visit's rows, and a later template edit never changes a visit that has rows.
 * A visit that was canceled or skipped gets none. Safe under a race: (visit_id, position) is unique and a second insert does nothing.
 * Returns whether the visit has any item afterwards.
 */
export async function ensureChecklist(db: Database, organizationId: string, visitId: string): Promise<boolean> {
  const [visit] = await db
    .select({ id: s.visit.id, status: s.visit.status, kind: s.visit.kind, serviceId: s.visit.serviceId })
    .from(s.visit)
    .where(and(eq(s.visit.id, visitId), eq(s.visit.organizationId, organizationId)))
  if (!visit) return false
  const have = await db.select({ id: s.checklistItem.id }).from(s.checklistItem).where(eq(s.checklistItem.visitId, visitId)).limit(1)
  if (have.length > 0) return true
  if (visit.status === "cancelled" || visit.status === "skipped") return false

  const service = await serviceOfVisit(db, organizationId, visit)
  const labels = service ? templateOf(service) : templateOf({ key: visit.kind, kind: visit.kind, checklistTemplate: null })
  if (labels.length === 0) return false

  await db
    .insert(s.checklistItem)
    .values(labels.map((label, position) => ({ organizationId, visitId, label, position })))
    .onConflictDoNothing({ target: [s.checklistItem.visitId, s.checklistItem.position] })
  return true
}
