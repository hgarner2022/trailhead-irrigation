import { OWNER, VISIT_IDS } from "./harness/data"
import { expect, settled, signIn, sql, test } from "./fixtures"

// The job page in each state the seeded records give (a visit scheduled, a visit today, paid, an invoice out, past due), at 1280 and at 375: the page opens by its
// address, reads what the visit and the money are, and has no sideways scroll on a phone. The screenshots (viewport, and the full page with the bottom bars made
// static) are written to test-results for a person to look at beside the prototype's stories. The two invoiced jobs are the ones invoices.spec.ts makes.

const jobOfVisit = async (visitId: string) => (await sql<{ id: string }>("select job_id as id from visit where id = $1", [visitId]))[0]?.id
const jobOfInvoice = async (invoiceId: string) => (await sql<{ id: string }>("select job_id as id from invoice where id = $1", [invoiceId]))[0]?.id

const STATES: { name: string; job: () => Promise<string | undefined>; reads: RegExp }[] = [
  { name: "scheduled", job: () => jobOfVisit(VISIT_IDS.mayaComing), reads: /Scheduled/ },
  { name: "today", job: () => jobOfVisit(VISIT_IDS.chrisToday), reads: /Mark complete/ },
  { name: "paid", job: () => jobOfVisit("vis_e2e_maya_past"), reads: /Paid in full/ },
  { name: "invoice-out", job: () => jobOfInvoice("inv_e2e_ivy_out"), reads: /Invoice INV-2026-0902/ },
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
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `${state.name} at ${width}: sideways scroll`).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `test-results/job-${state.name}-${width}.png` })
      await page.addStyleTag({ content: "[data-slot=admin-tab-bar],[data-slot=record-page-actions]{position:static !important}" })
      await page.screenshot({ path: `test-results/job-${state.name}-${width}-full.png`, fullPage: true })
    }
  })
}
