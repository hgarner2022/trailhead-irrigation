import { OWNER } from "./harness/data"
import { expect, signIn, sql, test } from "./fixtures"

// The new booking form, wired to the real backend and open here only (APP_BOOKING_FORM=on is set in e2e/harness/env.mjs and nowhere else).
// 1. A new customer books a repair at an exact time, and the office sees it. 2. A request for a quote ("Send to Ryan") lands in the office's Requests and makes nothing else.
// 3. Nothing on the website leads to the form.

test("a new customer books a repair at an exact time and the office sees it", async ({ page, browser }) => {
  await page.goto("/booking")
  await expect(page.getByRole("heading", { level: 1, name: "Address" })).toBeVisible()
  // No address search is wired in the end-to-end app, so the form opens its typed fields after a search finds nothing.
  await page.getByRole("combobox", { name: "Street address" }).fill("2210 E2E Booking Way")
  await expect(page.getByText("We can't find it. Enter it here.")).toBeVisible()
  await page.getByLabel("City").fill("Erie")
  await page.getByLabel("ZIP").fill("80516")
  await page.getByRole("button", { name: "Continue" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Service" })).toBeVisible()
  await page.getByRole("button", { name: /^Sprinkler repair/ }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Details" })).toBeVisible()
  await page.getByText("Yes", { exact: true }).click()
  await page.getByRole("button", { name: "Continue" }).click()

  // The soonest open day is chosen; the customer taps one of its exact times.
  await expect(page.getByRole("heading", { level: 1, name: "Day and time" })).toBeVisible()
  const times = page.getByRole("radio", { name: /\d{1,2}:\d{2} (am|pm)/ })
  await expect(times.first()).toBeVisible()
  await times.first().check({ force: true })
  await page.getByRole("button", { name: "Continue" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible()
  await page.getByLabel("First name").fill("Booking")
  await page.getByLabel("Last name").fill("Walker")
  await page.getByLabel("Email").fill("booking.walker@example.com")
  await page.getByLabel("Phone").fill("(303) 555-0188")
  await page.getByRole("button", { name: "Continue" }).click()

  // No card form is wired here (no publishable key), so the customer chooses Not now, which a one-off may.
  await expect(page.getByRole("heading", { level: 1, name: "Card" })).toBeVisible()
  await page.getByRole("button", { name: "Not now" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Review" })).toBeVisible()
  await page.getByRole("button", { name: "Confirm and book" }).click()
  await page.getByRole("heading", { level: 1, name: "Booked" }).waitFor({ timeout: 8000 }).catch(() => undefined)
  // a refusal stays on the review step with its sentence. The email is on example.com because the form checks the email has a mail server and a made-up .test name never would (practice mode sends nothing either way).
  expect(await page.locator("[data-slot=book-error]").allInnerTexts()).toEqual([])
  await expect(page.getByRole("heading", { level: 1, name: "Booked" })).toBeVisible()

  // The rows are the ones an office-made job has, with the time saved as chosen by the customer.
  const [row] = await sql<{ status: string; start_time: string; start_chosen_by: string; source: string; sold_on: string; address: string; first_name: string; email: string; lines: string }>(
    `select v.status::text, v.start_time, v.start_chosen_by, j.source, j.sold_on::text, p.address, c.first_name, c.email,
            (select count(*)::text from line_item l where l.visit_id = v.id) as lines
       from visit v join job j on j.id = v.job_id join property p on p.id = v.property_id join customer c on c.id = v.customer_id
      where c.email = 'booking.walker@example.com'`,
  )
  expect(row).toMatchObject({ status: "scheduled", start_chosen_by: "customer", source: "site", address: "2210 E2E Booking Way", first_name: "Booking", lines: "1" })
  expect(row?.start_time).toMatch(/^\d{2}:\d{2}$/)

  // The customer's confirmation and the date text are queued, and practice mode sent nothing; the office has one Home row and one email.
  const messages = await sql<{ kind: string; channel: string; status: string }>("select kind, channel::text, status::text from message_log where kind in ('booking-confirmation','date-set') order by kind")
  expect(messages.map((m) => m.kind).sort()).toEqual(expect.arrayContaining(["booking-confirmation", "date-set"]))
  expect(messages.every((m) => m.status !== "sent")).toBe(true)

  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, OWNER.email, "/admin")
  await expect(owner.getByRole("link", { name: /Customer change: Booking Walker booked Repair/ })).toBeVisible()
  await owner.context().close()
})

test("a request for a quote is sent to Ryan and the office sees it in Requests, with no customer or job made", async ({ page, browser }) => {
  const email = "quote.asker@example.com"
  const counts = () => sql<{ customers: number; jobs: number }>("select (select count(*) from customer)::int as customers, (select count(*) from job)::int as jobs")
  const before = await counts()
  await page.goto("/booking")
  await page.getByRole("combobox", { name: "Street address" }).fill("2214 E2E Quote Way")
  await expect(page.getByText("We can't find it. Enter it here.")).toBeVisible()
  await page.getByLabel("City").fill("Erie")
  await page.getByLabel("ZIP").fill("80516")
  await page.getByRole("button", { name: "Continue" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Service" })).toBeVisible()
  await page.getByRole("button", { name: "Need a quote? Request one" }).click()
  await page.getByText("Christmas lights", { exact: true }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Details" })).toBeVisible()
  await page.getByLabel("What do you need?").fill("The roofline and two front trees.")
  await page.getByRole("button", { name: "Continue" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible()
  await page.getByLabel("First name").fill("Quinn")
  await page.getByLabel("Last name").fill("Asker")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Phone").fill("(303) 555-0189")
  await page.getByRole("button", { name: "Send to Ryan" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Request sent" })).toBeVisible()
  await expect(page.getByText("Thanks. We've got your request.")).toBeVisible()

  const [saved] = await sql<{ id: string; source: string; service_name: string; words: string; customer_id: string | null }>("select id, source, service_name, words, customer_id from request where email = $1", [email])
  expect(saved).toMatchObject({ source: "booking-quote", service_name: "Christmas lights", words: "The roofline and two front trees.", customer_id: null })
  expect(await counts()).toEqual(before)

  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, OWNER.email, "/admin/requests")
  await owner.getByRole("button", { name: "Quinn Asker" }).click()
  await expect(owner).toHaveURL(new RegExp(`/admin/requests/${saved!.id}$`))
  await expect(owner.getByText("The roofline and two front trees.")).toBeVisible()
  await expect(owner.getByText("Booking form").first()).toBeVisible()
  await owner.context().close()
})

test("nothing on the website leads to the new booking form, and it asks search engines to keep away", async ({ request }) => {
  const door = /\/booking(?![a-z])/
  for (const path of ["/", "/book", "/services", "/pricing", "/season-pass", "/spring-turn-on", "/sprinkler-blowout", "/sprinkler-repair", "/sitemap.xml", "/llms.txt", "/robots.txt"]) {
    const body = await (await request.get(path)).text()
    expect(body, path).not.toMatch(door)
  }
  const form = await request.get("/booking")
  expect(form.status()).toBe(200)
  expect(await form.text()).toMatch(/<meta name="robots" content="noindex, nofollow"/)
})
