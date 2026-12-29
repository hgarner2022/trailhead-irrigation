import "server-only"
import type { Ctx } from "@/api/core/context"
import { callApi } from "@/api/core/call"
import { customersGet } from "@/api/v1/customers/handlers"
import { reportsEfficiency } from "@/api/v1/reports/efficiency"
import { reportsProductsAndServices } from "@/api/v1/reports/products-and-services"
import { reportsQuotes } from "@/api/v1/reports/quotes"
import { reportsRevenue } from "@/api/v1/reports/revenue"
import { reportsSeasonPass } from "@/api/v1/reports/season-pass"
import { today } from "@/api/v1/shared"
import type { UnpaidItem } from "@/app/(admin)/admin/_screens/design/reports/aging"
import type { InvoiceContact } from "@/app/(admin)/admin/_screens/invoices/invoice-actions-types"
import { unpaidItemsOf } from "@/app/(admin)/admin/_screens/reports/reports-live"
import { getLiveAdminData } from "@/lib/admin/live"
import { formatPhone } from "@/lib/format/contact"
import type { EfficiencyFacts } from "@/lib/reports/efficiency-facts"
import type { QuoteReportFacts } from "@/lib/reports/quote-facts"
import type { RevenueFacts } from "@/lib/reports/revenue-facts"
import type { SeasonPassFacts } from "@/lib/reports/season-pass-facts"
import type { WorkFacts } from "@/lib/reports/work-facts"
import { loadInvoiceList } from "../invoices/load"

// What the Reports pages read, each through the API's own handlers as the signed-in person: money that came in (`reports.revenue`),
// everything unpaid (the Invoices list's rows and the admin data's jobs, put together by the one translator), work done
// (`reports.productsAndServices`), requests and quotes (`reports.quotes`) the Season Passes (`reports.seasonPass`) and the days and bookings (`reports.efficiency`). Admin only: the
// pages send a tech Home before any of this runs, and every `reports.*` handler refuses one.

/** Money that came in: the app's own payments, Jobber's months and the app's first day. */
export const loadRevenue = async (ctx: Ctx): Promise<RevenueFacts> => callApi(ctx, reportsRevenue, {})

/** Work done: every complete visit on the day it was complete, by service and town, at the price of its lines. */
export const loadWork = async (ctx: Ctx): Promise<WorkFacts> => callApi(ctx, reportsProductsAndServices, {})

/** Each person's days with their visits, and the times customers booked. */
export const loadEfficiency = async (ctx: Ctx): Promise<EfficiencyFacts> => callApi(ctx, reportsEfficiency, {})

/** Requests by the day each came in and what it became; quotes by the day each was sent and how it was answered. */
export const loadQuotes = async (ctx: Ctx): Promise<QuoteReportFacts> => callApi(ctx, reportsQuotes, {})

/** The Season Passes of this season and last. */
export const loadPasses = async (ctx: Ctx): Promise<SeasonPassFacts> => callApi(ctx, reportsSeasonPass, {})

/** Everything unpaid as of today, and today (the Mountain day). */
export async function loadUnpaid(ctx: Ctx): Promise<{ unpaid: UnpaidItem[]; today: string }> {
  const [{ rows }, data] = await Promise.all([loadInvoiceList(ctx), getLiveAdminData(ctx)])
  const day = today(ctx)
  return { unpaid: unpaidItemsOf(rows, data, day), today: day }
}

const MOST_CONTACTS = 40

/** How to reach each customer who owes, for the words of a confirmation (the first name and their number or address), as the Invoices list reads them. */
export async function loadContacts(ctx: Ctx, unpaid: readonly UnpaidItem[]): Promise<Record<string, InvoiceContact>> {
  const ids = [...new Set(unpaid.flatMap((u) => (u.customerId ? [u.customerId] : [])))].slice(0, MOST_CONTACTS)
  const contacts: Record<string, InvoiceContact> = {}
  await Promise.all(
    ids.map(async (id) => {
      const c = await callApi(ctx, customersGet, { id }).catch(() => null)
      if (c) contacts[id] = { first: c.firstName, channel: c.phone ? "text" : "email", phone: c.phone ? formatPhone(c.phone) : "", email: c.email ?? "" }
    }),
  )
  return contacts
}
