import { OWNER, TECH, dayFromToday, ORG_ID } from "./harness/data"
import { expect, orRecover, settled, signIn, sql, test } from "./fixtures"

// Invoices: the list and the invoice page in the live admin, on invoices this file makes for its own customer (Ivy Pruitt), so no other walk-through
// reads or changes what these need. Four invoices: past due, sent, one to pay by check, one to cancel; the tech's own is the fifth.

const IVY = { id: "cus_e2e_ivy", first: "Ivy", last: "Pruitt", email: "ivy.pruitt@e2e-customers.test", phone: "+13035550141", address: "9 Spruce Way" }
const ids = { late: "inv_e2e_ivy_late", out: "inv_e2e_ivy_out", check: "inv_e2e_ivy_check", cancel: "inv_e2e_ivy_cancel", tech: "inv_e2e_ivy_tech" }
const NUMBERS = { late: "INV-2026-0901", out: "INV-2026-0902", check: "INV-2026-0903", cancel: "INV-2026-0904", tech: "INV-2026-0905" }

test.beforeAll(async () => {
  await sql("insert into customer (id, organization_id, first_name, last_name, email, phone) values ($1, $2, $3, $4, $5, $6)", [IVY.id, ORG_ID, IVY.first, IVY.last, IVY.email, IVY.phone])
  await sql("insert into property (id, organization_id, customer_id, address, town, zones) values ($1, $2, $3, $4, 'Erie', 6)", [`prop_${IVY.id}`, ORG_ID, IVY.id, IVY.address])
  const [svc] = await sql<{ id: string }>("select id from service where key = 'repair'")
  const make = async (key: keyof typeof ids, person: string, sentOn: string, dueOn: string) => {
    const job = `job_${ids[key]}`
    const visit = `vis_${ids[key]}`
    await sql("insert into job (id, organization_id, customer_id, property_id, source, sold_on) values ($1, $2, $3, $4, 'office', $5)", [job, ORG_ID, IVY.id, `prop_${IVY.id}`, dayFromToday(-30)])
    await sql("insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status, person_id, scheduled_on, start_time, duration_minutes, stop_order, completed_on) values ($1, $2, $3, $4, $5, $6, 'repair', 'completed', $7, $8, '09:00', 60, 1, $8)", [visit, ORG_ID, job, IVY.id, `prop_${IVY.id}`, svc!.id, person, dayFromToday(-12)])
    await sql("insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price) values ($5, $1, $2, $3, $4, 'Repair', 145)", [ORG_ID, job, svc!.id, visit, `li_${ids[key]}`])
    await sql("insert into invoice (id, organization_id, job_id, customer_id, number, lines, amount, tax, total, sent_on, due_on) values ($1, $2, $3, $4, $5, $6::jsonb, 145, 0, 145, $7, $8)", [ids[key], ORG_ID, job, IVY.id, NUMBERS[key], JSON.stringify([{ name: "Repair", description: null, quantity: 1, unitPrice: 145, taxable: false, visitId: visit }]), sentOn, dueOn])
  }
  await make("late", OWNER.id, dayFromToday(-20), dayFromToday(-6))
  await make("out", OWNER.id, dayFromToday(-2), dayFromToday(12))
  await make("check", OWNER.id, dayFromToday(-1), dayFromToday(13))
  await make("cancel", OWNER.id, dayFromToday(-1), dayFromToday(13))
  await make("tech", TECH.id, dayFromToday(-1), dayFromToday(13))
})

const rowOf = (page: import("playwright/test").Page, key: keyof typeof ids) => page.getByRole("row", { name: new RegExp(NUMBERS[key]) })

test("the office reads the list, opens an invoice, reminds once a day, takes a check and cancels one", async ({ page }) => {
  test.setTimeout(240_000)
  await signIn(page, OWNER.email, "/admin")
  await page.goto("/admin/invoices")
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Invoices" })).toBeVisible()
  await expect(page.getByRole("link", { name: /^Invoices/ }).first()).toBeVisible()
  // each invoice with its status word; the past due one is above the ones still out
  await expect(rowOf(page, "late")).toContainText("Past due")
  await expect(rowOf(page, "out")).toContainText("Invoice sent")
  const order = await page.getByRole("row").allTextContents()
  expect(order.findIndex((t) => t.includes(NUMBERS.late))).toBeLessThan(order.findIndex((t) => t.includes(NUMBERS.out)))
  await page.screenshot({ path: "test-results/invoices-list-1280.png" })

  // the row opens the invoice's own page
  await rowOf(page, "late").getByRole("link", { name: NUMBERS.late }).click()
  await page.waitForURL(`**/admin/invoices/${ids.late}`)
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: NUMBERS.late })).toBeVisible()
  await expect(page.locator("[data-slot=status-pill]", { hasText: "Past due" })).toBeVisible()
  await page.screenshot({ path: "test-results/invoice-past-due-1280.png" })

  // Remind: confirm, send; a second press the same day is not offered and nothing more is queued
  await page.getByRole("button", { name: "Send a payment reminder" }).first().click()
  const dialog = page.getByRole("dialog", { name: "Send a payment reminder" })
  await expect(dialog).toContainText(`invoice ${NUMBERS.late}`)
  await dialog.getByRole("button", { name: "Send the reminder" }).click()
  await orRecover(
    () => expect(page.getByRole("button", { name: "Reminded today" }).first()).toBeDisabled({ timeout: 5_000 }),
    async () => {
      await page.reload()
      await settled(page)
    },
    "after Send the reminder the button still offered another",
  )
  const reminders = await sql<{ n: string }>("select count(*)::text as n from message_log where kind = 'invoice-reminder' and key = $1", [`invoice-${ids.late}-${dayFromToday(0)}`])
  expect(reminders[0]!.n).toBe("1")
  await page.goto("/admin/invoices")
  await settled(page)
  await expect(rowOf(page, "late").getByRole("button", { name: "Reminded today" })).toBeDisabled()

  // a check records one payment and the invoice reads Paid
  await page.goto(`/admin/invoices/${ids.check}`)
  await settled(page)
  await page.getByRole("button", { name: "Collect payment" }).first().click()
  const collect = page.getByRole("dialog", { name: "How is this paid?" })
  await collect.getByRole("textbox", { name: "Check number" }).fill("2210")
  await collect.getByRole("button", { name: "Record the check" }).click()
  await orRecover(
    () => expect(page.locator("[data-slot=status-pill]", { hasText: "Paid" }).first()).toBeVisible({ timeout: 5_000 }),
    async () => {
      await page.reload()
      await settled(page)
    },
    "after Record the check the invoice still read Invoice sent",
  )
  await expect(page.getByRole("region", { name: "Payments" })).toContainText("Check #2210")
  const [pay] = await sql<{ method: string; amount: number; reference: string }>("select method::text, amount, reference from charge where job_id = $1", [`job_${ids.check}`])
  expect(pay).toEqual({ method: "check", amount: 145, reference: "2210" })
  await page.screenshot({ path: "test-results/invoice-paid-1280.png" })

  // cancel keeps the invoice on record
  await page.goto(`/admin/invoices/${ids.cancel}`)
  await settled(page)
  await page.getByRole("button", { name: "More" }).first().click()
  await page.getByRole("menuitem", { name: "Cancel invoice" }).click()
  const cancel = page.getByRole("dialog", { name: "Cancel invoice" })
  await expect(cancel).toContainText("Nobody is notified.")
  await cancel.getByRole("button", { name: "Cancel invoice" }).click()
  await orRecover(
    () => expect(page.locator("[data-slot=status-pill]", { hasText: "Canceled" }).first()).toBeVisible({ timeout: 5_000 }),
    async () => {
      await page.reload()
      await settled(page)
    },
    "after Cancel invoice the invoice still read Invoice sent",
  )
  await page.screenshot({ path: "test-results/invoice-canceled-1280.png" })

  // every state, at 375 and 1280: a viewport capture and a full-page one with the fixed bars let go, so nothing repeats
  const shoot = async (name: string, path: string, size: { width: number; height: number }) => {
    await page.setViewportSize(size)
    await page.goto(path)
    await settled(page)
    await page.waitForTimeout(500)
    await page.screenshot({ path: `test-results/shots/${name}-${size.width}.png` })
    await page.addStyleTag({ content: "[data-slot=record-page-actions]{position:static!important} nav[aria-label=Main]{display:none!important}" })
    await page.screenshot({ path: `test-results/shots/${name}-${size.width}-full.png`, fullPage: true })
  }
  for (const size of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    await shoot("list", "/admin/invoices", size)
    await shoot("sent", `/admin/invoices/${ids.out}`, size)
    await shoot("past-due", `/admin/invoices/${ids.late}`, size)
    await shoot("paid", `/admin/invoices/${ids.check}`, size)
    await shoot("canceled", `/admin/invoices/${ids.cancel}`, size)
  }
  // Cmd+K finds an invoice by its number and opens its page
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto("/admin")
  await settled(page)
  await page.keyboard.press("Control+k")
  await page.getByRole("dialog", { name: "Search" }).getByRole("combobox").fill(NUMBERS.out)
  await page.getByRole("option", { name: new RegExp(NUMBERS.out) }).click()
  await page.waitForURL(`**/admin/invoices/${ids.out}`)
})

test("a tech reads only the invoices of their own visits and has no Remind or Cancel", async ({ page }) => {
  test.setTimeout(120_000)
  await signIn(page, TECH.email, "/admin")
  await page.goto("/admin/invoices")
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Invoices" })).toBeVisible()
  await expect(rowOf(page, "tech")).toBeVisible()
  await expect(rowOf(page, "out")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Remind" })).toHaveCount(0)
  await page.goto(`/admin/invoices/${ids.tech}`)
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: NUMBERS.tech })).toBeVisible()
  await expect(page.getByRole("button", { name: "Collect payment" }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Send a payment reminder" })).toHaveCount(0)
  await page.getByRole("button", { name: "More" }).first().click()
  await expect(page.getByRole("menuitem", { name: "Cancel invoice" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  for (const w of [375, 1280]) {
    await page.setViewportSize({ width: w, height: w === 375 ? 812 : 800 })
    await page.goto(`/admin/invoices/${ids.tech}`)
    await settled(page)
    await page.waitForTimeout(500)
    await page.screenshot({ path: `test-results/shots/tech-${w}.png` })
    await page.goto("/admin/invoices")
    await settled(page)
    await page.screenshot({ path: `test-results/shots/tech-list-${w}.png` })
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`/admin/invoices/${ids.tech}`)
  await settled(page)
  // another person's invoice does not open
  await page.goto(`/admin/invoices/${ids.out}`)
  await settled(page)
  await expect(page.getByText(NUMBERS.out)).toHaveCount(0)
})
