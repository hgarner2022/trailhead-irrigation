import "server-only"
import { and, asc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { templateOf } from "../template"

/**
 * The visit's copy of its service's checklist (docs/DATA_MODEL.md `checklist_item`). Made once, the first time the checklist is opened or at Mark
 * complete: the service's template as it stands THEN becomes the visit's rows, and a later template edit never changes a visit that has rows.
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

  // the visit's own service; a visit made without one reads the service of its kind (every zone band of a kind shares a template), the one keyed as the kind first
  const services = await db.select().from(s.service).where(and(eq(s.service.organizationId, organizationId), eq(s.service.kind, visit.kind))).orderBy(asc(s.service.key))
  const own = visit.serviceId ? (await db.select().from(s.service).where(and(eq(s.service.id, visit.serviceId), eq(s.service.organizationId, organizationId))))[0] : undefined
  const service = own ?? services.find((x) => x.key === visit.kind) ?? services[0]
  const labels = service ? templateOf(service) : templateOf({ key: visit.kind, kind: visit.kind, checklistTemplate: null })
  if (labels.length === 0) return false

  await db
    .insert(s.checklistItem)
    .values(labels.map((label, position) => ({ organizationId, visitId, label, position })))
    .onConflictDoNothing({ target: [s.checklistItem.visitId, s.checklistItem.position] })
  return true
}
