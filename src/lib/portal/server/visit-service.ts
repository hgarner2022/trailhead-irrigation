import "server-only"
import { and, eq, isNull } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Database } from "@/db/types"
import { picksOnline, serviceOfVisit, type VisitService } from "@/lib/portal/pick-online"

/**
 * One visit's service row and whether its customer may pick a day and time for it online (`picksOnline`, the rule the account's button reads). `serviceKey` is what the offer rule is
 * asked with, so two services that share a kind (a repair and a larger repair) are never mixed up; undefined for an inactive or unknown one, when the rule goes by the kind.
 */
export async function loadVisitService(db: Database, visit: { id: string; organizationId: string; kind: string; serviceId: string | null }, isPass: boolean): Promise<{ online: boolean; serviceKey: string | undefined }> {
  const [services, lines] = await Promise.all([
    db.select().from(s.service).where(eq(s.service.organizationId, visit.organizationId)).orderBy(s.service.key),
    db.select({ serviceId: s.lineItem.serviceId }).from(s.lineItem).where(and(eq(s.lineItem.visitId, visit.id), eq(s.lineItem.organizationId, visit.organizationId), isNull(s.lineItem.cancelledAt))),
  ])
  const facts: VisitService = { kind: visit.kind, isPass, serviceIds: [visit.serviceId, ...lines.map((l) => l.serviceId)] }
  const service = serviceOfVisit(facts, services)
  return { online: picksOnline(facts, services), serviceKey: service?.active ? service.key : undefined }
}
