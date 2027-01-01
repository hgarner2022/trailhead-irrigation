import { ORG_ID, OWNER } from "./harness/data"
import type { Page } from "playwright/test"
import { expect, saveStripeCard, signIn, sql, test } from "./fixtures"

// The new booking form, wired to the real backend and open here only (APP_BOOKING_FORM=on is set in e2e/harness/env.mjs and nowhere else).
// 1. A new customer books a repair at an exact time, and the office sees it. 2. A request for a quote ("Send to Ryan") lands in the office's Requests and makes nothing else.
// 3. Nothing on the website leads to the form. 4. A card saved through the pretend Stripe is kept on the customer. 5. A fall blowout (a service with no dates of its own) is
// booked inside its season. 6. A service we quote named in the address opens the request path. 7. With no day open, "Send to Ryan" lands as a request. 8. A time taken before Book goes back
// to the day step. 9. The browser's Back after a refused Continue on Details goes one step at a time. 10. A signed-in customer books for the address on their account.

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
  // Back and Continue stay at the bottom of the screen, so a time low on the page is brought to the middle first, as a person scrolls to it.
  await times.first().evaluate((el) => el.scrollIntoView({ block: "center" }))
  await times.first().check({ force: true })
  await page.getByRole("button", { name: "Continue" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible()
  await page.getByLabel("First name").fill("Booking")
  await page.getByLabel("Last name").fill("Walker")
  await page.getByLabel("Email").fill("booking.walker@example.com")
  await page.getByLabel("Phone").fill("(303) 555-0188")
  await page.getByRole("button", { name: "Continue" }).click()

  // The customer chooses Not now, which a one-off may (test 4 saves a card).
  await expect(page.getByRole("heading", { level: 1, name: "Card" })).toBeVisible()
  await page.getByRole("button", { name: "Not now" }).click()

  await expect(page.getByRole("heading", { level: 1, name: "Review" })).toBeVisible()
  // Review is a receipt: nothing is due today, no card was given, and nothing on it is a Change link
  await expect(page.locator("[data-slot=receipt-due]")).toHaveText("$0")
  await expect(page.locator("[data-slot=receipt-charge]")).toHaveText("You pay by card, check, Venmo or cash.")
  await expect(page.getByRole("button", { name: /^Change/ })).toHaveCount(0)
  await page.getByRole("button", { name: "Confirm and book" }).click()
  await page.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ }).waitFor({ timeout: 8000 }).catch(() => undefined)
  // a refusal stays on the review step with its sentence. The email is on example.com because the form checks the email has a mail server and a made-up .test name never would (practice mode sends nothing either way).
  expect(await page.locator("[data-slot=book-error]").allInnerTexts()).toEqual([])
  await expect(page.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })).toBeVisible()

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
  // news is under Home's Updates line (Jan 1 2027)
  await owner.getByText("Updates", { exact: true }).click()
  await expect(owner.getByRole("link", { name: /Customer change: Booking Walker booked Sprinkler repair/ })).toBeVisible()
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
  await expect(page.getByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeVisible()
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

// Every walk here comes from this one machine, and the public brake allows 20 calls a minute per address (each step renews the held time), so each test
// is given its own documentation address (TEST-NET-2), as separate customers would have.
let caller = 10
test.beforeEach(async ({ page }) => {
  await page.context().setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${caller++}` })
})

/** The address step with typed fields (no address search is wired in the end-to-end app). */
async function typeAddress(page: Page, street: string, path = "/booking") {
  await page.goto(path)
  await page.getByRole("combobox", { name: "Street address" }).fill(street)
  await expect(page.getByText("We can't find it. Enter it here.")).toBeVisible()
  await page.getByLabel("City").fill("Erie")
  await page.getByLabel("ZIP").fill("80516")
  await page.getByRole("button", { name: "Continue" }).click()
}

async function pickFirstTime(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "Day and time" })).toBeVisible()
  const times = page.getByRole("radio", { name: /\d{1,2}:\d{2} (am|pm)/ })
  await expect(times.first()).toBeVisible()
  await times.first().evaluate((el) => el.scrollIntoView({ block: "center" }))
  await times.first().check({ force: true })
  await page.getByRole("button", { name: "Continue" }).click()
}

async function fillContact(page: Page, first: string, last: string, email: string, phone: string) {
  await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible()
  await page.getByLabel("First name").fill(first)
  await page.getByLabel("Last name").fill(last)
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Phone").fill(phone)
}

test("a card saved on the card step is kept on the customer and nothing is charged", async ({ page }) => {
  await typeAddress(page, "2220 E2E Card Way")
  await page.getByRole("button", { name: /^Sprinkler repair/ }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByText("Yes", { exact: true }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await pickFirstTime(page)
  await fillContact(page, "Carla", "Card", "carla.card@example.com", "(303) 555-0191")
  await page.getByRole("button", { name: "Continue" }).click()

  // Stripe's own form is the pretend one (e2e/fixtures.ts); the session is saved on the pretend Stripe API first, as Stripe's servers would.
  await expect(page.getByRole("heading", { level: 1, name: "Card" })).toBeVisible()
  // the pretend form is drawn once this booking's setup session exists, so the session saved is this one
  await expect(page.getByRole("button", { name: "Save card (pretend Stripe)" })).toBeVisible()
  // one primary on this step: Stripe's own button. The bar has Back and no Continue or Save card that would do nothing.
  const bar = page.locator("[data-slot=flow-actions]")
  await expect(bar.getByRole("button", { name: "Back" })).toBeVisible()
  await expect(bar.getByRole("button")).toHaveCount(1)
  await saveStripeCard({ brand: "mastercard", last4: "4444" })
  await page.getByRole("button", { name: "Save card (pretend Stripe)" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Review" })).toBeVisible()
  // the card just saved, read back from the booking's own session, never the sample Visa
  await expect(page.getByText("Mastercard ending 4444")).toBeVisible()
  await expect(page.getByText("Visa ending 4242")).toHaveCount(0)
  await expect(page.locator("[data-slot=receipt-due]")).toHaveText("$0")
  await expect(page.locator("[data-slot=receipt-charge]")).toContainText("Charged after the visit.")
  await page.getByRole("button", { name: "Confirm and book" }).click()
  await expect(page.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText("Mastercard ending 4444")).toBeVisible()
  const [visit] = await sql<{ first: string; told: boolean }>(
    `select split_part(p.name, ' ', 1) as first, exists (select 1 from message_log m where m.visit_id = v.id and m.kind = 'day-before') as told
     from visit v join customer c on c.id = v.customer_id join person p on p.id = v.person_id where c.email = 'carla.card@example.com'`,
  )
  // who is coming is the person the booked time belongs to, from the moment it is booked (the emails' rule, Dec 26 2026); never "We're coming"
  await expect(page.getByText(new RegExp(`(${visit!.first}|The Trailhead crew) is coming tomorrow at \\d{1,2}:\\d{2} (am|pm)\\.`))).toBeVisible()
  await expect(page.getByText(/We're coming/)).toHaveCount(0)
  // the calendar links are the visit's own and the .ics opens with no sign-in
  const ics = await page.getByRole("link", { name: "Apple or Outlook" }).getAttribute("href")
  expect(ics).toMatch(/\/api\/visits\/[^/]+\/calendar\.ics\?token=/)
  const file = await page.request.get(ics!)
  expect(file.status()).toBe(200)
  expect(await file.text()).toContain("BEGIN:VCALENDAR")
  expect(await page.getByRole("link", { name: "Google" }).getAttribute("href")).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE&text=/)

  const [customer] = await sql<{ card_last4: string | null; stripe_payment_method_id: string | null }>("select card_last4, stripe_payment_method_id from customer where email = 'carla.card@example.com'")
  expect(customer).toMatchObject({ card_last4: "4444" })
  expect(customer?.stripe_payment_method_id).toMatch(/^pm_/)
  expect(await sql("select c.id from charge c join customer u on u.id = c.customer_id where u.email = 'carla.card@example.com'")).toEqual([])
})

test("a fall blowout, a service with no dates of its own, is offered and booked inside its season", async ({ page }) => {
  // The seed's blowout has no bookable dates, so the form offers days in the blowout's season window; the server must accept the same days (it used to look
  // only 56 days ahead and refuse every one of them outside the season). Today's date does not matter: the season ahead is always in the offer.
  await sql("update service set bookable_from = null, bookable_to = null where key = 'blowout'")
  await typeAddress(page, "2224 E2E Blowout Way")
  await page.getByRole("button", { name: /^Fall blowout/ }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByText("Yes", { exact: true }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await pickFirstTime(page)
  await fillContact(page, "Bea", "Blowout", "bea.blowout@example.com", "(303) 555-0192")
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("button", { name: "Not now" }).click()
  await page.getByRole("button", { name: "Confirm and book" }).click()
  await page.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ }).waitFor({ timeout: 10_000 }).catch(() => undefined)
  expect(await page.locator("[data-slot=book-error]").allInnerTexts()).toEqual([])
  await expect(page.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })).toBeVisible()

  const [visit] = await sql<{ kind: string; status: string; month: number }>(
    "select v.kind::text, v.status::text, extract(month from v.scheduled_on)::int as month from visit v join customer c on c.id = v.customer_id where c.email = 'bea.blowout@example.com'",
  )
  expect(visit).toMatchObject({ kind: "blowout", status: "scheduled" })
  // the seed's blowout window is October and November
  expect([10, 11]).toContain(visit?.month)
})

test("a service we quote named in the address opens the request path and ends with Send to Ryan", async ({ page }) => {
  await typeAddress(page, "2226 E2E Lights Way", "/booking?service=lights")
  // the service is chosen already (a quote button on its own page opens the form this way), so the Service step is not asked and Details names it
  await expect(page.getByRole("heading", { level: 1, name: "Details" })).toBeVisible()
  await expect(page.locator("[data-slot=quote-service-name]")).toHaveText("Christmas lights")
  await page.getByRole("button", { name: "Continue" }).click()
  await fillContact(page, "Lia", "Lights", "lia.lights@example.com", "(303) 555-0193")
  await page.getByRole("button", { name: "Send to Ryan" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeVisible()
  const saved = await sql<{ service_key: string; customer_id: string | null }>("select service_key, customer_id from request where email = 'lia.lights@example.com'")
  expect(saved).toEqual([{ service_key: "lights", customer_id: null }])
})

test("with no day open, Send to Ryan sends a request with what would suit the customer and books nothing", async ({ page }) => {
  // Every person is off every day the repair could be offered (it looks 56 days ahead); the rows are removed after, so the other walks keep their days.
  await sql(
    `insert into time_off (id, organization_id, person_id, from_day, to_day, created_by)
     select 'off_e2e_full_' || p.id || '_' || d::date::text, p.organization_id, p.id, d::date, d::date, 'e2e'
       from person p, generate_series(current_date, current_date + 70, interval '1 day') d`,
  )
  try {
    await typeAddress(page, "2228 E2E Full Way")
    await page.getByRole("button", { name: /^Sprinkler repair/ }).click()
    await page.getByRole("button", { name: "Continue" }).click()
    await page.getByText("Yes", { exact: true }).click()
    await page.getByRole("button", { name: "Continue" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Day and time" })).toBeVisible()
    await expect(page.getByText("These days are full. We'll call you to find one.")).toBeVisible()
    await page.getByLabel(/When would suit you\?/).fill("Any weekday morning")
    await page.getByRole("button", { name: "Continue" }).click()
    await fillContact(page, "Fae", "Full", "fae.full@example.com", "(303) 555-0194")
    await page.getByRole("button", { name: "Continue" }).click()
    // no card step: nothing is charged until a day is set
    await expect(page.getByRole("heading", { level: 1, name: "Review" })).toBeVisible()
    await page.getByRole("button", { name: "Send to Ryan" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Thanks. We've got your request." })).toBeVisible()
    const saved = await sql<{ source: string; words: string; customer_id: string | null }>("select source, words, customer_id from request where email = 'fae.full@example.com'")
    expect(saved).toEqual([{ source: "booking-quote", words: "When would suit you? Any weekday morning", customer_id: null }])
    expect(await sql("select id from customer where email = 'fae.full@example.com'")).toEqual([])
  } finally {
    await sql("delete from time_off where created_by = 'e2e'")
  }
})

test("a time taken before Book goes back to the day step with the sentence there and the open days asked again", async ({ page }) => {
  await typeAddress(page, "2230 E2E Taken Way")
  await page.getByRole("button", { name: /^Sprinkler repair/ }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByText("Yes", { exact: true }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await pickFirstTime(page)
  await fillContact(page, "Tia", "Taken", "tia.taken@example.com", "(303) 555-0195")
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("button", { name: "Not now" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Review" })).toBeVisible()
  // someone else takes the day while the customer reads Review: every person is off on the day held for this booking
  // the hold is saved in the background after the time is tapped, so wait for its row
  await expect.poll(async () => (await sql("select id from slot_hold")).length, { timeout: 10_000 }).toBeGreaterThan(0)
  const [held] = await sql<{ day: string }>("select day::text from slot_hold order by created_at desc limit 1")
  await sql(
    `insert into time_off (id, organization_id, person_id, from_day, to_day, created_by)
     select 'off_e2e_taken_' || p.id, p.organization_id, p.id, $1::date, $1::date, 'e2e' from person p`,
    [held!.day],
  )
  try {
    await page.getByRole("button", { name: "Confirm and book" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "Day and time" })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText("That day is not one of the days on offer; pick another.")).toBeVisible()
    // the days are asked again (the ones on screen stay until the new ones arrive): another time books
    await page.waitForLoadState("networkidle")
    await expect(page.getByRole("heading", { level: 2, name: /9999/ })).toHaveCount(0)
    await pickFirstTime(page)
    await page.getByRole("button", { name: "Continue" }).click()
    await page.getByRole("button", { name: "Not now" }).click()
    await page.getByRole("button", { name: "Confirm and book" }).click()
    await expect(page.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })).toBeVisible({ timeout: 10_000 })
    const [visit] = await sql<{ day: string }>("select v.scheduled_on::text as day from visit v join customer c on c.id = v.customer_id where c.email = 'tia.taken@example.com'")
    expect(visit?.day).not.toBe(held!.day)
  } finally {
    await sql("delete from time_off where created_by = 'e2e'")
  }
})

test("from a service's own page the Service step is not asked; the browser's Back after a refused Continue on Details goes one step at a time, and the counter is the booking's own", async ({ page }) => {
  // what the repair page's Book Online opens (Hannah, Dec 26 2026: "You shouldn't have to select the service")
  await page.goto("/booking?service=repair")
  await expect(page.getByText("Step 1 of 6")).toBeVisible()
  await page.getByRole("combobox", { name: "Street address" }).fill("2232 E2E Back Way")
  await expect(page.getByText("We can't find it. Enter it here.")).toBeVisible()
  await page.getByLabel("City").fill("Erie")
  await page.getByLabel("ZIP").fill("80516")
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Details" })).toBeVisible()
  await expect(page.getByText("Step 2 of 6")).toBeVisible()
  await expect(page.locator("[data-slot=booking-price]")).toContainText("Sprinkler repair")
  // Continue with no answer is refused and adds no history entry
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByText("Yes", { exact: true }).click()
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Day and time" })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole("heading", { level: 1, name: "Details" })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole("heading", { level: 1, name: "Address" })).toBeVisible()
})

test("a signed-in customer finds their address on file, books for it, and nothing new is made", async ({ page }) => {
  // on example.com, as the form checks the email has a mail server
  const faye = { id: "cus_e2e_faye", email: "faye.onfile@example.com" }
  await sql("insert into customer (id, organization_id, first_name, last_name, email, phone) values ($1, $2, 'Faye', 'Holloway', $3, '+13035550161')", [faye.id, ORG_ID, faye.email])
  await sql("insert into property (id, organization_id, customer_id, address, town, zones, gate_code) values ($1, $2, $3, '58 Onfile Ct', 'Erie', 7, '7788')", [`prop_${faye.id}`, ORG_ID, faye.id])

  // not signed in: the address box, and nothing about anyone
  await page.goto("/booking?service=repair")
  await expect(page.getByRole("combobox", { name: "Street address" })).toBeVisible()
  await expect(page.getByRole("radio")).toHaveCount(0)

  await signIn(page, faye.email)
  await page.goto("/booking?service=repair")
  await expect(page.getByRole("radio", { name: /58 Onfile Ct/ })).toBeChecked()
  expect(await page.content()).not.toContain("7788")
  await page.getByRole("button", { name: "Continue" }).click()
  // the address named the service (`?service=repair`), so the Service step is not asked
  await expect(page.getByRole("heading", { level: 1, name: "Details" })).toBeVisible()
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Day and time" })).toBeVisible()
  const times = page.getByRole("radio", { name: /\d{1,2}:\d{2} (am|pm)/ })
  await expect(times.first()).toBeVisible()
  await times.first().evaluate((el) => el.scrollIntoView({ block: "center" }))
  await times.first().check({ force: true })
  await page.getByRole("button", { name: "Continue" }).click()
  await expect(page.getByLabel("First name")).toHaveValue("Faye")
  await expect(page.getByLabel("Email")).toHaveValue(faye.email)
  await expect(page.getByLabel("Phone")).toHaveValue("(303) 555-0161")
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("button", { name: "Not now" }).click()
  await page.getByRole("button", { name: "Confirm and book" }).click()
  await expect(page.getByRole("heading", { level: 1, name: /is (booked|reserved)\.$/ })).toBeVisible()

  // the visit is on their own property, and no second customer or property was made
  const visits = await sql<{ customer_id: string; property_id: string }>("select v.customer_id, v.property_id from visit v join property p on p.id = v.property_id where p.address = '58 Onfile Ct'")
  expect(visits).toEqual([{ customer_id: faye.id, property_id: `prop_${faye.id}` }])
  const [n] = await sql<{ customers: string; properties: string }>("select (select count(*)::text from customer where email = $1) as customers, (select count(*)::text from property where customer_id = $2) as properties", [faye.email, faye.id])
  expect(n).toEqual({ customers: "1", properties: "1" })
})
