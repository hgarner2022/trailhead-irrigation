import "server-only"
import type { Ctx } from "@/api/core/context"
import { callApi } from "@/api/core/call"
import { ApiError } from "@/api/core/errors"
import { conversationsGet } from "@/api/v1/conversations/handlers"
import { customersGet } from "@/api/v1/customers/handlers"
import { customerConversationId } from "@/lib/messaging/conversations"
import { invoicesRows } from "@/api/v1/invoices/rows"
import { quotesList } from "@/api/v1/quotes/handlers"
import { customerPageOf } from "@/app/(admin)/admin/_screens/customer-page-model"
import type { CustomerPageData } from "@/app/(admin)/admin/_screens/design/customer-types"
import { getLiveAdminData } from "@/lib/admin/live"
import type { AdminData, Property } from "@/lib/admin/types"

export interface CustomerPageLoad {
  page: CustomerPageData
  data: AdminData
  /** the first property, for Edit property */
  property?: { id: string; yard: Property }
  /** the customer's newest pass, which the card link hangs on */
  passId?: string
}

/**
 * One customer's page, read through the API as the signed-in person: the customer (a tech reads only the customers of their own visits, and another's reads as not
 * there), their invoices and quotes, and the shaped admin data their jobs, passes, messages and story come from. Null when the customer is not there or not the caller's.
 */
export async function loadCustomerPage(ctx: Ctx, id: string, who: { tech: boolean }): Promise<CustomerPageLoad | null> {
  let customer
  try {
    customer = await callApi(ctx, customersGet, { id })
  } catch (error) {
    if (error instanceof ApiError && (error.code === "not_found" || error.code === "forbidden")) return null
    throw error
  }
  const [data, invoices, quotes, replies] = await Promise.all([
    getLiveAdminData(ctx),
    callApi(ctx, invoicesRows, { customerId: id, limit: 100 }).then((r) => r.data),
    callApi(ctx, quotesList, { customerId: id }).then((r) => r.data).catch(() => []),
    // the customer's own texts to us, from the shared inbox (a customer who never replied has no conversation: not found reads as none)
    callApi(ctx, conversationsGet, { id: customerConversationId(id), limit: 500 }).then((r) => r.messages).catch(() => []),
  ])
  const client = data.clients.find((c) => c.id === id)
  if (!client) return null
  const first = client.properties?.[0]
  const pass = data.passes.find((p) => p.clientId === id && p.status === "active") ?? data.passes.find((p) => p.clientId === id && p.status !== "pending")
  return {
    page: customerPageOf({ client, data, today: ctx.now.toISOString(), invoices, quotes, replies, createdAt: customer.createdAt, tech: who.tech, deletable: customer.deletable }),
    data,
    ...(first ? { property: { id: first.id, yard: first } } : {}),
    ...(pass ? { passId: pass.id } : {}),
  }
}
