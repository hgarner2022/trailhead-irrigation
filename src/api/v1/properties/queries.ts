import "server-only"
import { and, asc, eq } from "drizzle-orm"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"

/** A customer's properties in the one order everything reads them in: the first they had, first. A call that names no property gets that one, the one the office's screens start on. */
export const propertiesOfCustomer = (ctx: Pick<Ctx, "db" | "organizationId">, customerId: string) =>
  ctx.db.select().from(s.property).where(and(eq(s.property.customerId, customerId), eq(s.property.organizationId, ctx.organizationId))).orderBy(asc(s.property.createdAt), asc(s.property.id))
