import { CUSTOMERS, INVOICE, OWNER, VISIT_IDS, dayFromToday } from "./harness/data"
import { expect, payLink, payStripeSession, postStripe, quoteLink, settled, signIn, sql, stripeCalls, test, visitLink, openHomeLine } from "./fixtures"

// 1. A customer signs in by emailed link and reads their account.
test("a customer asks for a sign-in link, signs in, reads Home and Visits and opens a visit", async ({ page }) => {
  const maya = CUSTOMERS.maya
  await page.goto("/account/sign-in")
  await page.getByRole("textbox", { name: "Email" }).fill(maya.email)
  await page.getByRole("button", { name: "Email me a link" }).click()
  // The page says the link was sent whatever practice mode did with it; the proof that nothing went out is the guard spec and the log below.
  await page.waitForURL("**/account/sign-in/sent**")

  await signIn(page, maya.email)
  await expect(page.getByRole("heading", { level: 1, name: "Your Trailhead account" })).toBeVisible()
  await expect(page.getByText("Repair · 412 Briggs St, Erie")).toBeVisible()
  await expect(page.getByRole("region", { name: "Visits" }).getByText("$145 · Paid")).toBeVisible()

  await page.getByRole("navigation", { name: "Your account" }).getByRole("link", { name: "Visits" }).click()
  await expect(page.getByRole("region", { name: "Coming up" })).toContainText("Sprinkler repair")
  await expect(page.getByRole("region", { name: "Past" })).toContainText("$145 · Paid")

  await page.getByRole("region", { name: "Coming up" }).getByRole("link").first().click()
  await expect(page).toHaveURL(new RegExp(`/account/visits/${VISIT_IDS.mayaComing}`))
  await expect(page.getByRole("heading", { level: 1, name: "Repair" })).toBeVisible()
  await expect(page.getByText("412 Briggs St, Erie")).toBeVisible()

  // The sign-in email was asked for and never sent: practice mode dropped it before Resend.
  const mail = await sql<{ n: string }>("select count(*)::text as n from message_log where status = 'sent'")
  expect(mail[0]?.n).toBe("0")
})

// The second open day of the month on show; when the month has only one left (the last days of a month), the first open day of the next.
async function secondOpenDay(dialog: import("playwright/test").Locator): Promise<void> {
  const days = dialog.getByRole("grid").getByRole("button", { disabled: false })
  await expect(days.first()).toBeVisible()
  if ((await days.count()) > 1) return days.nth(1).click()
  await dialog.getByRole("button", { name: "Next month" }).click()
  await days.first().click()
}

// 2. A customer picks another day AND an exact time for a visit; the account and the office show that time at once.
test("a customer picks another day and an exact time, and sees it on Home and the visit page; the office sees it too", async ({ page, browser }) => {
  await signIn(page, CUSTOMERS.dana.email)
  await page.goto(`/account/visits/${VISIT_IDS.danaComing}`)
  const [before] = await sql<{ scheduled_on: string }>("select scheduled_on::text from visit where id = $1", [VISIT_IDS.danaComing])

  // The button and the sheet are "Pick another day and time": the one calendar, each open day a button, the times under it.
  await page.getByRole("button", { name: "Pick another day and time" }).click()
  const dialog = page.getByRole("dialog", { name: "Pick another day and time" })
  await secondOpenDay(dialog)
  // a button that waits for a time, then names the day and the time
  await expect(dialog.getByRole("button", { name: "Tap a time" })).toBeDisabled()
  const time = dialog.locator("label").filter({ hasText: /^\d{1,2}:\d{2} (am|pm)/ }).nth(1)
  const clock = await time.innerText()
  await time.click()
  await dialog.getByRole("button", { name: /^Move it to .* at / }).click()
  await expect(page.getByRole("dialog", { name: /^Moved to .* at / })).toBeVisible()

  const [after] = await sql<{ scheduled_on: string; start_time: string; start_chosen_by: string }>("select scheduled_on::text, start_time::text, start_chosen_by from visit where id = $1", [VISIT_IDS.danaComing])
  expect(after?.scheduled_on).not.toBe(before?.scheduled_on)
  expect(after?.start_chosen_by).toBe("customer")
  const start = after!.start_time.slice(0, 5)
  const [h, m] = start.split(":").map(Number)
  const phrase = `${(h! % 12) || 12}:${String(m).padStart(2, "0")} ${h! < 12 ? "am" : "pm"}`
  expect(clock).toContain(phrase)

  // Home and the visit page say the exact time at once, and never promise a window
  await page.goto("/account")
  await expect(page.getByRole("main")).toContainText(`at ${phrase}`)
  await expect(page.getByRole("main")).not.toContainText("the day before")
  await page.goto(`/account/visits/${VISIT_IDS.danaComing}`)
  await expect(page.getByRole("main")).toContainText(`at ${phrase}`)
  await expect(page.getByRole("main")).not.toContainText("the day before")

  // the office's Schedule has the visit at that time
  const office = await (await browser.newContext()).newPage()
  await signIn(office, OWNER.email, "/admin")
  await office.goto(`/admin/schedule?view=list&visit=${VISIT_IDS.danaComing}`)
  await expect(office.getByText(phrase).first()).toBeVisible()
  await office.context().close()
})

test("a customer moves a repair to another day and an exact time from the link in a text, with no sign-in", async ({ page }) => {
  await page.goto(visitLink(VISIT_IDS.mayaComing, CUSTOMERS.maya.id))
  await expect(page.getByRole("heading", { level: 1, name: "Repair" })).toBeVisible()
  await expect(page.getByText("To pick another day, text")).toHaveCount(0)
  await page.getByRole("button", { name: "Pick another day and time" }).click()
  const dialog = page.getByRole("dialog", { name: "Pick another day and time" })
  await secondOpenDay(dialog)
  await dialog.locator("label").filter({ hasText: /^\d{1,2}:\d{2} (am|pm)/ }).nth(1).click()
  const move = dialog.getByRole("button", { name: /^Move it to .* at / })
  const phrase = (await move.innerText()).match(/\d{1,2}:\d{2} (am|pm)/)![0]
  await move.click()
  await expect(page.getByRole("dialog", { name: /^Moved to .* at / })).toBeVisible()
  const [after] = await sql<{ start_time: string; start_chosen_by: string; status: string }>("select start_time::text, start_chosen_by, status::text from visit where id = $1", [VISIT_IDS.mayaComing])
  expect(after).toMatchObject({ start_chosen_by: "customer", status: "scheduled" })
  await page.reload()
  await expect(page.getByRole("main")).toContainText(`at ${phrase}`)
})

test("a customer cancels a visit and the office sees the change on Home", async ({ page, browser }) => {
  await signIn(page, CUSTOMERS.leo.email)
  await page.goto(`/account/visits/${VISIT_IDS.leoComing}`)
  await page.getByRole("button", { name: "Cancel visit" }).click()
  await page.getByRole("dialog", { name: "Cancel your sprinkler repair?" }).getByRole("button", { name: "Cancel visit" }).click()
  await expect(page.getByRole("dialog", { name: "Canceled. We sent you a note." })).toBeVisible()
  await expect.poll(async () => (await sql<{ status: string }>("select status::text from visit where id = $1", [VISIT_IDS.leoComing]))[0]?.status).toBe("cancelled")

  const office = await (await browser.newContext()).newPage()
  await signIn(office, OWNER.email, "/admin")
  await openHomeLine(office, "updates")
  await expect(office.getByRole("link", { name: /Customer change: Leo Brandt canceled Sprinkler repair/ })).toBeVisible()
  await office.context().close()
})

// 3. A customer opens an invoice's pay link and pays; the money arrives as a signed webhook.
test("a customer opens the pay link, is handed to Stripe, and the signed webhook marks the invoice paid", async ({ page }) => {
  await page.goto(payLink(INVOICE.id))
  await expect(page.getByRole("heading", { level: 1, name: "Your invoice" })).toBeVisible()
  await expect(page.getByText(`invoice ${INVOICE.number}`)).toBeVisible()
  await expect(page.getByText("$145").first()).toBeVisible()

  await page.getByRole("button", { name: "Pay $145 by card" }).click()
  await page.waitForURL(/checkout\.stripe\.com\/c\/pay\/(cs_test_e2e_\d+)/)
  const sessionId = page.url().match(/cs_test_e2e_\d+/)?.[0]
  expect(sessionId).toBeTruthy()

  const session = (await stripeCalls()).filter((c) => c.path === "/v1/checkout/sessions").at(-1)
  expect(session?.form["line_items[0][price_data][unit_amount]"]).toBe("14500")
  expect(session?.form["metadata[invoiceId]"]).toBe(INVOICE.id)
  expect(session?.form["success_url"]).toContain(`/pay/${INVOICE.id}/paid`)

  const response = await postStripe({
    id: "evt_e2e_priya_paid", object: "event", type: "checkout.session.completed", api_version: "2025-01-01", created: Math.floor(Date.now() / 1000),
    data: { object: { id: sessionId, object: "checkout.session", mode: "payment", payment_status: "paid", payment_intent: "pi_e2e_priya", customer: "cus_e2e_stripe", metadata: { purpose: "invoice", invoiceId: INVOICE.id } } },
  })
  expect(response.status).toBe(200)
  await expect.poll(async () => (await sql<{ paid_on: string | null }>("select paid_on::text from invoice where id = $1", [INVOICE.id]))[0]?.paid_on, { timeout: 20_000 }).not.toBeNull()
  const payments = await sql<{ amount: number; method: string }>("select amount, method from charge where job_id = (select job_id from invoice where id = $1)", [INVOICE.id])
  expect(payments).toEqual([{ amount: 145, method: "card_now" }])

  // The same link now says it is paid, and the customer finds the receipt in their account.
  await page.goto(payLink(INVOICE.id))
  await expect(page.getByText(/paid/i).first()).toBeVisible()
  await signIn(page, CUSTOMERS.priya.email)
  await page.getByRole("region", { name: "Visits" }).getByRole("link", { name: "Receipt" }).click()
  await expect(page).toHaveURL(/\/account\/receipts\//)
  await expect(page.getByText("$145").first()).toBeVisible()
})

// 3b. A customer with a card on file pays an open invoice in one tap: exactly the invoice's total, off-session, one payment, the invoice paid, the receipt.
test("a customer with a card on file pays the invoice in one tap, once", async ({ page }) => {
  const id = "cus_e2e_onfile"
  const invoiceId = "inv_e2e_onfile"
  const jobId = "job_e2e_onfile"
  await sql("insert into customer (id, organization_id, first_name, last_name, email, phone, stripe_customer_id, stripe_payment_method_id, card_brand, card_last4) values ($1, 'org_trailhead', 'Rosa', 'Lind', 'rosa.lind@e2e-customers.test', '+13035550120', 'cus_e2e_rosa', 'pm_e2e_rosa', 'visa', '4242')", [id])
  await sql("insert into property (id, organization_id, customer_id, address, town, zones) values ($1, 'org_trailhead', $2, '14 Aspen Ct', 'Erie', 6)", [`prop_${id}`, id])
  await sql("insert into job (id, organization_id, customer_id, property_id, source, sold_on) values ($1, 'org_trailhead', $2, $3, 'office', $4)", [jobId, id, `prop_${id}`, dayFromToday(-10)])
  await sql("insert into line_item (id, organization_id, job_id, name, unit_price) values ('li_e2e_onfile', 'org_trailhead', $1, 'Repair', 160)", [jobId])
  await sql(
    "insert into invoice (id, organization_id, job_id, customer_id, number, lines, amount, tax, total, sent_on, due_on) values ($1, 'org_trailhead', $2, $3, 'INV-2026-0091', $4::jsonb, 160, 0, 160, $5, $6)",
    [invoiceId, jobId, id, JSON.stringify([{ name: "Repair", description: null, quantity: 1, unitPrice: 160, taxable: false, visitId: null }]), dayFromToday(-1), dayFromToday(13)],
  )

  await page.goto(payLink(invoiceId))
  await expect(page.getByRole("button", { name: "Use a different card" })).toBeVisible()
  await page.getByRole("button", { name: "Pay $160 with Visa ending 4242" }).click()
  await page.waitForURL(new RegExp(`/pay/${invoiceId}/paid$`))

  const charges = (await stripeCalls()).filter((c) => c.path === "/v1/payment_intents" && c.form["metadata[invoiceId]"] === invoiceId)
  expect(charges).toHaveLength(1)
  expect(charges[0]!.form).toMatchObject({ amount: "16000", customer: "cus_e2e_rosa", payment_method: "pm_e2e_rosa", off_session: "true", confirm: "true", "metadata[purpose]": "invoice-card" })
  const payments = await sql<{ amount: number; method: string }>("select amount, method from charge where job_id = $1", [jobId])
  expect(payments).toEqual([{ amount: 160, method: "card_on_file" }])
  expect((await sql<{ paid_on: string | null }>("select paid_on::text from invoice where id = $1", [invoiceId]))[0]?.paid_on).not.toBeNull()
  expect(await sql("select id from message_log where customer_id = $1 and kind = 'receipt'", [id])).toHaveLength(1)

  // The same link now says it is paid, with no button to pay again.
  await page.goto(payLink(invoiceId))
  await expect(page.locator("[data-slot=pay-paid]")).toBeVisible()
  await expect(page.getByRole("button", { name: /Pay \$160/ })).toHaveCount(0)
})

// 9. A customer opens the link in a quote's text, with no sign-in, and approves: the quote becomes a job exactly once and Home shows it.
// The office screens for making and sending a quote are not built yet (the handler tests walk them), so the sent quote is written the way `quotes.send` leaves it: lines frozen, sent today.
test("a customer opens a quote's signed link, approves it, and the office sees the job and a Home row", async ({ page, browser }) => {
  const tom = CUSTOMERS.tom
  const quote = { id: "quo_e2e_tom", number: "Q-2099-0001" }
  const lines = JSON.stringify([{ name: "Roofline lights", description: "Front of the house.", quantity: 1, unitPrice: 900, taxable: false }, { name: "Porch columns", description: null, quantity: 1, unitPrice: 300, taxable: false }])
  await sql(
    "insert into quote (id, organization_id, customer_id, property_id, number, created_by, service_name, lines, amount, tax, total, created_on, sent_on, sent_via) values ($1, 'org_trailhead', $2, $3, $4, $5, 'Christmas lights', $6::jsonb, 1200, 0, 1200, $7, $7, 'none')",
    [quote.id, tom.id, `prop_${tom.id}`, quote.number, OWNER.email, lines, dayFromToday(-1)],
  )

  // a wrong token and another number open the quote link's own not-found page, and decide nothing
  await page.goto(quoteLink(quote.id, quote.number).replace(/token=.{4}/, "token=xxxx"))
  await expect(page.getByRole("heading", { level: 1, name: "We can't open that quote" })).toBeVisible()
  await page.goto(quoteLink(quote.id, "Q-2099-0002"))
  await expect(page.getByRole("heading", { level: 1, name: "We can't open that quote" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0)

  await page.goto(quoteLink(quote.id, quote.number))
  await expect(page.getByRole("heading", { level: 1, name: "Your quote" })).toBeVisible()
  await expect(page.getByText(`Hi Tom, here is quote ${quote.number} for Christmas lights at 77 Powers Ln.`)).toBeVisible()
  await expect(page.getByText("Roofline lights")).toBeVisible()
  await expect(page.getByText("$1,200").first()).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/)

  await page.getByRole("button", { name: "Approve" }).dblclick()
  await expect(page.getByText("Approved", { exact: true })).toBeVisible()
  await expect.poll(async () => (await sql<{ n: string }>("select count(*)::text as n from job where quote_id = $1", [quote.id]))[0]?.n).toBe("1")
  const [approved] = await sql<{ outcome: string; decided_by: string }>("select outcome, decided_by from quote where id = $1", [quote.id])
  expect(approved).toEqual({ outcome: "approved", decided_by: "customer" })

  // reopening the same link says approved, and nothing more is made
  await page.reload()
  await expect(page.getByText("Approved", { exact: true })).toBeVisible()
  expect((await sql<{ n: string }>("select count(*)::text as n from job where quote_id = $1", [quote.id]))[0]?.n).toBe("1")

  const office = await (await browser.newContext()).newPage()
  await signIn(office, OWNER.email, "/admin")
  await settled(office)
  await openHomeLine(office, "updates")
  await expect(office.getByRole("link", { name: new RegExp(`Tom Okafor approved quote ${quote.number}, \\$1,200`) })).toBeVisible()
  await office.context().close()
})

// 9b. A quote that asks for a deposit: "Approve and pay" hands the customer to Stripe, a closed card page approves nothing, and the payment approves the quote exactly once,
// whether the customer's return or the webhook comes first. The sent quote is written the way `quotes.send` leaves it, with its deposit fixed as dollars.
test("a customer approves a quote with a deposit by paying it: nothing is approved until the payment went through, and it is approved and recorded once", async ({ page, browser }) => {
  const grace = CUSTOMERS.grace
  const quote = { id: "quo_e2e_grace_deposit", number: "Q-2099-0003" }
  const lines = JSON.stringify([{ name: "Roofline lights", description: "Front of the house.", quantity: 1, unitPrice: 900, taxable: false }, { name: "Porch columns", description: null, quantity: 1, unitPrice: 300, taxable: false }])
  await sql(
    "insert into quote (id, organization_id, customer_id, property_id, number, created_by, service_name, lines, amount, tax, total, deposit_amount, created_on, sent_on, sent_via) values ($1, 'org_trailhead', $2, $3, $4, $5, 'Christmas lights', $6::jsonb, 1200, 0, 1200, 300, $7, $7, 'none')",
    [quote.id, grace.id, `prop_${grace.id}`, quote.number, OWNER.email, lines, dayFromToday(-1)],
  )
  const link = quoteLink(quote.id, quote.number)
  const jobs = async () => (await sql<{ n: string }>("select count(*)::text as n from job where quote_id = $1", [quote.id]))[0]?.n
  const deposits = () => sql<{ amount: number; method: string; status: string }>("select amount, method, status::text from charge where customer_id = $1 and stripe_payment_intent_id = 'pi_e2e_grace_deposit'", [grace.id])

  await page.goto(link)
  await expect(page.getByRole("heading", { level: 1, name: "Your quote" })).toBeVisible()
  await expect(page.getByText("Deposit due when you approve")).toBeVisible()
  await expect(page.locator("dl").filter({ hasText: "Deposit due when you approve" }).getByText("$300", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toHaveCount(0)

  // Approve and pay: the customer is handed to Stripe's card page for exactly the deposit
  await page.getByRole("button", { name: "Approve and pay $300" }).click()
  await page.waitForURL(/checkout\.stripe\.com\/c\/pay\/(cs_test_e2e_\d+)/)
  const sessionId = page.url().match(/cs_test_e2e_\d+/)?.[0]
  expect(sessionId).toBeTruthy()
  const session = (await stripeCalls()).filter((c) => c.method === "POST" && c.path === "/v1/checkout/sessions").at(-1)
  expect(session?.form["mode"]).toBe("payment")
  expect(session?.form["line_items[0][price_data][unit_amount]"]).toBe("30000")
  expect(session?.form["line_items[0][price_data][product_data][name]"]).toBe(`Deposit for quote ${quote.number}`)
  expect(session?.form["metadata[purpose]"]).toBe("quote")
  expect(session?.form["metadata[quoteId]"]).toBe(quote.id)
  expect(session?.form["saved_payment_method_options[payment_method_save]"]).toBe("enabled")
  expect(session?.form["success_url"]).toContain(`/quote/${quote.number}?token=`)
  expect(session?.form["success_url"]).toMatch(/&paid=1$/)

  // the customer closes the card page and comes back, even to the address a payer is returned to: nothing is approved and nothing is written
  await page.goto(`${link}&paid=1`)
  await expect(page.getByRole("button", { name: "Approve and pay $300" })).toBeVisible()
  expect(await jobs()).toBe("0")
  expect(await deposits()).toEqual([])
  // pressing again hands back the same card page, never a second one
  await page.getByRole("button", { name: "Approve and pay $300" }).click()
  await page.waitForURL(new RegExp(`checkout\\.stripe\\.com/c/pay/${sessionId}$`))
  expect((await stripeCalls()).filter((c) => c.method === "POST" && c.path === "/v1/checkout/sessions" && c.form["metadata[quoteId]"] === quote.id)).toHaveLength(1)

  // the customer pays, and is back on the quote page before any webhook has arrived: the page reads the session and says what is true
  await payStripeSession(sessionId!, "pi_e2e_grace_deposit")
  await page.goto(`${link}&paid=1`)
  await expect(page.getByText("Approved", { exact: true })).toBeVisible()
  await expect(page.getByText(/^We sent a receipt for your \$300 deposit to g\*\*\*@e2e-customers\.test\.$/)).toBeVisible()
  await expect(page.getByRole("link", { name: "View the receipt" })).toBeVisible()
  await expect(page.getByRole("button", { name: /Approve/ })).toHaveCount(0)
  expect(await jobs()).toBe("1")
  expect(await deposits()).toEqual([{ amount: 300, method: "card_now", status: "succeeded" }])
  const [approved] = await sql<{ outcome: string; decided_by: string; job_id: string; deposit_payment_id: string | null }>("select outcome, decided_by, job_id, deposit_payment_id from quote where id = $1", [quote.id])
  expect(approved).toMatchObject({ outcome: "approved", decided_by: "customer" })
  expect(approved?.deposit_payment_id).toBeTruthy()

  // the webhook arrives afterwards, twice: still one job and one payment, on that job
  for (const id of ["evt_e2e_grace_deposit", "evt_e2e_grace_deposit"]) {
    const response = await postStripe({
      id, object: "event", type: "checkout.session.completed", api_version: "2025-01-01", created: Math.floor(Date.now() / 1000),
      data: { object: { id: sessionId, object: "checkout.session", mode: "payment", status: "complete", payment_status: "paid", payment_intent: "pi_e2e_grace_deposit", customer: "cus_e2e_stripe", amount_total: 30000, metadata: { purpose: "quote", quoteId: quote.id } } },
    })
    expect(response.status).toBe(200)
  }
  await page.reload()
  await expect(page.getByText("Approved", { exact: true })).toBeVisible()
  expect(await jobs()).toBe("1")
  expect(await deposits()).toHaveLength(1)
  expect(await sql<{ amount: number }>("select amount from charge where job_id = $1", [approved!.job_id])).toEqual([{ amount: 300 }])

  // the office: the Home row for the approval, and the job reads the deposit as paid toward its total
  const office = await (await browser.newContext()).newPage()
  await signIn(office, OWNER.email, "/admin")
  await settled(office)
  await openHomeLine(office, "updates")
  await expect(office.getByRole("link", { name: new RegExp(`Grace Lindqvist approved quote ${quote.number}, \\$1,200`) })).toBeVisible()
  await office.context().close()
})

