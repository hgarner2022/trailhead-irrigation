import { COMPANY_NUMBER, CUSTOMERS, OWNER, VISIT_IDS, dayFromToday } from "./harness/data"
import { drainQueue, expect, orRecover, postTwilio, settled, signIn, sql, test } from "./fixtures"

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
  await sheet.getByRole("combobox", { name: "What are we doing?" }).selectOption({ label: "Sprinkler repair visit" })
  // The day is the one calendar behind the Day field; pick today on it.
  await sheet.getByRole("button", { name: /^Day, / }).click()
  await sheet.getByRole("grid").getByRole("button", { name: new RegExp(`^${new Date(`${today}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}(,|$)`) }).click()
  await sheet.getByRole("button", { name: "Add job" }).click()

  const job = page.getByRole("dialog", { name: "Walter Pemberton" })
  await orRecover(
    async () => {
      await expect(job.getByText("Repair · sold")).toBeVisible({ timeout: 5_000 })
      await expect(job.getByRole("region", { name: "Visits" })).toContainText("Scheduled")
      await expect(job.getByRole("region", { name: "Lines" })).toContainText("$145")
    },
    async () => {
      const [made] = await sql<{ id: string }>("select j.id from job j join customer c on c.id = j.customer_id where c.first_name = 'Walter' and c.last_name = 'Pemberton'")
      await page.goto(`/admin/jobs?job=${made?.id}`)
      await settled(page)
    },
    "after Add job the job panel did not open",
  )

  await page.goto(`/admin/schedule?view=day&day=${today}`)

  await settled(page)
  await expect(page.getByRole("button", { name: /Walter Pemberton · Erie repair/ })).toBeVisible()
  await page.goto("/admin")
  await settled(page)
  await expect(page.getByRole("tabpanel", { name: "By job" }).getByRole("button", { name: /Walter · Erie Repair/ })).toBeVisible()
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
  await expect(page.getByRole("row", { name: /Chris Alder/ })).toContainText("$145 · Paid")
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
      await expect(row).toContainText("0 of 2 complete")
      await expect(row).toContainText("$260")
    },
    async () => {
      await page.reload()
      await settled(page)
    },
    "after Sell pass the Jobs list did not show the new pass",
  )

  const visits = await sql<{ kind: string }>("select v.kind::text from visit v join job j on j.id = v.job_id join customer c on c.id = j.customer_id where c.first_name = 'Rosa' and j.season is not null order by v.kind")
  expect(visits.map((v) => v.kind).sort()).toEqual(["blowout", "turn-on"])
  await page.goto("/admin")
  await settled(page)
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
  await expect(page.getByRole("link", { name: /Customer text: Tom Okafor texted: Can you come Thursday instead\?/ })).toBeVisible()

  await page.getByRole("button", { name: /^Messages/ }).click()
  const inbox = page.getByRole("dialog", { name: "Messages" })
  await inbox.getByRole("button", { name: /Tom Okafor/ }).click()
  const thread = page.getByRole("dialog", { name: "Tom Okafor" })
  await expect(thread.getByText("Can you come Thursday instead?").first()).toBeVisible()
  await thread.getByRole("textbox", { name: "Text to send" }).fill("Thursday works, see you then.")
  await thread.getByRole("button", { name: "Send text" }).click()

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

  // The customer's own panel lists it as not sent.
  await page.goto(`/admin?customer=${tom.id}`)
  await settled(page)
  await expect(page.getByRole("dialog", { name: "Tom Okafor" }).getByRole("region", { name: "Messages" })).toContainText("Not sent")
})

// 11. A post on the website's contact form is kept as a request (Hannah, Dec 8 2026): no customer and no job until a person acts, and Home shows it. The quote steps after it
// (make, send, open by the signed link, approve, the job) have no screen yet, so the handler tests in src/api/v1/quotes/handlers.test.ts walk them.
test("A contact form post is kept as a request that makes no customer or job and shows on Home", async ({ page }) => {
  const email = "gwen.alder.e2e@gmail.com"
  const before = await sql<{ customers: number; jobs: number }>("select (select count(*) from customer)::int as customers, (select count(*) from job)::int as jobs")
  const answer = await page.request.post("/api/contact", { multipart: { name: "Gwen Alder", email, phone: "970-555-0143", address: "5 Elk Way, Erie", service: "Christmas lights", message: "The roofline, two stories." } })
  expect(answer.ok()).toBe(true)
  const [saved] = await sql<{ id: string; first_name: string; source: string; customer_id: string | null; became_quote_id: string | null }>("select id, first_name, source, customer_id, became_quote_id from request where email = $1", [email])
  expect(saved).toMatchObject({ first_name: "Gwen", source: "contact-form", customer_id: null, became_quote_id: null })
  expect(await sql<{ customers: number; jobs: number }>("select (select count(*) from customer)::int as customers, (select count(*) from job)::int as jobs")).toEqual(before)
  await page.goto("/admin")
  await settled(page)
  await expect(page.getByText("New request from Gwen Alder, Christmas lights.")).toBeVisible()
})
