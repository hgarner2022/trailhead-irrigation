import "server-only"
import { callApi } from "@/api/core/call"
import { customersMe } from "@/api/v1/portal/me"
import { ctxFromAccount, type CtxDeps } from "@/lib/admin/api-ctx"
import { accountOnFile, type AccountOnFile } from "@/lib/booking/account-on-file"
import { loadServiceArea } from "@/lib/settings/server/service-area"

/**
 * What the booking page may fill in for its visitor: the signed-in customer's own details and properties, read through `customers.me` as that customer (the account's own session, so an admin
 * whose email is also a customer's counts, as `/account` opens for them). Null for everyone else, and null when anything fails: the form then opens as it does for any visitor.
 */
export async function loadAccountOnFile(deps: CtxDeps = {}): Promise<AccountOnFile | null> {
  try {
    const ctx = await ctxFromAccount(deps)
    if (ctx.principal.kind !== "person" || ctx.principal.type !== "customer") return null
    const customer = await callApi(ctx, customersMe, {})
    return accountOnFile(customer, await loadServiceArea(ctx.db, ctx.organizationId))
  } catch {
    return null
  }
}
