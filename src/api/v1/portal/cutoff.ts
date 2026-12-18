import "server-only"
import { withinCutoff } from "@/lib/portal/change-day"
import { cutoffRefusal } from "@/lib/portal/words"
import { loadCompany } from "@/lib/settings/server/company"
import { loadCutoffDays } from "@/lib/settings/server/cutoff-days"
import type { Ctx } from "../../core/context"
import { ApiError } from "../../core/errors"

/** Whether the caller is a customer acting on their own account (a signed-in customer), the only caller the 24-hour rule holds. Staff and keys are not held to it. */
export const isCustomerCaller = (ctx: Pick<Ctx, "principal">): boolean => ctx.principal.kind === "person" && ctx.principal.type === "customer"

/** Refuses a customer a change to a booked day that is inside the cut-off, with the words the screen shows (the rule itself is `withinCutoff`, its closed days the saved setting). */
export async function assertBeforeCutoff(ctx: Ctx, visit: { status: string; scheduledOn: string | null }): Promise<void> {
  if (!isCustomerCaller(ctx) || visit.status !== "scheduled" || !visit.scheduledOn) return
  if (withinCutoff(visit, ctx.now, await loadCutoffDays(ctx.db, ctx.organizationId))) throw new ApiError("unprocessable", cutoffRefusal(await loadCompany(ctx.db, ctx.organizationId)))
}
