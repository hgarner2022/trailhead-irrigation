import { CUSTOMERS, OWNER, TECH, dayFromToday, ORG_ID } from "./harness/data"
import { expect, orRecover, settled, signIn, sql, test } from "./fixtures"

// The Customer page in the live admin (`/admin/customers/<id>`), which replaced the customer side panel. The office opens a customer from the list, edits the yard, adds a
// note, edits the details and starts New job from the page; a tech opens their own customer (no money, no edit) and is refused another's. The customer is this file's own (Wren
// Calloway) so no other walk-through reads or changes what these need.

const WREN = { id: "cus_e2e_wren", first: "Wren", last: "Calloway", email: "wren.calloway@e2e-customers.test", phone: "+13035550151", address: "17 Larkspur Ln" }

test.beforeAll(async () => {
  await sql("insert into customer (id, organization_id, first_name, last_name, email, phone) values ($1, $2, $3, $4, $5, $6)", [WREN.id, ORG_ID, WREN.first, WREN.last, WREN.email, WREN.phone])
  await sql("insert into property (id, organization_id, customer_id, address, town, zones) values ($1, $2, $3, $4, 'Erie', 6)", [`prop_${WREN.id}`, ORG_ID, WREN.id, WREN.address])
  const [svc] = await sql<{ id: string }>("select id from service where key = 'repair'")
  await sql("insert into job (id, organization_id, customer_id, property_id, source, sold_on) values ($1, $2, $3, $4, 'office', $5)", [`job_${WREN.id}`, ORG_ID, WREN.id, `prop_${WREN.id}`, dayFromToday(-3)])
  await sql("insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status, person_id, scheduled_on, start_time, duration_minutes, stop_order) values ($1, $2, $3, $4, $5, $6, 'repair', 'scheduled', $7, $8, '09:00', 60, 1)", [`vis_${WREN.id}`, ORG_ID, `job_${WREN.id}`, WREN.id, `prop_${WREN.id}`, svc!.id, OWNER.id, dayFromToday(4)])
  await sql("insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price) values ($1, $2, $3, $4, $5, 'Repair', 145)", [`li_${WREN.id}`, ORG_ID, `job_${WREN.id}`, svc!.id, `vis_${WREN.id}`])
})

const shoot = async (page: import("playwright/test").Page, name: string, path: string) => {
  for (const size of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size)
    await page.goto(path)
    await settled(page)
    await page.waitForTimeout(500)
    await page.screenshot({ path: `test-results/shots/${name}-${size.width}.png` })
    await page.addStyleTag({ content: "[data-slot=record-page-actions]{position:static!important} nav[aria-label=Main]{display:none!important}" })
    await page.screenshot({ path: `test-results/shots/${name}-${size.width}-full.png`, fullPage: true })
  }
}

test("the office opens a customer from the list, edits the yard and the details, adds a note and starts New job from the page", async ({ page }) => {
  test.setTimeout(240_000)
  await signIn(page, OWNER.email, "/admin")
  await page.goto("/admin/customers")
  await settled(page)
  await page.getByPlaceholder("Search by name").fill("Calloway")
  await page.getByRole("link", { name: "Wren Calloway" }).click()
  await page.waitForURL(`**/admin/customers/${WREN.id}`)
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Wren Calloway" })).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Jobs" })).toContainText("Repair")
  await expect(page.getByRole("heading", { name: "Property" })).toBeVisible()

  // the older address opens the page too
  await page.goto(`/admin/customers?customer=${WREN.id}`)
  await page.waitForURL(`**/admin/customers/${WREN.id}`)
  await settled(page)

  // the yard: Edit opens its fields in place, Save sends what changed
  const property = page.getByRole("region", { name: "Property" })
  await property.getByRole("button", { name: "Edit" }).click()
  await property.getByLabel("Zones").fill("9")
  await property.getByRole("button", { name: "Save" }).click()
  await orRecover(
    async () => expect((await sql<{ zones: number }>("select zones from property where id = $1", [`prop_${WREN.id}`]))[0]?.zones).toBe(9),
    async () => undefined,
    "the yard's zones were not saved",
  )
  await expect(property).toContainText("9")

  // a note joins the story
  await page.getByRole("button", { name: /Add note/ }).click()
  await page.getByRole("textbox", { name: /note/i }).fill("Gate sticks, lift while pulling.")
  await page.getByRole("button", { name: /^(Save|Add)/ }).last().click()
  await expect.poll(async () => (await sql<{ n: string }>("select count(*)::text as n from event where customer_id = $1 and kind = 'note'", [WREN.id]))[0]?.n).toBe("1")

  // the details: name, phone and email
  await page.getByRole("button", { name: "More" }).first().click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  const edit = page.getByRole("dialog", { name: "Edit" })
  await edit.getByRole("textbox", { name: "Email" }).fill("wren.c@e2e-customers.test")
  await edit.getByRole("button", { name: "Save" }).click()
  await expect.poll(async () => (await sql<{ email: string }>("select email from customer where id = $1", [WREN.id]))[0]?.email).toBe("wren.c@e2e-customers.test")

  // New job from the page, for this customer
  await page.getByRole("button", { name: "New job" }).first().click()
  const sheet = page.getByRole("dialog", { name: "New job" })
  await sheet.getByRole("combobox", { name: "What are we doing?" }).selectOption({ label: "Sprinkler repair visit" })
  await sheet.getByRole("button", { name: "Add job" }).click()
  await page.waitForURL(/\/admin\/jobs/, { timeout: 15_000 })
  expect((await sql<{ n: string }>("select count(*)::text as n from job where customer_id = $1", [WREN.id]))[0]?.n).toBe("2")

  await shoot(page, "customer", `/admin/customers/${WREN.id}`)
})

test("a tech opens their own customer without the money or any edit, and another's customer is not there", async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page, TECH.email, "/admin")
  await page.goto(`/admin/customers/${CUSTOMERS.grace.id}`)
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Grace Lindqvist" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Billing" })).toHaveCount(0)
  await expect(page.getByText("Card on file")).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Property" }).getByRole("button", { name: "Edit" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Record phone opt-out" })).toHaveCount(0)
  await shoot(page, "customer-tech", `/admin/customers/${CUSTOMERS.grace.id}`)
  await page.goto(`/admin/customers/${CUSTOMERS.henry.id}`)
  await settled(page)
  await expect(page.getByText("That page is not here.")).toBeVisible()
  await expect(page.getByText("Henry Ostrom")).toHaveCount(0)
})
