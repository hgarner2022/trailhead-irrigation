import { ORG_ID, OWNER, VISIT_IDS, dayFromToday } from "./harness/data"
import { expect, settled, signIn, sql, test } from "./fixtures"

// The job page in each state the seeded records give (a visit scheduled, a visit today, paid, an invoice out, past due), at 1280 and at 375: the page opens by its
// address, reads what the visit and the money are, and has no sideways scroll on a phone. The screenshots (viewport, and the full page with the bottom bars made
// static) are written to test-results for a person to look at beside the prototype's stories. The two invoiced jobs are the ones invoices.spec.ts makes.

const jobOfVisit = async (visitId: string) => (await sql<{ id: string }>("select job_id as id from visit where id = $1", [visitId]))[0]?.id
const jobOfInvoice = async (invoiceId: string) => (await sql<{ id: string }>("select job_id as id from invoice where id = $1", [invoiceId]))[0]?.id

// Nora Quill's own jobs (no other spec reads them): waiting on a quote, canceled, a priced job with a canceled line, and a repair with a return visit and a note.
const NORA = { id: "cus_e2e_nora", first: "Nora", last: "Quill", email: "nora.quill@e2e-customers.test", phone: "+13035550151", address: "21 Aspen Ct" }
const NJ = { quote: "job_e2e_nora_quote", canceled: "job_e2e_nora_canceled", cut: "job_e2e_nora_cut", two: "job_e2e_nora_two" }

test.beforeAll(async () => {
  await sql("insert into customer (id, organization_id, first_name, last_name, email, phone) values ($1, $2, $3, $4, $5, $6)", [NORA.id, ORG_ID, NORA.first, NORA.last, NORA.email, NORA.phone])
  await sql("insert into property (id, organization_id, customer_id, address, town, zones) values ($1, $2, $3, $4, 'Erie', 6)", [`prop_${NORA.id}`, ORG_ID, NORA.id, NORA.address])
  const [svc] = await sql<{ id: string }>("select id from service where key = 'repair'")
  // a job that needs a quote is not sold yet (jobs.create with needsQuote leaves sold_on empty and the source is the site)
  const job = (id: string, needsQuote = false) => sql("insert into job (id, organization_id, customer_id, property_id, source, sold_on) values ($1, $2, $3, $4, $5, $6)", [id, ORG_ID, NORA.id, `prop_${NORA.id}`, needsQuote ? "site" : "office", needsQuote ? null : dayFromToday(-8)])
  const visit = (id: string, jobId: string, status: string, on: string, time: string) =>
    sql("insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status, person_id, scheduled_on, start_time, duration_minutes, stop_order, completed_on) values ($1, $2, $3, $4, $5, $6, 'repair', $7, $8, $9, $10, 60, 1, $11)", [id, ORG_ID, jobId, NORA.id, `prop_${NORA.id}`, svc!.id, status, OWNER.id, on, time, status === "completed" ? on : null])
  const line = (id: string, jobId: string, name: string, price: number, visitId: string | null, cancelled = false) =>
    sql(`insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price${cancelled ? ", cancelled_at" : ""}) values ($1, $2, $3, $4, $5, $6, $7${cancelled ? ", now()" : ""})`, [id, ORG_ID, jobId, svc!.id, visitId, name, price])
  await job(NJ.quote, true)
  await line("li_nora_quote", NJ.quote, "Sprinkler system installation", 0, null)
  await job(NJ.canceled)
  await visit("vis_nora_canceled", NJ.canceled, "cancelled", dayFromToday(5), "10:00")
  await line("li_nora_canceled", NJ.canceled, "Repair", 145, "vis_nora_canceled", true)
  await job(NJ.cut)
  await visit("vis_nora_cut", NJ.cut, "scheduled", dayFromToday(2), "10:00")
  await line("li_nora_cut_a", NJ.cut, "Repair", 145, "vis_nora_cut")
  await line("li_nora_cut_b", NJ.cut, "Drip zone", 200, null, true)
  await job(NJ.two)
  await visit("vis_nora_two_a", NJ.two, "completed", dayFromToday(-4), "09:00")
  await visit("vis_nora_two_b", NJ.two, "scheduled", dayFromToday(3), "14:00")
  await line("li_nora_two_a", NJ.two, "Repair", 145, "vis_nora_two_a")
  await line("li_nora_two_b", NJ.two, "Return visit", 95, "vis_nora_two_b")
  await sql("insert into event (id, organization_id, about, about_id, customer_id, job_id, kind, detail, who) values ('evt_e2e_nora_note', $1, 'job', $2, $3, $2, 'note', $4::jsonb, $5)", [ORG_ID, NJ.two, NORA.id, JSON.stringify({ text: "Zone 4 head is cracked; bring a spare for the return visit." }), OWNER.email])
})

const STATES: { name: string; job: () => Promise<string | undefined>; reads: RegExp; notContains?: RegExp }[] = [
  { name: "scheduled", job: () => jobOfVisit(VISIT_IDS.mayaComing), reads: /Move/ },
  { name: "today", job: () => jobOfVisit(VISIT_IDS.chrisToday), reads: /Mark complete/ },
  { name: "paid", job: () => jobOfVisit("vis_e2e_maya_past"), reads: /Paid in full/ },
  { name: "invoice-out", job: () => jobOfInvoice("inv_e2e_ivy_out"), reads: /Invoice INV-2026-0902/ },
  { name: "needs-a-quote", job: async () => NJ.quote, reads: /Needs a quote/, notContains: /Sold/ },
  { name: "canceled", job: async () => NJ.canceled, reads: /Canceled/ },
  { name: "canceled-line", job: async () => NJ.cut, reads: /Drip zone/ },
  { name: "two-visits-and-a-note", job: async () => NJ.two, reads: /Zone 4 head is cracked/ },
  { name: "past-due", job: () => jobOfInvoice("inv_e2e_ivy_late"), reads: /Past due since/ },
]

for (const state of STATES) {
  test(`the job page reads ${state.name} at 1280 and 375 with no sideways scroll`, async ({ page }) => {
    await signIn(page, OWNER.email, "/admin")
    const jobId = await state.job()
    test.skip(!jobId, "the record this state reads is made by another spec that did not run")
    for (const [width, height] of [[1280, 800], [375, 812]] as const) {
      await page.setViewportSize({ width, height })
      await page.goto(`/admin/jobs/${jobId}`)
      await settled(page)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await expect(page.locator('[data-slot="record-page"]')).toContainText(state.reads)
      if (state.notContains) await expect(page.locator('[data-slot="record-page"]')).not.toContainText(state.notContains)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `${state.name} at ${width}: sideways scroll`).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `test-results/job-${state.name}-${width}.png` })
      await page.addStyleTag({ content: "[data-slot=admin-tabbar]{display:none !important}[data-slot=record-page-actions]{position:static !important}" })
      await page.screenshot({ path: `test-results/job-${state.name}-${width}-full.png`, fullPage: true })
    }
  })
}

// The prototype's one-visit page: no Visits card (the band is the visit's facts and the header acts on it), the Property card with the yard's facts and an Edit,
// Past visits at the street from the property's earlier complete visits, and What's included; a job with two visits has the Visits card.
test("a one-visit job has no Visits card, and its aside has the Property and the Past visits at the street", async ({ page }) => {
  await signIn(page, OWNER.email, "/admin")
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`/admin/jobs/${NJ.cut}`)
  await settled(page)
  await expect(page.getByRole("region", { name: "Visits", exact: true })).toHaveCount(0)
  const property = page.getByRole("region", { name: "Property" })
  await expect(property).toContainText("Zones")
  await expect(property).toContainText("Must be home")
  await expect(property.getByRole("button", { name: "Edit" })).toBeVisible()
  // Nora's other job has a complete visit at this same property
  const past = page.getByRole("region", { name: /^Past visits at / })
  await expect(past.getByRole("link", { name: /repair/i })).toHaveAttribute("href", `/admin/jobs/${NJ.two}`)
  await page.goto(`/admin/jobs/${NJ.two}`)
  await settled(page)
  await expect(page.getByRole("region", { name: "Visits", exact: true })).toBeVisible()
})

// One unpaid rule (`src/lib/money/unpaid.ts`): only complete, unpaid work is unpaid. A job with one complete visit ($145) and one still scheduled ($95) says $145 unpaid in the band and in Billing, with its
// Total still $240; a job with nothing complete shows no Unpaid figure in Billing, only that nothing is to bill yet.
test("the job page says only complete, unpaid work is unpaid", async ({ page }) => {
  await signIn(page, OWNER.email, "/admin")
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`/admin/jobs/${NJ.two}`)
  await settled(page)
  const band = page.locator("[data-slot=summary-band]")
  await expect(band).toContainText("$240")
  await expect(band).toContainText("$145 unpaid")
  await expect(band).not.toContainText("$240 unpaid")
  const billing = page.locator("#billing-h").locator("xpath=ancestor::section[1]")
  await expect(billing).toContainText("$145 unpaid")
  await expect(billing).not.toContainText("$240 unpaid")

  const open = await jobOfVisit(VISIT_IDS.mayaComing)
  test.skip(!open, "the record this state reads is made by another spec that did not run")
  await page.goto(`/admin/jobs/${open}`)
  await settled(page)
  const nothing = page.locator("#billing-h").locator("xpath=ancestor::section[1]")
  await expect(nothing).toContainText("Nothing to bill until the visit is complete.")
  await expect(nothing).not.toContainText("Unpaid")
})
