import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { loadCompany } from "@/lib/settings/server/company"
import type { Metadata } from "next"
import { cancelMyVisit, changeMyTime, holdMyTime } from "./actions"
import { customerCtx, loadAccount, loadNewestPass } from "./account-data"
import { HomeScreen } from "./_screens/HomeScreen"
import { NotACustomer } from "./_screens/NotACustomer"
import { loadTimeOffers } from "@/lib/portal/server/reschedule"
import { nextRow, portalTimeline } from "@/lib/portal/timeline"
import { loadCatalogue } from "@/lib/catalogue/load"
import { loadAccountBookLinks } from "@/lib/booking/server/book-links"
import { bookingCatalogue } from "@/lib/booking/services"
import { passVisitsFrom } from "@/lib/season-pass"

export const metadata: Metadata = { title: "Your account" }
// Always the signed-in customer's own account, read fresh.
export const dynamic = "force-dynamic"

/** Home: the invoice to pay, the next visit with Reschedule and Cancel visit, the Season Pass card; with nothing coming up, what Ryan offers now from the catalogue Settings holds. */
export default async function AccountHomePage() {
  const ctx = await customerCtx()
  if (!ctx) return <NotACustomer />
  const { customer, jobs, today } = await loadAccount(ctx)
  const timing = await loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })
  const next = nextRow(portalTimeline(customer, jobs, today, timing))
  const [offers, passData, rows] = await Promise.all([next?.visit.reschedule === "yes" ? loadTimeOffers(ctx, [next.id]) : {}, customer.hasHeldPass ? loadNewestPass(ctx) : null, next ? null : loadCatalogue(ctx.organizationId)])
  return <HomeScreen timing={timing} book={await loadAccountBookLinks(ctx.organizationId, rows)} company={await loadCompany()} customer={customer} jobs={jobs} today={today} pass={passData?.pass ?? null} otherPasses={passData?.others} offers={offers} onRescheduleTime={changeMyTime} onHold={holdMyTime} onCancel={cancelMyVisit} {...(rows ? { catalogue: bookingCatalogue(rows), passVisits: passVisitsFrom(rows) } : {})} />
}
