import { COMPANY_NUMBER, CUSTOMERS, ORG_ID, OWNER, TECH, VISIT_IDS, dayFromToday, workdayFromToday } from "./harness/data"
import { drainQueue, expect, orRecover, postTwilio, settled, signIn, sql, test, openHomeLine } from "./fixtures"

test.beforeEach(async ({ page }) => {
  await signIn(page, OWNER.email, "/admin")
})

// 4. The office creates a customer and a job with New job, schedules it and sees it on the Schedule and on Home.
test("New job makes a customer and a scheduled job that shows on the Schedule and Home", async ({ page }) => {
  const today = dayFromToday(0)
  await page.getByRole("button", { name: "New job" }).click()
  const sheet = page.getByRole("dialog", { name: "New job" })
  await sheet.getByRole("button", { name: "New customer" }).click()
  await sheet.getByRole("textbox", { name: "First name" }).fill("Walter")
  await sheet.getByRole("textbox", { name: "Last name" }).fill("Pemberton")
  await sheet.getByRole("textbox", { name: "Street" }).fill("14 Aspen Way")
  await sheet.getByRole("textbox", { name: "Phone" }).fill("303-555-0177")
  await sheet.getByRole("textbox", { name: "Email" }).fill("walter.pemberton@e2e-customers.test")
  await sheet.getByRole("combobox", { name: "What are we doing?" }).selectOption({ label: "Sprinkler repair" })
  // The day is the one calendar behind the Day field; pick today on it.
  await sheet.getByRole("button", { name: /^Day, / }).click()
  await sheet.getByRole("grid").getByRole("button", { name: new RegExp(`^${new Date(`${today}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}(,|$)`) }).click()
  await sheet.getByRole("button", { name: "Add job" }).click()
  // On a weekend the office is told Ryan does not work that day, nothing is made, and the second press books it.
  if ([0, 6].includes(new Date(`${today}T12:00:00Z`).getUTCDay())) {
    await expect(sheet.getByText("Ryan does not work that day. Book it anyway?")).toBeVisible()
    expect(await sql("select id from customer where first_name = 'Walter' and last_name = 'Pemberton'")).toEqual([])
    await sheet.getByRole("button", { name: "Add job" }).click()
  }

  // Add job lands on the job's own page: its service as the title, who it is for under it, the visit scheduled and the line at $145.
  await orRecover(
    async () => {
      await page.waitForURL(/\/admin\/jobs\/[^/?]+$/, { timeout: 5_000 })
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Sprinkler repair")
      // the paragraph, because the browser tab says "Repair for Walter Pemberton" too
      await expect(page.locator("p").filter({ hasText: "for Walter Pemberton" })).toBeVisible()
      // a one-visit job has no Visits card: the band holds the visit's facts and the header acts on the visit (it is today, so Mark complete leads)
      await expect(page.getByRole("button", { name: "Mark complete" })).toBeVisible()
      await expect(page.getByRole("region", { name: "Visits", exact: true })).toHaveCount(0)
      await expect(page.locator('[data-slot="summary-band"]')).toContainText("Aspen Way")
      await expect(page.getByRole("region", { name: "What's included" })).toContainText("$145")
    },
    async () => {
      const [made] = await sql<{ id: string }>("select j.id from job j join customer c on c.id = j.customer_id where c.first_name = 'Walter' and c.last_name = 'Pemberton'")
      await page.goto(`/admin/jobs/${made?.id}`)
      await settled(page)
    },
    "after Add job the job page did not open",
  )
  const jobPath = new URL(page.url()).pathname

  await page.goto(`/admin/schedule?view=day&day=${today}`)

  await settled(page)
  await expect(page.getByRole("button", { name: /Aspen Way, Sprinkler repair, Erie/ })).toBeVisible()
  await page.goto("/admin")
  await settled(page)
  await expect(page.getByRole("tabpanel", { name: "By job" }).getByRole("button", { name: /Walter · Erie Sprinkler repair/ })).toBeVisible()

  // From the job page: Mark complete (the visit is today, so it leads), How is this paid?, a check; the page reads Paid in full.
  await page.goto(jobPath)
  await settled(page)
  // The repair's checklist is on the page (the visit's own copy is made when it is first read): tick a step, reload, it is still ticked.
  await expect(page.getByRole("heading", { name: "Checklist · 0 of 5" })).toBeVisible()
  await page.getByRole("checkbox", { name: "Find the problem" }).check()
  await expect(page.getByRole("heading", { name: "Checklist · 1 of 5" })).toBeVisible()
  await page.reload()
  await settled(page)
  await expect(page.getByRole("checkbox", { name: "Find the problem" })).toBeChecked()
  await page.getByRole("button", { name: "Mark complete" }).click()
  await page.getByRole("dialog", { name: "Mark complete" }).getByRole("button", { name: "Mark complete" }).click()
  await orRecover(
    () => expect(page.getByRole("dialog", { name: "How is this paid?" })).toBeVisible({ timeout: 5_000 }),
    async () => {
      await page.reload()
      await settled(page)
      await page.getByRole("button", { name: "Collect $145" }).click()
    },
    "after Mark complete the job page did not ask how it is paid",
  )
  const pay = page.getByRole("dialog", { name: "How is this paid?" })
  await pay.getByRole("textbox", { name: "Check number" }).fill("2210")
  await pay.getByRole("button", { name: "Record $145 paid" }).click()
  await expect(pay.getByText("Paid, check").first()).toBeVisible()
  // the browser tab still names the record after the actions
  await expect(page).toHaveTitle(/^Sprinkler repair for .+ · Trailhead admin$/)
  await page.reload()
  await settled(page)
  await expect(page.getByRole("region", { name: "Billing" })).toContainText("Paid in full")
  // The job's story is what the real screens wrote: added by the office, scheduled, marked complete and paid by check.
  const story = page.getByRole("region", { name: "Notes and history" })
  await expect(story).toContainText(/Sprinkler repair added by the office/)
  await expect(story).toContainText(/Sprinkler repair scheduled for/)
  await expect(story).toContainText(/Sprinkler repair marked complete/)
  await expect(story).toContainText(/\$145 paid by check/)
  await page.screenshot({ path: "test-results/job-walkthrough-paid-1280.png", fullPage: true })
})

// 5. The office marks a visit done and records a check; the job reads paid.
test("Mark done then a check payment: the visit and the job read paid, and the receipt is kept as not sent", async ({ page }) => {
  await page.goto(`/admin?visit=${VISIT_IDS.chrisToday}`)
  await settled(page)
  const panel = page.getByRole("dialog", { name: "Chris Alder" })
  await panel.getByRole("button", { name: "Mark complete" }).click()
  await page.getByRole("dialog", { name: "Mark complete" }).getByRole("button", { name: "Mark complete" }).click()
  await orRecover(
    () => expect(panel.getByRole("heading", { name: "How is this paid?" })).toBeVisible({ timeout: 5_000 }),
    async () => {
      await page.reload()
      await settled(page)
      await panel.getByRole("button", { name: "Collect $145" }).click()
    },
    "after Mark done the visit still read Scheduled",
  )
  await panel.getByRole("textbox", { name: "Check number" }).fill("1043")
  await panel.getByRole("button", { name: "Record $145 paid" }).click()
  await expect(panel.getByText("Paid, check").first()).toBeVisible()

  const [payment] = await sql<{ method: string; amount: number; reference: string; status: string }>("select method, amount, reference, status from charge where customer_id = $1", [CUSTOMERS.chris.id])
  expect(payment).toEqual({ method: "check", amount: 145, reference: "1043", status: "succeeded" })

  // Practice mode: the receipt email was written to the log and never sent, and the screen says so in words.
  await drainQueue()
  const [receipt] = await sql<{ status: string; error: string }>("select status::text, error from message_log where customer_id = $1 and kind = 'receipt'", [CUSTOMERS.chris.id])
  expect(receipt).toEqual({ status: "skipped", error: "contact nobody" })
  await page.reload()
  await settled(page)
  await expect(page.getByRole("dialog", { name: "Chris Alder" }).getByRole("region", { name: "Messages" })).toContainText("Not sent")

  await page.goto("/admin/jobs")

  await settled(page)
  await expect(page.getByRole("row", { name: /Chris Alder/ })).toContainText("Paid, check")
})

// 6. The office sells a Season Pass from New job, with no card.
test("selling a Season Pass with no card makes the pass job and its two visits", async ({ page }) => {
  await page.goto("/admin/jobs")
  await settled(page)
  await page.getByRole("button", { name: "New job" }).click()
  const sheet = page.getByRole("dialog", { name: "New job" })
  await sheet.getByRole("button", { name: "New customer" }).click()
  await sheet.getByRole("textbox", { name: "First name" }).fill("Rosa")
  await sheet.getByRole("textbox", { name: "Last name" }).fill("Delgado")
  await sheet.getByRole("textbox", { name: "Street" }).fill("2 Pass Ln")
  await sheet.getByRole("textbox", { name: "Phone" }).fill("303-555-0178")
  await sheet.getByRole("textbox", { name: "Email" }).fill("rosa.delgado@e2e-customers.test")
  await sheet.getByRole("combobox", { name: "What are we doing?" }).selectOption({ label: "Season Pass" })
  await sheet.getByRole("radio", { name: "At each visit, check, Venmo or cash" }).check()
  await sheet.getByRole("checkbox", { name: "Terms read and accepted" }).check()
  await sheet.getByRole("button", { name: "Sell pass" }).click()

  const row = page.getByRole("row", { name: /Rosa Delgado/ })
  await orRecover(
    async () => {
      await expect(row).toContainText("Season Pass", { timeout: 5_000 })
      await expect(row).toContainText("$260")
    },
    async () => {
      await page.reload()
      await settled(page)
    },
    "after Sell pass the Jobs list did not show the new pass",
  )

  // The row opens the pass job's page: "Season Pass <year>" as the title, its two visits as rows that open in place (the prototype's pass page), the season in its own card.
  await row.getByRole("button", { name: /^Season Pass/ }).click()
  await page.waitForURL(/\/admin\/jobs\/[^/?]+$/)
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/^Season Pass \d{4}$/)
  await expect(page.getByRole("region", { name: "Season Pass" })).toBeVisible()
  const passVisits = page.getByRole("region", { name: "Visits", exact: true })
  await expect(passVisits.locator("[data-slot=trip-row]")).toHaveCount(2)
  await expect(passVisits.locator("[data-slot=trip-row][data-open=true]")).toHaveCount(1)
  await page.screenshot({ path: "test-results/job-pass-1280.png", fullPage: true })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.reload()
  await settled(page)
  await page.screenshot({ path: "test-results/job-pass-375.png" })
  await page.addStyleTag({ content: "[data-slot=admin-tabbar]{display:none !important}[data-slot=record-page-actions]{position:static !important}" })
  await page.screenshot({ path: "test-results/job-pass-375-full.png", fullPage: true })
  // with the turn-on scheduled at a time, the page shows the day and the time at both widths
  const [turnOn] = await sql<{ id: string }>("select v.id from visit v join job j on j.id = v.job_id join customer c on c.id = j.customer_id where c.first_name = 'Rosa' and v.kind = 'turn-on'")
  await sql("update visit set scheduled_on = $2, start_time = '10:00', status = 'scheduled', person_id = $3 where id = $1", [turnOn!.id, dayFromToday(20), OWNER.id])
  await page.reload()
  await settled(page)
  await page.screenshot({ path: "test-results/job-pass-timed-375.png" })
  await page.addStyleTag({ content: "[data-slot=admin-tabbar]{display:none !important}[data-slot=record-page-actions]{position:static !important}" })
  await page.screenshot({ path: "test-results/job-pass-timed-375-full.png", fullPage: true })
  await expect(page.locator('[data-slot="summary-cell"]').first()).toContainText(/10 am|10:00|to 12 pm/)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.reload()
  await settled(page)
  await page.screenshot({ path: "test-results/job-pass-timed-1280.png", fullPage: true })

  const visits = await sql<{ kind: string }>("select v.kind::text from visit v join job j on j.id = v.job_id join customer c on c.id = j.customer_id where c.first_name = 'Rosa' and j.season is not null order by v.kind")
  expect(visits.map((v) => v.kind).sort()).toEqual(["blowout", "turn-on"])
  await page.goto("/admin")
  await settled(page)
  await openHomeLine(page, "updates")
  await expect(page.getByText("New Season Pass: Rosa, Erie, 8 zones")).toBeVisible()
  // The confirmation is in the log, never sent.
  await drainQueue()
  const sent = await sql<{ n: string }>("select count(*)::text as n from message_log m join customer c on c.id = m.customer_id where c.first_name = 'Rosa' and m.status <> 'skipped'")
  expect(sent[0]?.n).toBe("0")
})

// 7. A customer texts the company number; the office sees it and replies, and practice mode keeps the reply from going out.
test("an inbound text shows in Messages with the unread badge and a Home row, and the reply is blocked and recorded", async ({ page }) => {
  const tom = CUSTOMERS.tom
  const response = await postTwilio("/api/webhooks/twilio", { From: tom.phone, To: COMPANY_NUMBER, Body: "Can you come Thursday instead?", MessageSid: `SMe2e${Date.now()}`, NumMedia: "0" })
  expect(response.status).toBe(200)

  await page.goto("/admin")

  await settled(page)
  await expect(page.getByRole("button", { name: /^Messages, \d+ unread$/ })).toBeVisible()
  await openHomeLine(page, "texts")
  await expect(page.getByRole("link", { name: /Customer text: Tom Okafor texted: Can you come Thursday instead\?/ })).toBeVisible()

  await page.getByRole("button", { name: /^Messages/ }).click()
  const inbox = page.getByRole("dialog", { name: "Messages" })
  await inbox.getByRole("button", { name: /Tom Okafor/ }).click()
  const thread = page.getByRole("dialog", { name: "Tom Okafor" })
  await expect(thread.getByText("Can you come Thursday instead?").first()).toBeVisible()
  await thread.getByRole("textbox", { name: "Text to Tom" }).fill("Thursday works, see you then.")
  await thread.getByRole("button", { name: "Send the text" }).click()

  await expect.poll(async () => (await sql<{ status: string; error: string }>("select status::text, error from message_log where customer_id = $1 and kind = 'note'", [tom.id]))[0]).toEqual({ status: "skipped", error: "contact nobody" })

  // The thread keeps the reply as it is stored, "Not sent", on the next read too; it never reads "Sent" and it does not go away.
  const reply = thread.getByRole("listitem").filter({ hasText: "Thursday works, see you then." })
  await expect(reply).toContainText("Not sent")
  await expect(reply).not.toContainText("Sent ·")
  await page.waitForTimeout(1_500)
  await page.reload()
  await settled(page)
  await page.getByRole("button", { name: /^Messages/ }).click()
  await page.getByRole("dialog", { name: "Messages" }).getByRole("button", { name: /Tom Okafor/ }).click()
  await expect(page.getByRole("dialog", { name: "Tom Okafor" }).getByRole("listitem").filter({ hasText: "Thursday works, see you then." })).toContainText("Not sent")

  // The customer's own page lists it as not sent.
  await page.goto(`/admin/customers/${tom.id}`)
  await settled(page)
  await orRecover(
    () => expect(page.getByRole("region", { name: "Messages" })).toContainText("Not sent", { timeout: 5_000 }),
    async () => {
      await page.waitForTimeout(2_000)
      await page.reload()
      await settled(page)
    },
    "the customer's page still read the reply as Queued",
  )
  await expect(page.getByRole("region", { name: "Messages" })).toContainText("Not sent")
})

// 11. A post on the website's contact form is kept as a request (Hannah, Dec 8 2026) and walks the whole way: it is a request on Home and in Requests, opening it marks it seen, Send a quote makes the customer
// and a Draft quote, the quote is priced and sent, the customer opens the signed link and approves, and the quote reads Approved with the job it made linked from it, and Home opens the quote.
test("A contact form post becomes a request, a quote the customer approves, and a job", async ({ page, browser }) => {
  const email = "gwen.alder.e2e@gmail.com"
  const before = await sql<{ customers: number; jobs: number }>("select (select count(*) from customer)::int as customers, (select count(*) from job)::int as jobs")
  const answer = await page.request.post("/api/contact", { multipart: { name: "Gwen Alder", email, phone: "970-555-0143", address: "5 Elk Way, Erie", service: "Christmas lights", message: "The roofline, two stories." } })
  expect(answer.ok()).toBe(true)
  const [saved] = await sql<{ id: string; first_name: string; source: string; customer_id: string | null; became_quote_id: string | null }>("select id, first_name, source, customer_id, became_quote_id from request where email = $1", [email])
  expect(saved).toMatchObject({ first_name: "Gwen", source: "contact-form", customer_id: null, became_quote_id: null })
  expect(await sql<{ customers: number; jobs: number }>("select (select count(*) from customer)::int as customers, (select count(*) from job)::int as jobs")).toEqual(before)

  // Home shows it, and the row opens the request's own page
  await page.goto("/admin")
  await settled(page)
  await openHomeLine(page, "requests")
  await page.getByRole("link", { name: /New request from Gwen Alder, Christmas lights/ }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/requests/${saved!.id}$`))
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Gwen Alder")
  await expect(page.getByText("The roofline, two stories.")).toBeVisible()
  // opening it marked it seen, once
  await expect.poll(async () => (await sql<{ seen: boolean }>("select seen_at is not null as seen from request where id = $1", [saved!.id]))[0]?.seen).toBe(true)

  // the list has it, read as Seen now
  await page.goto("/admin/requests")
  await settled(page)
  await expect(page.getByRole("button", { name: "Gwen Alder" })).toBeVisible()

  // Send a quote adds Gwen as a customer and makes a Draft quote, and takes the office to it
  await page.getByRole("button", { name: "Gwen Alder" }).click()
  await page.getByRole("button", { name: "Send a quote" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Send a quote" }).click()
  await expect(page).toHaveURL(/\/admin\/quotes\/[^/?]+/)
  const [made] = await sql<{ id: string; number: string; customer_id: string }>("select id, number, customer_id from quote where request_id = $1", [saved!.id])
  expect(made).toBeTruthy()
  expect((await sql<{ n: string }>("select count(*)::text as n from customer where email = $1", [email]))[0]?.n).toBe("1")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(made!.number)
  await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible()

  // price the line, add another, send
  await page.getByRole("textbox", { name: /^Price for / }).first().fill("900")
  await expect.poll(async () => (await sql<{ total: number }>("select total from quote where id = $1", [made!.id]))[0]?.total).toBe(900)
  await page.getByRole("button", { name: "Add a line" }).click()
  const line = page.getByRole("dialog", { name: "Add a line" })
  await line.getByRole("combobox").fill("Porch columns")
  await line.getByRole("option", { name: 'Add "Porch columns"' }).click()
  await line.getByRole("textbox", { name: "Price each" }).fill("300")
  await line.getByRole("button", { name: "Add a line" }).click()
  await expect.poll(async () => (await sql<{ total: number }>("select total from quote where id = $1", [made!.id]))[0]?.total).toBe(1200)

  // a saved service from Settings brings its own price, and comes off again
  await page.getByRole("button", { name: "Add a line" }).click()
  await line.getByRole("combobox").fill("repair")
  await line.getByRole("option", { name: /^Sprinkler repair/ }).click()
  const [repair] = await sql<{ price: number }>("select price from service where key = 'repair'")
  await expect(line.getByRole("textbox", { name: "Price each" })).toHaveValue(String(repair!.price))
  await line.getByRole("button", { name: "Add a line" }).click()
  await expect.poll(async () => (await sql<{ total: number }>("select total from quote where id = $1", [made!.id]))[0]?.total).toBe(1200 + repair!.price)
  await page.getByRole("button", { name: /^Edit Sprinkler repair/ }).click()
  await page.getByRole("dialog", { name: "Edit line" }).getByText("Remove this line").click()
  await expect.poll(async () => (await sql<{ total: number }>("select total from quote where id = $1", [made!.id]))[0]?.total).toBe(1200)
  await page.getByRole("button", { name: "Send a quote" }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Send the quote" }).click()
  await expect.poll(async () => (await sql<{ sent: boolean }>("select sent_on is not null as sent from quote where id = $1", [made!.id]))[0]?.sent).toBe(true)
  await expect(page.getByText("Sent", { exact: true }).first()).toBeVisible()

  // the customer opens the signed link from the quote's page and approves
  const link = await page.getByRole("link", { name: "Open the quote page" }).getAttribute("href")
  expect(link).toContain(`/quote/${made!.number}?token=`)
  const customer = await (await browser.newContext()).newPage()
  await customer.goto(link!)
  await expect(customer.getByRole("heading", { level: 1, name: "Your quote" })).toBeVisible()
  await customer.getByRole("button", { name: "Approve" }).click()
  await expect(customer.getByText("Approved", { exact: true })).toBeVisible()
  await customer.context().close()
  await expect.poll(async () => (await sql<{ n: string }>("select count(*)::text as n from job where quote_id = $1", [made!.id]))[0]?.n).toBe("1")

  // the quote reads Approved and links the job it made; Home opens the quote
  await page.reload()
  await settled(page)
  await expect(page.getByText("Approved", { exact: true }).first()).toBeVisible()
  const [job] = await sql<{ id: string }>("select id from job where quote_id = $1", [made!.id])
  await expect(page.getByRole("link", { name: "Open job" })).toHaveAttribute("href", `/admin/jobs/${job!.id}`)
  await page.goto("/admin")
  await settled(page)
  await openHomeLine(page, "updates")
  await page.getByRole("link", { name: new RegExp(`Gwen Alder approved quote ${made!.number}, \\$1,200`) }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/quotes/${made!.id}$`))

  // on the job, the same dialog adds a saved service at the price in Settings, and Edit changes the line
  await page.goto(`/admin/jobs/${job!.id}`)
  await settled(page)
  await page.getByRole("button", { name: "Add a line" }).click()
  await line.getByRole("combobox").fill("blowout")
  await line.getByRole("option", { name: /^Fall blowout/ }).click()
  const [blowout] = await sql<{ price: number }>("select price from service where key = 'blowout'")
  await expect(line.getByRole("textbox", { name: "Price each" })).toHaveValue(String(blowout!.price))
  await line.getByRole("button", { name: "Add a line" }).click()
  const added = () => sql<{ name: string; quantity: number; unit_price: number; service: string }>("select l.name, l.quantity, l.unit_price, v.key as service from line_item l join service v on v.id = l.service_id where l.job_id = $1 and l.name = 'Fall blowout'", [job!.id])
  await expect.poll(added).toEqual([{ name: "Fall blowout", quantity: 1, unit_price: blowout!.price, service: "blowout" }])
  await page.reload()
  await settled(page)
  await page.getByRole("button", { name: "Edit Fall blowout" }).click()
  const edit = page.getByRole("dialog", { name: "Edit line" })
  await edit.getByRole("textbox", { name: "Quantity" }).fill("2")
  await edit.getByRole("button", { name: "Save" }).click()
  await expect.poll(async () => (await added())[0]?.quantity).toBe(2)

  // the job's first visit is the approved work with what was added since: it takes those lines and adds no price
  const lines = () => sql<{ name: string; unit_price: number; quantity: number; on_visit: boolean }>("select name, unit_price, quantity, visit_id is not null as on_visit from line_item where job_id = $1 and cancelled_at is null order by created_at, id", [job!.id])
  const sold = await lines()
  expect(sold.map((l) => l.name)).toEqual(["Christmas lights", "Porch columns", "Fall blowout"])
  await page.reload()
  await settled(page)
  await page.getByRole("button", { name: "New visit" }).first().click()
  const visit = page.getByRole("dialog", { name: "New visit" })
  await visit.getByRole("combobox").selectOption({ label: "Christmas lights" })
  await visit.getByRole("button", { name: "New visit" }).click()
  await expect.poll(lines).toEqual(sold.map((l) => ({ ...l, on_visit: true })))
})

// 11b. A request that gave no address: the quote says so, Add address puts it right, the message reads the street, and the customer's page corrects it afterwards for the quote too.
test("a missing address is added on the quote, then corrected on the customer's page", async ({ page }) => {
  const email = "iris.fenn.e2e@gmail.com"
  const answer = await page.request.post("/api/contact", { multipart: { name: "Iris Fenn", email, phone: "970-555-0177", service: "Christmas lights", message: "Front of the house." } })
  expect(answer.ok()).toBe(true)
  const [request] = await sql<{ id: string }>("select id from request where email = $1", [email])
  await page.goto(`/admin/requests/${request!.id}`)
  await settled(page)
  await page.getByRole("button", { name: "Send a quote" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Send a quote" }).click()
  await expect(page).toHaveURL(/\/admin\/quotes\/[^/?]+/)
  const [quote] = await sql<{ id: string; property_id: string; customer_id: string }>("select id, property_id, customer_id from quote where request_id = $1", [request!.id])
  const place = async () => (await sql<{ address: string; town: string }>("select address, town from property where id = $1", [quote!.property_id]))[0]
  expect((await place())!.address).toBe("Address needed")

  // the notice opens the two fields; somebody else's address is a warning and nothing more
  await page.getByRole("button", { name: "Add address" }).click()
  const add = page.getByRole("dialog", { name: "Add address" })
  const [taken] = await sql<{ address: string; town: string; name: string }>("select p.address, p.town, concat_ws(' ', c.first_name, c.last_name) as name from property p join customer c on c.id = p.customer_id where p.id <> $1 and p.address <> 'Address needed' order by p.created_at, p.id limit 1", [quote!.property_id])
  await add.getByRole("combobox", { name: "Address" }).fill(taken!.address)
  await add.getByRole("combobox", { name: "City" }).selectOption(taken!.town)
  await expect(add.getByText(/is already at this address\.$/)).toBeVisible()
  await add.getByRole("combobox", { name: "Address" }).fill("14 Fern Hollow Ln")
  await add.getByRole("combobox", { name: "City" }).selectOption("Lafayette")
  await expect(add.getByText(/is already at this address/)).toHaveCount(0)
  await add.getByRole("button", { name: "Save" }).click()
  await expect.poll(place).toEqual({ address: "14 Fern Hollow Ln", town: "Lafayette" })
  await expect(page.getByRole("button", { name: "Add address" })).toHaveCount(0)
  await expect(page.getByText("14 Fern Hollow Ln").first()).toBeVisible()

  // the customer's page: Edit property starts with the address, and the change is in the history
  await page.goto(`/admin/customers/${quote!.customer_id}`)
  await settled(page)
  const property = page.locator('section, [data-slot="section-card"]').filter({ has: page.locator("#property-h") }).last()
  await property.getByRole("button", { name: "Edit" }).click()
  const box = page.getByRole("combobox", { name: "Address" })
  await expect(box).toHaveValue("14 Fern Hollow Ln")
  await box.fill("16 Fern Hollow Ln")
  await property.getByRole("button", { name: "Save" }).click()
  await expect.poll(place).toEqual({ address: "16 Fern Hollow Ln", town: "Lafayette" })
  await page.reload()
  await settled(page)
  await expect(page.getByText(/Address changed from 14 Fern Hollow Ln, Lafayette to 16 Fern Hollow Ln, Lafayette/)).toBeVisible()

  // the quote follows, because the address is the property's
  await page.goto(`/admin/quotes/${quote!.id}`)
  await settled(page)
  await expect(page.getByText("16 Fern Hollow Ln").first()).toBeVisible()
})

// 11c. A second home: Add property on the customer's page, New job at it, and the job's page names it. The first home keeps its own work and address.
test("a second property is added on the customer's page and New job goes to it", async ({ page }) => {
  const [who] = [{ id: "cust_two_homes", first: "Opal", last: "Marsh" }]
  await sql("insert into customer (id, organization_id, first_name, last_name) values ($1, $2, $3, $4)", [who!.id, ORG_ID, who!.first, who!.last])
  await sql("insert into property (id, organization_id, customer_id, address, town, zones) values ($1, $2, $3, '21 Cedar Bend Ln', 'Erie', 8)", ["prop_opal_1", ORG_ID, who!.id])
  await page.goto(`/admin/customers/${who!.id}`)
  await settled(page)
  const card = page.locator('section, [data-slot="section-card"]').filter({ has: page.locator("#property-h") }).last()
  await card.getByRole("button", { name: "Add property" }).click()
  await card.getByRole("combobox", { name: "Address" }).fill("33 Cottonwood Pl")
  await card.getByRole("combobox", { name: "City" }).selectOption("Lafayette")
  await card.getByLabel("Zones").fill("5")
  await card.getByRole("button", { name: "Add property" }).click()
  const properties = () => sql<{ id: string; address: string; town: string; zones: number }>("select id, address, town, zones from property where customer_id = $1 order by created_at, id", [who!.id])
  await expect.poll(async () => (await properties()).map(({ address, town, zones }) => ({ address, town, zones }))).toEqual([{ address: "21 Cedar Bend Ln", town: "Erie", zones: 8 }, { address: "33 Cottonwood Pl", town: "Lafayette", zones: 5 }])
  await page.reload()
  await settled(page)
  await expect(page.getByRole("heading", { name: "Properties" })).toBeVisible()
  await expect(page.getByText("Property added: 33 Cottonwood Pl, Lafayette")).toBeVisible()

  // New job lists both; the zones follow the one chosen, and the job is made there
  await page.getByRole("button", { name: "New job" }).first().click()
  const sheet = page.getByRole("dialog", { name: "New job" })
  await expect(sheet.getByRole("radio", { name: /21 Cedar Bend Ln, Erie/ })).toBeChecked()
  await sheet.getByLabel("What are we doing?").selectOption({ label: "Spring turn-on & system check" })
  await expect(sheet.getByLabel("Zones")).toHaveValue("8")
  await sheet.getByRole("radio", { name: /33 Cottonwood Pl, Lafayette/ }).check({ force: true })
  await expect(sheet.getByLabel("Zones")).toHaveValue("5")
  await sheet.getByRole("button", { name: "Add job" }).click()
  await expect(page).toHaveURL(/\/admin\/jobs\/[^/?]+/)
  await settled(page)
  await expect(page.getByText("33 Cottonwood Pl").first()).toBeVisible()
  const [job] = await sql<{ property_id: string }>("select property_id from job where customer_id = $1", [who!.id])
  expect(job!.property_id).toBe((await properties())[1]!.id)
})

// 12. The Schedule: each view opens; a drag moves the visit and texts no one (the server's warning, when there is one, asks "Move anyway?" first), and the toast's Notify the customer opens the ready message and Send queues it; the peek's Open job goes to the job.
test("the Schedule opens its views, moves on a drag without texting, notifies from the toast and opens the job from the peek", async ({ page }) => {
  // Kit's visit is today, or Monday when today is a Sunday (Ryan works Monday to Friday, Tech Two Saturday too), so the walk never skips
  const today = workdayFromToday()
  const kit = CUSTOMERS.kit
  await page.goto(`/admin/schedule?view=day&day=${today}`)
  await settled(page)

  // every view is in the address
  for (const [name, view] of [["Month", "month"], ["List", "list"], ["Day", "day"], ["Week", null]] as const) {
    await page.getByRole("radio", { name, exact: true }).click()
    await expect(page.getByRole("radio", { name, exact: true })).toBeChecked()
    if (view) await expect(page).toHaveURL(new RegExp(`view=${view}`))
    else await expect(page).not.toHaveURL(/view=/)
  }

  // Day view: Kit's block is Ryan's; drag it straight across to Tech Two's column (the same day and the same time)
  await page.goto(`/admin/schedule?view=day&day=${today}`)
  await settled(page)
  const label = /^(Stop \d+, )?Tamarack Dr, Sprinkler repair, Erie/
  const dragToTech = async (dy = 0) => {
    const block = page.getByRole("button", { name: label })
    await expect(block).toBeVisible()
    await block.scrollIntoViewIfNeeded()
    const from = (await block.boundingBox())!
    const to = (await page.locator(`[data-slot="time-grid-column"][data-person="${TECH.id}"][data-day="${today}"]`).boundingBox())!
    const y = from.y + from.height / 2
    await page.mouse.move(from.x + from.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(from.x + from.width / 2 + 20, y, { steps: 4 })
    await page.mouse.move(to.x + to.width / 2, y + dy, { steps: 12 })
    await page.mouse.up()
  }
  const state = async () => ({
    person: (await sql<{ person_id: string }>("select person_id from visit where id = $1", [VISIT_IDS.kitToday]))[0]?.person_id,
    messages: (await sql("select id from message_log where customer_id = $1", [kit.id])).length,
    // the message Notify queues (its key is its own) and the visit's day-before message, counted apart
    notified: (await sql("select id from message_log where customer_id = $1 and key like 'notify-%'", [kit.id])).length,
    dayBefore: (await sql("select id from message_log where customer_id = $1 and kind = 'day-before'", [kit.id])).length,
    moved: (await sql<{ texted: string }>("select detail->>'texted' as texted from event where visit_id = $1 and kind = 'visit.moved'", [VISIT_IDS.kitToday])).map((r) => r.texted),
  })

  // a drag moves the visit at once and texts no one, whatever time the visit holds (a move never texts on its own); a place the server warns about asks "Move anyway?" with its words first
  await dragToTech()
  const anyway = page.getByRole("dialog", { name: "Move anyway?" })
  // the server's check is read before the move; the dialog lists its words (it depends on the clock, so the walk presses it when it shows)
  const warned = await anyway.waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false)
  if (warned) await anyway.getByRole("button", { name: "Move anyway" }).click()
  await expect.poll(async () => (await state()).person).toBe(TECH.id)
  // the move's event is written just after the row, so it is waited for too
  await expect.poll(async () => (await state()).moved).toEqual(["false"])
  expect((await state()).messages).toBe(0)

  // the toast's Notify the customer opens the message already written, with the visit's link, and Send queues it
  await page.getByRole("button", { name: "Notify the customer" }).click()
  const notify = page.getByRole("dialog", { name: /^Notify / })
  await expect(notify).toBeVisible()
  await expect(notify.getByRole("textbox")).toHaveValue(/\/l\/[a-z0-9]{8}$/)
  const runStarted = () => today !== dayFromToday(0) && new Date() >= new Date(`${dayFromToday(0)}T15:00:00Z`)
  const before = runStarted()
  await notify.getByRole("button", { name: "Send" }).click()
  await expect.poll(async () => (await state()).notified).toBe(1)
  // Told on a Sunday the visit is Monday: once the day's customer-hour run has started (15:00 UTC), the day-before message goes with it, once (day-before.ts). Any other day, or before the hour, Notify queues its own message and nothing else.
  // (a Send pressed in the very second the hour turns may fall on either side of it, so the count is then read as it stands)
  const dayBeforeDue = before === runStarted() ? (before ? 1 : 0) : (await state()).dayBefore
  await expect.poll(async () => (await state()).dayBefore).toBe(dayBeforeDue)
  expect((await state()).messages).toBe(1 + dayBeforeDue)

  // a click on the block opens its peek, and Open job goes to the job's page
  await page.getByRole("button", { name: label }).click()
  await page.getByRole("button", { name: "Open job" }).click()
  await expect(page).toHaveURL(new RegExp(`/admin/jobs/job_${VISIT_IDS.kitToday}$`))
})

/** Two customers of their own for walk 13, made in the throwaway database and taken out again: Wilma has a spring turn-on with no day, Pat has a Season Pass visit in the turn-on's window (a pass visit's time is only the stack until it is told, so it can move quietly). */
async function waitingCustomers(workday: string) {
  const [turnOn] = await sql<{ id: string }>("select id from service where key = 'turn-on-8'")
  const make = async (key: string, first: string, last: string, job: Record<string, string | number | null>, visit: Record<string, string | number | null>) => {
    const c = `cus_e2e_${key}`
    await sql("insert into customer (id, organization_id, first_name, last_name, email, phone) values ($1, $2, $3, $4, $5, $6)", [c, "org_trailhead", first, last, `${first}.${last}@e2e-customers.test`.toLowerCase(), "+13035550142"])
    await sql("insert into property (id, organization_id, customer_id, address, town, zones) values ($1, $2, $3, $4, 'Erie', 8)", [`prop_${c}`, "org_trailhead", c, `${key} Aspen Way`])
    await sql("insert into job (id, organization_id, customer_id, property_id, source, sold_on, season, pass_number) values ($1, $2, $3, $4, 'office', $5, $6, $7)", [`job_${key}`, "org_trailhead", c, `prop_${c}`, job.soldOn!, job.season ?? null, job.passNumber ?? null])
    await sql("insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status, person_id, scheduled_on, start_time, duration_minutes) values ($1, $2, $3, $4, $5, $6, 'turn-on', $7, $8, $9, $10, 60)", [`vis_${key}`, "org_trailhead", `job_${key}`, c, `prop_${c}`, turnOn!.id, visit.status!, visit.personId ?? null, visit.on ?? null, visit.time ?? null])
    await sql("insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price) values ($5, $1, $2, $3, $4, 'Spring turn-on', 145)", ["org_trailhead", `job_${key}`, turnOn!.id, `vis_${key}`, `li_${key}`])
    return c
  }
  const wilma = await make("wilma", "Wilma", "Hartigan", { soldOn: dayFromToday(-3) }, { status: "unscheduled" })
  const pat = await make("pat", "Pat", "Quill", { soldOn: dayFromToday(-30), season: new Date().getFullYear(), passNumber: "TP-E2E-13" }, { status: "scheduled", personId: OWNER.id, on: workday, time: "15:00" })
  const clean = async () => {
    for (const [c, key] of [[wilma, "wilma"], [pat, "pat"]] as const) {
      await sql("delete from event where customer_id = $1", [c])
      await sql("delete from message_log where customer_id = $1", [c])
      await sql("delete from line_item where job_id = $1", [`job_${key}`])
      await sql("delete from visit where job_id = $1", [`job_${key}`])
      await sql("delete from job where id = $1", [`job_${key}`])
      await sql("delete from property where customer_id = $1", [c])
      await sql("delete from customer where id = $1", [c])
    }
  }
  return { wilma, pat, clean }
}

// 13. The Schedule suggests from the server's offer rule: an Unscheduled row says a day inside its service's dates, Schedule opens the dialog on it with that day's time marked Recommended, Cancel sends and changes nothing,
// and "Schedule without notifying" (Any time) books the day and queues no text. A quiet drag of a pass visit to the other person's column moves it and queues no text either.
test("the Schedule suggests a day from the offer rule, schedules without a text, and a quiet drag moves a pass visit without one", async ({ page }) => {
  // a day inside the pass's turn-on window (it opens in April and the API holds a pass visit to it): the next April 20th, or the 21st on a Sunday
  const year = new Date().getFullYear()
  let springDay = `${dayFromToday(0) < `${year}-04-20` ? year : year + 1}-04-20`
  if (new Date(`${springDay}T12:00:00Z`).getUTCDay() === 0) springDay = springDay.replace("04-20", "04-21")
  const { wilma, pat, clean } = await waitingCustomers(springDay)
  const texts = async (customer: string) => (await sql("select id from message_log where customer_id = $1", [customer])).length
  // the turn-on is bookable April 15 to October 31 (the seed gives no dates): in the offseason the rule offers it from its next run of dates, never in the winter
  const [was] = await sql<{ bookable_from: string | null; bookable_to: string | null }>("select bookable_from, bookable_to from service where key = 'turn-on-8'")
  await sql("update service set bookable_from = '04-15', bookable_to = '10-31' where key = 'turn-on-8'")
  try {
    await page.goto("/admin/schedule?view=week")
    await settled(page)
    await page.getByRole("button", { name: /^Unscheduled \(\d+\)$/ }).click()
    const row = page.locator('[data-slot="unscheduled-row"]', { hasText: "Wilma" })
    const line = row.locator('[data-slot="suggestion"]')
    // the suggestion is read after the page has drawn; it is a day the rule offers, inside the turn-on's own dates
    await expect(line).toContainText("Recommended: ")
    const said = (await line.textContent())!
    // a row is a customer with their town on its own line, on screen without opening anything (Dec 26 2026)
    await expect(row.locator('[data-slot="row-where"]')).toBeVisible()
    // Map takes the calendar's place at the calendar's size, the list stays beside it; closing the map brings the calendar back
    await page.getByRole("button", { name: "Map", exact: true }).click()
    const mapStage = page.locator('[data-slot="schedule-map-stage"]')
    await expect(mapStage.locator('[data-slot="map-key"]')).toContainText("Unscheduled")
    await expect(page.locator('[data-slot="time-grid"]')).toHaveCount(0)
    expect((await mapStage.boundingBox())!.width).toBeGreaterThan(600)
    await expect(row).toBeVisible()
    await page.getByRole("button", { name: "Map", exact: true }).click()
    await expect(page.locator('[data-slot="time-grid"]')).toBeVisible()

    // Schedule opens the dialog on that day, its start marked Recommended; Cancel sends and changes nothing
    await row.getByRole("button", { name: "Schedule Wilma Hartigan" }).click()
    const dialog = page.getByRole("dialog", { name: "Schedule visit" })
    await expect(dialog.getByText("Recommended")).toBeVisible()
    await dialog.getByRole("button", { name: "Cancel" }).click()
    await expect(dialog).toBeHidden()
    expect(await texts(wilma)).toBe(0)
    expect((await sql<{ status: string; scheduled_on: string | null }>("select status, scheduled_on from visit where id = 'vis_wilma'"))[0]).toMatchObject({ status: "unscheduled", scheduled_on: null })

    // the same dialog, Any time, and the quiet button: the suggested day is booked and no text is queued
    await row.getByRole("button", { name: "Schedule Wilma Hartigan" }).click()
    await dialog.getByText("Any time", { exact: true }).click()
    await dialog.getByRole("button", { name: "More ways to schedule" }).click()
    await page.getByRole("menuitem", { name: "Schedule without notifying" }).click()
    await expect.poll(async () => (await sql<{ scheduled_on: string | null }>("select scheduled_on from visit where id = 'vis_wilma'"))[0]?.scheduled_on).not.toBeNull()
    const [booked] = await sql<{ scheduled_on: string; start_time: string | null; status: string }>("select scheduled_on, start_time, status from visit where id = 'vis_wilma'")
    expect(booked).toMatchObject({ status: "scheduled", start_time: null })
    const bookedDay = String(booked!.scheduled_on).slice(0, 10)
    const dayWords = new Date(`${bookedDay}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    expect(said).toContain(dayWords)
    // inside the service's dates (month and day, repeating every year) and not before tomorrow
    expect(bookedDay.slice(5) >= "04-15" && bookedDay.slice(5) <= "10-31").toBe(true)
    expect(bookedDay > dayFromToday(0)).toBe(true)
    expect(await texts(wilma)).toBe(0)

    // a quiet drag: Pat's pass visit goes to Tech Two's column the same day at the same time (its time is only the stack, so the API tells nobody)
    await page.goto(`/admin/schedule?view=day&day=${springDay}`)
    await settled(page)
    const block = page.getByRole("button", { name: /^(Stop \d+, )?pat Aspen Way,/ }).first()
    await expect(block).toBeVisible()
    await block.scrollIntoViewIfNeeded()
    const from0 = (await block.boundingBox())!
    const to0 = (await page.locator(`[data-slot="time-grid-column"][data-person="${TECH.id}"][data-day="${springDay}"]`).boundingBox())!
    // grabbed near the top of the block and dropped at the same height, so the start is the same (a grab at the middle drops half an hour later)
    const y = from0.y + 6
    await page.mouse.move(from0.x + from0.width / 2, y)
    await page.mouse.down()
    await page.mouse.move(from0.x + from0.width / 2 + 20, y, { steps: 4 })
    await page.mouse.move(to0.x + to0.width / 2, y, { steps: 12 })
    await page.mouse.up()
    await expect.poll(async () => (await sql<{ person_id: string }>("select person_id from visit where id = 'vis_pat'"))[0]?.person_id).toBe(TECH.id)
    expect(await texts(pat)).toBe(0)
    expect(await sql("select id from event where visit_id = 'vis_pat' and kind = 'visit.moved' and detail->>'texted' = 'true'")).toHaveLength(0)
  } finally {
    await sql("update service set bookable_from = $1, bookable_to = $2 where key = 'turn-on-8'", [was?.bookable_from ?? null, was?.bookable_to ?? null])
    await clean()
  }
})

// New job's Find a time: with a customer and a service the sheet lists the server's ranked openings (one Recommended, each with its driving), a row picked fills the job, and Add job books the job on it.
// The harness has no clock, so this asserts the shape (a row, one Recommended, a job with a day and a start) and never a date.
test("New job books a job from a Find a time row", async ({ page }) => {
  await page.getByRole("button", { name: "New job" }).click()
  const sheet = page.getByRole("dialog", { name: "New job" })
  await sheet.getByRole("button", { name: "New customer" }).click()
  await sheet.getByRole("textbox", { name: "First name" }).fill("Ines")
  await sheet.getByRole("textbox", { name: "Last name" }).fill("Calloway")
  await sheet.getByRole("textbox", { name: "Street" }).fill("27 Cedar Ct")
  await sheet.getByRole("textbox", { name: "Phone" }).fill("303-555-0188")
  await sheet.getByRole("textbox", { name: "Email" }).fill("ines.calloway@e2e-customers.test")
  await sheet.getByRole("combobox", { name: "What are we doing?" }).selectOption({ label: "Sprinkler repair" })
  const rows = sheet.locator("[data-slot=opening]")
  await expect(rows.first()).toBeVisible({ timeout: 15_000 })
  await expect(sheet.locator("[data-slot=opening][data-recommended]")).toHaveCount(1)
  await expect(sheet.getByText("Drive times are estimates.")).toBeVisible()
  // the recommended row is already chosen; the second row, when there is one, is picked instead
  const pick = (await rows.count()) > 1 ? rows.nth(1) : rows.first()
  await pick.click()
  await expect(pick).toHaveAttribute("aria-checked", "true")
  await sheet.getByRole("button", { name: "Add job" }).click()
  await page.waitForURL(/\/admin\/jobs\/[^/?]+$/, { timeout: 15_000 })
  const [made] = await sql<{ scheduled_on: string | null; start_time: string | null }>("select v.scheduled_on, v.start_time from visit v join job j on j.id = v.job_id join customer c on c.id = j.customer_id where c.first_name = 'Ines' and c.last_name = 'Calloway'")
  expect(made?.scheduled_on).toBeTruthy()
  expect(made?.start_time).toBeTruthy()
})

// 14. The office cancels a visit with "Cancel and text the customer": one "visit canceled by us" text is queued and, in practice mode, kept as not sent.
// Ned's repair is a job with one visit, so its panel has ONE cancel, Cancel job (Dec 26 2026): the same dialog, the whole job canceled, the same one text.
test("Cancel and text the customer queues one canceled-by-us text, cancels the visit, and the text's short link opens it whoever is signed in", async ({ page, browser }) => {
  test.setTimeout(120_000)
  await page.goto(`/admin?visit=${VISIT_IDS.nedComing}`)
  await settled(page)
  const panel = page.getByRole("dialog", { name: "Ned Quill" })
  // two weeks ahead: Mark complete is not offered before the visit's day, in the footer or under More
  await expect(panel.getByRole("button", { name: "Mark complete" })).toHaveCount(0)
  await panel.getByRole("button", { name: "More" }).click()
  await expect(page.getByRole("menuitem", { name: "Send a text" })).toBeVisible()
  await expect(page.getByRole("menuitem", { name: "Mark complete" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(panel.getByRole("button", { name: "Cancel visit" })).toHaveCount(0)
  await panel.getByRole("button", { name: "Cancel job" }).click()
  const ask = page.getByRole("dialog", { name: /Cancel Ned Quill's sprinkler repair/ })
  // the customer can be texted: the confirm is the choice, and the quiet way is under the caret
  await expect(ask.getByRole("button", { name: "Cancel and text the customer" })).toBeVisible()
  await ask.getByLabel("A line for the text").fill("Rain on Tuesday")
  await ask.getByRole("button", { name: "Cancel and text the customer" }).click()
  await expect.poll(async () => (await sql("select id from message_log where customer_id = $1 and kind = 'visit-cancelled-by-us'", [CUSTOMERS.ned.id])).length).toBe(1)
  expect((await sql<{ status: string }>("select status::text from visit where id = $1", [VISIT_IDS.nedComing]))[0]?.status).toBe("cancelled")
  // the whole job went with its one visit, by `jobs.cancel`: the job and its lines are canceled
  const [gone] = await sql<{ job_cancelled: boolean; live_lines: number }>("select j.cancelled_at is not null as job_cancelled, (select count(*)::int from line_item l where l.job_id = j.id and l.cancelled_at is null) as live_lines from job j join visit v on v.job_id = j.id where v.id = $1", [VISIT_IDS.nedComing])
  expect(gone).toEqual({ job_cancelled: true, live_lines: 0 })
  const rows = await sql<{ channel: string; body: string }>("select channel::text, body from message_log where customer_id = $1 and kind = 'visit-cancelled-by-us'", [CUSTOMERS.ned.id])
  expect(rows).toHaveLength(1)
  expect(rows[0]!.channel).toBe("sms")
  expect(rows[0]!.body).toMatch(/^(Hey, this is \w+ with|Hello from) Trailhead Lawn & Irrigation\. Your sprinkler repair /)
  expect(rows[0]!.body).toContain("61 Larkspur Way")
  expect(rows[0]!.body).toContain("is canceled, and nothing was charged. Rain on Tuesday. Text or call Ryan at (970) 692-7270.")
  // practice mode: the text was written to the log and never sent
  await drainQueue()
  const [after] = await sql<{ status: string; error: string }>("select status::text, error from message_log where customer_id = $1 and kind = 'visit-cancelled-by-us'", [CUSTOMERS.ned.id])
  expect(after).toEqual({ status: "skipped", error: "contact nobody" })
  // the visit's story says the customer was told
  await page.reload()
  await settled(page)
  await expect(page.getByRole("dialog", { name: "Ned Quill" })).toContainText("customer told by text")

  // the text's link is a short one and opens that visit, canceled as it is: with no session, on a phone signed in as somebody else, and in the visit's own account
  expect(rows[0]!.body).not.toContain("?t=")
  const short = rows[0]!.body.match(/https?:\/\/\S+\/l\/[a-z0-9]{8}/)?.[0]
  expect(short).toBeTruthy()
  const phone = await (await browser.newContext()).newPage()
  const hop = await phone.request.get(short!, { maxRedirects: 0 })
  expect(hop.status()).toBe(307)
  expect(hop.headers()["location"]).toContain(`/account/visits/${VISIT_IDS.nedComing}?t=`)
  expect(hop.headers()["cache-control"]).toContain("no-store")
  expect(hop.headers()["x-robots-tag"]).toContain("noindex")
  expect(hop.headers()["referrer-policy"]).toBe("no-referrer")
  const opened = async () => {
    await phone.goto(short!)
    await expect(phone).toHaveURL(new RegExp(`/account/visits/${VISIT_IDS.nedComing}\\?t=`))
    await expect(phone.getByRole("main")).toContainText("61 Larkspur Way")
    await expect(phone.getByRole("main")).toContainText("Canceled")
  }
  await opened()
  await signIn(phone, CUSTOMERS.maya.email)
  await opened()
  await expect(phone.getByRole("link", { name: "See your Trailhead account" })).toBeVisible()
  await phone.context().clearCookies()
  await signIn(phone, CUSTOMERS.ned.email)
  await opened()
  await expect(phone.getByRole("link", { name: "See your Trailhead account" })).toHaveCount(0)
  // a code nobody was given is the account's not-found page
  const wrong = await phone.goto(short!.replace(/.{8}$/, "zzzzzzzz"))
  expect(wrong?.status()).toBe(404)
  await expect(phone.getByRole("heading", { level: 1, name: "We can't open that" })).toBeVisible()
  await phone.context().close()
})

// 15. Reports: the home leads with revenue by month and lists the six reports; Aged receivables shows an invoice that is past due; Products
// and services, Quotes and Season Pass open on real data. The invoice and the Season Pass are this test's own (Rhea Calloway), their days
// counted from today, so no other walk-through and no date changes what they read: the pass is of the season today is in (it rolls on
// November 1) and its one visit was complete and paid today, which is always inside "This year".
test("Reports lists six reports; Aged receivables, Products and services, Efficiency, Quotes and Season Pass read real data", async ({ page }) => {
  const RHEA = { id: "cus_e2e_rhea", job: "job_e2e_rhea", visit: "vis_e2e_rhea", invoice: "inv_e2e_rhea", number: "INV-2026-0951" }
  const [svc] = await sql<{ id: string }>("select id from service where key = 'repair'")
  await sql("insert into customer (id, organization_id, first_name, last_name, email, phone) values ($1, $2, 'Rhea', 'Calloway', 'rhea.calloway@e2e-customers.test', '+13035550151')", [RHEA.id, ORG_ID])
  await sql("insert into property (id, organization_id, customer_id, address, town, zones) values ($1, $2, $3, '14 Larkspur Ln', 'Erie', 6)", [`prop_${RHEA.id}`, ORG_ID, RHEA.id])
  await sql("insert into job (id, organization_id, customer_id, property_id, source, sold_on) values ($1, $2, $3, $4, 'office', $5)", [RHEA.job, ORG_ID, RHEA.id, `prop_${RHEA.id}`, dayFromToday(-30)])
  await sql("insert into visit (id, organization_id, job_id, customer_id, property_id, service_id, kind, status, person_id, scheduled_on, start_time, duration_minutes, stop_order, completed_on) values ($1, $2, $3, $4, $5, $6, 'repair', 'completed', $7, $8, '09:00', 60, 1, $8)", [RHEA.visit, ORG_ID, RHEA.job, RHEA.id, `prop_${RHEA.id}`, svc!.id, OWNER.id, dayFromToday(-22)])
  await sql("insert into line_item (id, organization_id, job_id, service_id, visit_id, name, unit_price) values ('li_e2e_rhea', $1, $2, $3, $4, 'Repair', 145)", [ORG_ID, RHEA.job, svc!.id, RHEA.visit])
  await sql("insert into invoice (id, organization_id, job_id, customer_id, number, lines, amount, tax, total, sent_on, due_on) values ($1, $2, $3, $4, $5, $6::jsonb, 145, 0, 145, $7, $8)", [RHEA.invoice, ORG_ID, RHEA.job, RHEA.id, RHEA.number, JSON.stringify([{ name: "Repair", description: null, quantity: 1, unitPrice: 145, taxable: false, visitId: RHEA.visit }]), dayFromToday(-20), dayFromToday(-6)])

  // Rhea's Season Pass of this season: one visit, a spring turn-on, complete and paid by check today
  const today = dayFromToday(0)
  const season = Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 11 ? 1 : 0)
  const PASS = { job: "job_e2e_rhea_pass", visit: "vis_e2e_rhea_pass", number: "TP-E2E-15" }
  await sql("insert into job (id, organization_id, customer_id, property_id, source, season, pass_number, sold_on) values ($1, $2, $3, $4, 'office', $5, $6, $7)", [PASS.job, ORG_ID, RHEA.id, `prop_${RHEA.id}`, season, PASS.number, today])
  await sql("insert into visit (id, organization_id, job_id, customer_id, property_id, kind, status, person_id, scheduled_on, start_time, duration_minutes, stop_order, completed_on) values ($1, $2, $3, $4, $5, 'turn-on', 'completed', $6, $7, '08:00', 60, 1, $7)", [PASS.visit, ORG_ID, PASS.job, RHEA.id, `prop_${RHEA.id}`, OWNER.id, today])
  await sql("insert into line_item (id, organization_id, job_id, visit_id, name, unit_price) values ('li_e2e_rhea_pass', $1, $2, $3, 'Spring turn-on', 165)", [ORG_ID, PASS.job, PASS.visit])
  await sql("insert into charge (id, organization_id, job_id, customer_id, visit_id, paid_on, amount, status, method) values ('ch_e2e_rhea_pass', $1, $2, $3, $4, $5, 165, 'succeeded', 'check')", [ORG_ID, PASS.job, RHEA.id, PASS.visit, today])

  await page.goto("/admin/reports")
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible()
  await expect(page.getByRole("link", { name: /Revenue by month/ })).toBeVisible()
  await expect(page.locator("[data-slot=paired-bars]")).toBeVisible()
  // the six reports, in Jobber's groups, and the Season Passes figure that opens its report
  const list = page.getByRole("navigation", { name: "Reports" })
  await expect(list.getByRole("link")).toHaveCount(6)
  await expect(page.getByRole("link", { name: /Season Passes/ })).toHaveAttribute("href", "/admin/reports/season-pass")

  await list.getByRole("link", { name: /Products and services/ }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Products and services" })).toBeVisible()
  await expect(page.getByText(/Counted on complete visits/)).toBeVisible()
  await expect(page.getByRole("row", { name: /Spring turn-on/ })).toBeVisible()
  await page.getByRole("radio", { name: "By city" }).click()
  await expect(page.getByRole("row", { name: /Erie/ })).toBeVisible()

  // Efficiency counts the days before today that had a visit: Rhea's repair is one
  await page.goto("/admin/reports/efficiency")
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Efficiency" })).toBeVisible()
  await expect(page.getByText("Driving per visit").first()).toBeVisible()

  await page.goto("/admin/reports/quotes")
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Quotes" })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Requests" })).toBeVisible()
  await expect(page.getByText("Conversion rate").first()).toBeVisible()

  await page.goto("/admin/reports/season-pass")
  await settled(page)
  await expect(page.getByRole("heading", { level: 1, name: "Season Pass" })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: `Season ${season}`, exact: true })).toBeVisible()
  const pass = page.getByRole("row", { name: /Rhea Calloway/ })
  await expect(pass).toContainText(PASS.number)
  await expect(pass).toContainText("1 of 1 complete")
  await expect(pass).toContainText("$165")
  await expect(pass.getByRole("link", { name: "Rhea Calloway" })).toHaveAttribute("href", `/admin/jobs/${PASS.job}`)

  await page.goto("/admin/reports")
  await settled(page)
  await list.getByRole("link", { name: /Aged receivables/ }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Aged receivables" })).toBeVisible()
  const row = page.getByRole("row", { name: /Rhea Calloway/ })
  await expect(row).toContainText(RHEA.number)
  await expect(row).toContainText("6 days")
  await expect(row.getByRole("button", { name: "Remind" })).toBeVisible()
})

// 16. Settings, Services: the services are a short list that opens one at a time; "Where it is offered" is the one choice for a service's three flags; Add a service
// makes a real service at Save (kind other, office only) that New job then offers; Remove deletes a service nothing has used and keeps a built-in one as Not offered.
// The test puts Core aeration back as it found it, so no other walk-through reads a different catalogue.
test("Settings, Services: one service opens at a time, a service is added, offered in New job, and removed", async ({ page }) => {
  await page.goto("/admin/settings")
  await page.getByRole("tab", { name: "Services" }).click()
  const row = (name: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name, exact: true }) })
  // closed: no field of any service is on the page; one opens, and opening another closes it
  await expect(page.getByRole("spinbutton", { name: /price$/ })).toHaveCount(0)
  await row("Sprinkler repair").getByRole("button", { name: "Sprinkler repair", exact: true }).click()
  await expect(page.getByRole("combobox", { name: "Sprinkler repair where it is offered" })).toHaveValue("book")
  await row("Fall blowout & winterization").getByRole("button", { name: "Fall blowout & winterization", exact: true }).click()
  await expect(page.getByRole("combobox", { name: "Sprinkler repair where it is offered" })).toHaveCount(0)

  // add one, name it, price it, save: it is a real row, office only
  await page.getByRole("button", { name: "Add a service" }).click()
  const name = page.getByRole("textbox", { name: "New service name" })
  await name.fill("Drip line check")
  await name.press("Enter")
  const price = page.getByRole("spinbutton", { name: "Drip line check price" })
  await price.fill("85")
  await price.press("Enter")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await expect(page.getByText("Saved just now")).toBeVisible()
  await expect.poll(async () => (await sql<{ kind: string; price: number; active: boolean; bookable: boolean }>("select kind, price, active, bookable from service where name = 'Drip line check'"))[0]).toMatchObject({ kind: "other", price: 85, active: true, bookable: false })
  await expect(row("Drip line check")).toContainText("Office only")

  // the office can sell it
  await page.goto("/admin/jobs")
  await page.getByRole("button", { name: "New job" }).click()
  await expect(page.getByRole("dialog", { name: "New job" }).getByRole("combobox", { name: "What are we doing?" }).getByRole("option", { name: "Drip line check" })).toHaveCount(1)
  await page.keyboard.press("Escape")

  // never used: Remove deletes it
  await page.goto("/admin/settings")
  await page.getByRole("tab", { name: "Services" }).click()
  await row("Drip line check").getByRole("button", { name: "Drip line check", exact: true }).click()
  await page.getByRole("button", { name: "Remove service" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Remove service" }).click()
  await expect(page.getByText("Drip line check deleted.")).toBeVisible()
  await expect.poll(async () => (await sql("select id from service where name = 'Drip line check'")).length).toBe(0)

  // a built-in service is kept and set to Not offered, never deleted
  const [was] = await sql<{ active: boolean; bookable: boolean }>("select active, bookable from service where key = 'aeration'")
  try {
    await sql("update service set active = true where key = 'aeration'")
    await page.reload()
    await page.getByRole("tab", { name: "Services" }).click()
    await row("Core aeration").getByRole("button", { name: "Core aeration", exact: true }).click()
    await page.getByRole("button", { name: "Remove service" }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Remove service" }).click()
    await expect(page.getByText("Core aeration has been used, so it is kept and set to Not offered.")).toBeVisible()
    await expect.poll(async () => (await sql<{ active: boolean }>("select active from service where key = 'aeration'"))[0]?.active).toBe(false)
  } finally {
    await sql("update service set active = $1, bookable = $2 where key = 'aeration'", [was?.active ?? true, was?.bookable ?? false])
  }
})
