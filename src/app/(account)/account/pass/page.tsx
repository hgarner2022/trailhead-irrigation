import "server-only"
import type { Metadata } from "next"
import { PassEmptyScreen } from "./_screens/PassEmptyScreen"
import { ctxFromAccount } from "@/lib/admin/api-ctx"
import { requireCustomer } from "@/lib/auth/guard"
import { loadInspectionChoice, loadPassPage } from "@/lib/pass/server/pass-page"
import { loadAccountBookLinks } from "@/lib/booking/server/book-links"
import { loadCutoffDays } from "@/lib/settings/server/cutoff-days"
import { loadPassVisits } from "@/lib/catalogue/load"
import { cancelMyVisit } from "../actions"
import { loadAccount } from "../account-data"
import { passOfferFacts } from "../_screens/home-offers-model"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { addInspection, cancelPass, changePreference, startCardUpdate } from "./actions"
import { PassPageScreen } from "./_screens/PassPageScreen"

/** What the sell card knows of a customer with no pass: their yard's zones for the price, their name and the season for the picture. */
async function yardOf(ctx: Awaited<ReturnType<typeof ctxFromAccount>>) {
  const [{ customer, today }, timing] = await Promise.all([loadAccount(ctx), loadSeasonTiming(ctx.organizationId, { database: () => ctx.db })])
  return passOfferFacts(customer, today, timing)
}

export const metadata: Metadata = { title: "Your Season Pass" }
// Always the signed-in customer's own pass, read fresh.
export const dynamic = "force-dynamic"

/** The customer's pass page: sign-in guarded, read through the API with the customer's own principal. */
export default async function PassPage() {
  const principal = await requireCustomer()
  // An admin who opens this page holds no pass of their own; `passes.list` would show them everyone's.
  const ctx = principal.type === "customer" ? await ctxFromAccount() : null
  const data = ctx ? await loadPassPage(ctx, { pickDays: false }) : null
  if (!ctx || !data) return <PassEmptyScreen passVisits={await loadPassVisits(ctx?.organizationId)} yard={ctx ? await yardOf(ctx) : undefined} />
  const { pass, passes, today } = data
  // "Add July inspection": the server's open times for this yard and the saved timing, never sample days
  const inspection = await loadInspectionChoice(ctx, pass)
  // how many days before a visit it can no longer be canceled online (Settings › Services, "Changes online")
  const cutoffDays = await loadCutoffDays(ctx.db, ctx.organizationId)
  return (
    <PassPageScreen
      pass={pass}
      passes={passes}
      today={today}
      cutoffDays={cutoffDays}
      book={await loadAccountBookLinks(ctx.organizationId)}
      onCancel={cancelPass.bind(null, pass.id)}
      onUpdateCard={startCardUpdate.bind(null, pass.id)}
      onChangePreference={changePreference.bind(null, pass.id)}
      timing={inspection.timing}
      inspectionDays={inspection.days}
      onAddInspection={addInspection}
      onCancelVisit={cancelMyVisit}
    />
  )
}
