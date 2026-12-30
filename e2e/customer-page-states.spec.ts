import { OWNER, dayFromToday, ORG_ID } from "./harness/data"
import { expect, settled, signIn, sql, test } from "./fixtures"

// The Customer page in four states on the live route, seeded in SQL for customers of this file only: a Season Pass holder with a card, a customer with an invoice out, one past due and a
// payment, a customer with nothing yet, and the More menu and the Property card in Edit. Each is shot after loading at 375 and 1280 (the viewport, and the full page with the fixed bars
// let go), to test-results/shots/customer-<state>-<width>[-full].png.

const PASS = { id: "cus_e2e_ines", first: "Ines", last: "Marlow", email: "ines.marlow@e2e-customers.test", phone: "+13035550161", address: "41 Aspen Ct" }
const BILL = { id: "cus_e2e_otis", first: "Otis", last: "Fenwick", email: "otis.fenwick@e2e-customers.test", phone: "+13035550162", address: "7 Mesa Dr" }
const NEW = { id: "cus_e2e_pia", first: "Pia", last: "Lindgren", email: "pia.lindgren@e2e-customers.test", phone: "+13035550163", address: "3 Birch Way" }
const ONE = "on conflict do nothing"

const person = (c: typeof PASS, card = false) =>
  sql(`insert into customer (id, organization_id, first_name, last_name, email, phone${card ? ", stripe_payment_method_id, card_brand, card_last4, card_expires" : ""}) values ($1, $2, $3, $4, $5, $6${card ? ", 'pm_e2e', 'visa', '4242', '2028-08'" : ""}) ${ONE}`, [c.id, ORG_ID, c.first, c.last, c.email, c.phone])
const yard = (c: typeof PASS) => sql(`insert into property (id, organization_id, customer_id, address, town, zones, controller) values ($1, $2, $3, $4, 'Erie', 8, 'Rachio 3, garage') ${ONE}`, [`prop_${c.id}`, ORG_ID, c.id, c.address])

test.beforeAll(async () => {
  const [svc] = await sql<{ id: string }>("select id from service where key = 'repair'")
  const service = svc!.id
  // the Season Pass holder
  await person(PASS, true)
  await yard(PASS)
  const pass = `job_${PASS.id}`
  await sql(`insert into job (id, organization_id, customer_id, property_id, source, sold_on, season, pass_number) values ($1, $2, $3, $4, 'checkout', $5, 2027, 'TH-2027-9101') ${ONE}`, [pass, ORG_ID, PASS.id, `prop_${PASS.id}`, dayFromToday(-20)])
  await sql(`insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status, person_id, scheduled_on, start_time, duration_minutes, stop_order) values ($1, $2, $3, $4, $5, $6, 'turn-on', 'scheduled', $7, $8, '09:00', 60, 1) ${ONE}`, [`vis_${PASS.id}_a`, ORG_ID, pass, PASS.id, `prop_${PASS.id}`, service, OWNER.id, dayFromToday(5)])
  await sql(`insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status) values ($1, $2, $3, $4, $5, $6, 'blowout', 'unscheduled') ${ONE}`, [`vis_${PASS.id}_b`, ORG_ID, pass, PASS.id, `prop_${PASS.id}`, service])
  await sql(`insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price) values ($1, $2, $3, $4, $5, 'Spring turn-on', 145) ${ONE}`, [`li_${PASS.id}_a`, ORG_ID, pass, service, `vis_${PASS.id}_a`])
  await sql(`insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price) values ($1, $2, $3, $4, $5, 'Fall blowout', 95) ${ONE}`, [`li_${PASS.id}_b`, ORG_ID, pass, service, `vis_${PASS.id}_b`])

  // the customer with money: an invoice out, one past due and a check
  await person(BILL)
  await yard(BILL)
  const money = async (key: string, num: string, sentOn: string, dueOn: string, paid: boolean) => {
    const job = `job_${BILL.id}_${key}`
    const visit = `vis_${BILL.id}_${key}`
    await sql(`insert into job (id, organization_id, customer_id, property_id, source, sold_on) values ($1, $2, $3, $4, 'office', $5) ${ONE}`, [job, ORG_ID, BILL.id, `prop_${BILL.id}`, dayFromToday(-40)])
    await sql(`insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status, person_id, scheduled_on, start_time, duration_minutes, stop_order, completed_on) values ($1, $2, $3, $4, $5, $6, 'repair', 'completed', $7, $8, '09:00', 60, 1, $8) ${ONE}`, [visit, ORG_ID, job, BILL.id, `prop_${BILL.id}`, service, OWNER.id, dayFromToday(-15)])
    await sql(`insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price) values ($1, $2, $3, $4, $5, 'Repair', 145) ${ONE}`, [`li_${BILL.id}_${key}`, ORG_ID, job, service, visit])
    if (paid) {
      await sql(`insert into charge (id, organization_id, job_id, visit_id, customer_id, paid_on, amount, status, method, reference) values ($1, $2, $3, $4, $5, $6, 145, 'succeeded', 'check', '2210') ${ONE}`, [`ch_${BILL.id}_${key}`, ORG_ID, job, visit, BILL.id, dayFromToday(-10)])
    } else {
      await sql(`insert into invoice (id, organization_id, job_id, customer_id, number, lines, amount, tax, total, sent_on, due_on) values ($1, $2, $3, $4, $5, $6::jsonb, 145, 0, 145, $7, $8) ${ONE}`, [`inv_${BILL.id}_${key}`, ORG_ID, job, BILL.id, num, JSON.stringify([{ name: "Repair", description: null, quantity: 1, unitPrice: 145, taxable: false, visitId: visit }]), sentOn, dueOn])
    }
  }
  await money("out", "INV-2026-0931", dayFromToday(-2), dayFromToday(12), false)
  await money("late", "INV-2026-0930", dayFromToday(-20), dayFromToday(-6), false)
  await money("paid", "", "", "", true)

  // a customer with nothing yet
  await person(NEW)
  await yard(NEW)
})

const shoot = async (page: import("playwright/test").Page, name: string, path: string, prepare?: (width: number) => Promise<void>) => {
  for (const size of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size)
    await page.goto(path)
    await settled(page)
    await page.waitForTimeout(500)
    await prepare?.(size.width)
    await page.screenshot({ path: `test-results/shots/customer-${name}-${size.width}.png` })
    await page.addStyleTag({ content: "[data-slot=record-page-actions]{position:static!important} nav[aria-label=Main]{display:none!important}" })
    await page.screenshot({ path: `test-results/shots/customer-${name}-${size.width}-full.png`, fullPage: true })
  }
}

test("the office reads a Season Pass holder, money rows, a new customer, the More menu and the yard in Edit", async ({ page }) => {
  test.setTimeout(300_000)
  await signIn(page, OWNER.email, "/admin")

  await page.goto(`/admin/customers/${PASS.id}`)
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Ines Marlow" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Season Pass", exact: true })).toBeVisible()
  await expect(page.getByText("Visa 4242")).toBeVisible()
  // open work only: nothing is unpaid
  await expect(page.locator("[data-slot=summary-band]")).toContainText("Nothing unpaid")
  await shoot(page, "pass", `/admin/customers/${PASS.id}`)

  await page.goto(`/admin/customers/${BILL.id}`)
  await settled(page)
  const billing = page.locator("#billing-h").locator("xpath=ancestor::section[1]")
  await expect(billing).toContainText("$290 unpaid")
  await expect(billing).toContainText("INV-2026-0930")
  await expect(billing).toContainText("Past due")
  await expect(billing).toContainText("Check #2210")
  await shoot(page, "money", `/admin/customers/${BILL.id}`)

  await page.goto(`/admin/customers/${NEW.id}`)
  await settled(page)
  await expect(page.getByText("No jobs yet")).toBeVisible()
  await shoot(page, "new", `/admin/customers/${NEW.id}`)

  // the two buttons that start something for this customer do start it (an old redirect once sent both back to this page)
  await page.goto(`/admin/customers/${NEW.id}`)
  await settled(page)
  await page.locator("#jobs-h").locator("xpath=ancestor::section[1]").getByRole("button", { name: "New job" }).click()
  await expect(page.getByRole("dialog")).toContainText("What are we doing?")
  await page.keyboard.press("Escape")
  await page.goto(`/admin/customers/${NEW.id}`)
  await settled(page)
  await page.getByRole("button", { name: "More" }).first().click()
  await page.getByRole("menuitem", { name: "New quote" }).click()
  await page.waitForURL(/\/admin\/quotes\?new=1/)
  await expect(page.getByRole("dialog")).toContainText("What is this for?")

  await shoot(page, "more", `/admin/customers/${PASS.id}`, async () => {
    await page.getByRole("button", { name: "More" }).first().click()
    await expect(page.getByRole("menuitem", { name: "Edit" })).toBeVisible()
  })
  await shoot(page, "property-edit", `/admin/customers/${PASS.id}`, async () => {
    await page.locator("#property-h").locator("xpath=ancestor::section[1]").getByRole("button", { name: "Edit" }).click()
    await expect(page.getByLabel("Zones")).toBeVisible()
  })

  // the job page of the Season Pass (nothing complete: no Unpaid figure) and the lists' Money and Unpaid columns, for the same customers
  await page.goto(`/admin/jobs/job_${PASS.id}`)
  await settled(page)
  const passBilling = page.locator("#billing-h").locator("xpath=ancestor::section[1]")
  await expect(passBilling).toContainText("Nothing to bill until the visit is complete.")
  await expect(passBilling).not.toContainText("Unpaid")
  await shoot(page, "job-pass", `/admin/jobs/job_${PASS.id}`)
  await shoot(page, "jobs-list", "/admin/jobs")
  await shoot(page, "customers-list", "/admin/customers")
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto("/admin/customers")
  await settled(page)
  await page.getByPlaceholder("Search by name").fill("Fenwick")
  await expect(page.getByRole("row", { name: /Otis Fenwick/ })).toContainText("$290")
  await page.getByPlaceholder("Search by name").fill("Marlow")
  // the pass holder has nothing unpaid (a dash, never "$0") and carries the Season Pass chip and the Active status
  const ines = page.getByRole("row", { name: /Ines Marlow/ })
  await expect(ines).not.toContainText("$")
  await expect(ines).toContainText("Season Pass 20")
  await expect(ines).toContainText("Active")
})
