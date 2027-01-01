import { COMPANY_NUMBER, CUSTOMERS, OWNER, TECH, VISIT_IDS } from "./harness/data"
import { expect, explained, postTwilio, settled, signIn, sql, test, openHomeLine } from "./fixtures"

// 8. A tech signs in and sees only what a tech may.
test("a tech sees only their own conversations and visits, with the same visit buttons", async ({ page, browser }) => {
  // a long walk-through (the owner's and the tech's screens, the phone and the laptop, their own job page): more than the default minute
  test.setTimeout(150_000)
  for (const who of [CUSTOMERS.grace, CUSTOMERS.henry]) {
    const r = await postTwilio("/api/webhooks/twilio", { From: who.phone, To: COMPANY_NUMBER, Body: `${who.first} here`, MessageSid: `SMe2e${who.first}${Date.now()}`, NumMedia: "0" })
    expect(r.status).toBe(200)
  }

  // The owner, for contrast: has the New job button, and the visit has its action buttons (the team screens say Complete, not Done).
  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, OWNER.email, "/admin")
  await expect(owner.getByRole("button", { name: "New job" })).toBeVisible()
  // The owner's rail has Reports and Settings (a tech's does not, below).
  await expect(owner.getByRole("link", { name: "Reports" })).toBeVisible()
  await expect(owner.getByRole("link", { name: "Settings" })).toBeVisible()
  await owner.goto(`/admin?visit=${VISIT_IDS.graceToday}`)
  await settled(owner)
  await expect(owner.getByRole("dialog", { name: "Grace Lindqvist" }).getByRole("button", { name: "Mark complete" })).toBeVisible()
  await owner.context().close()

  await signIn(page, TECH.email, "/admin")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  // A tech books jobs like the owner does (docs/ROLES.md); what a tech does not get is Settings, which sends them Home.
  await expect(page.getByRole("button", { name: "New job" })).toBeVisible()
  // The office rail leaves out Reports and Settings for a tech (docs/ROLES.md), at laptop width and on the phone, where the bar has no More left to open.
  await expect(page.getByRole("link", { name: "Customers" }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Reports" })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0)
  // A tech has Quotes (the ones they made) and no Requests (docs/ROLES.md): the rail has the one and not the other, and the Requests address sends them Home.
  await expect(page.getByRole("link", { name: /^Quotes/ })).toBeVisible()
  await expect(page.getByRole("link", { name: /^Requests/ })).toHaveCount(0)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto("/admin")
  await settled(page)
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Jobs" })).toBeVisible()
  // On the phone Quotes is in More; Requests, Reports and Settings are not.
  await page.getByRole("button", { name: /^More/ }).click()
  await expect(page.getByRole("link", { name: /^Quotes/ })).toBeVisible()
  await expect(page.getByRole("link", { name: /^Requests/ })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Reports" })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0)
  await page.keyboard.press("Escape")
  await page.screenshot({ path: "test-results/tech-375.png" })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.screenshot({ path: "test-results/tech-1280.png" })
  await page.goto("/admin/settings")
  await expect(page).toHaveURL(/\/admin$/)
  await page.goto("/admin/requests")
  await expect(page).toHaveURL(/\/admin$/)
  // The redirect lands before the page has hydrated, and a button pressed before then does nothing, so the inbox would never open (the flicker this walk-through had):
  // wait for the page's own requests to finish first, as every other step here does.
  await settled(page)

  // Messages: the tech's own customer is there, the owner's is not, and opening the owner's customer by address finds nothing.
  await explained(page, "the tech's Messages inbox", async () => {
    await page.getByRole("button", { name: /^Messages/ }).click()
    const inbox = page.getByRole("dialog", { name: "Messages" })
    await expect(inbox.getByRole("button", { name: /Grace Lindqvist/ })).toBeVisible()
    await expect(inbox.getByRole("button", { name: /Henry Ostrom/ })).toHaveCount(0)
  })
  await page.goto(`/admin?conversation=customer%3A${CUSTOMERS.henry.id}`)
  await settled(page)
  await expect(page.getByText("Conversation not found")).toBeVisible()

  // Their own job is a page; the owner's job is not there.
  const [mine] = await sql<{ id: string }>("select job_id as id from visit where id = $1", [VISIT_IDS.graceToday])
  const [theirs] = await sql<{ id: string }>("select job_id as id from visit where id = $1", [VISIT_IDS.henryToday])
  await page.goto(`/admin/jobs/${mine!.id}`)
  await settled(page)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.getByText(/^for Grace Lindqvist · Sold/)).toBeVisible()
  await expect(page.getByRole("button", { name: "Mark complete" })).toBeVisible()
  await page.screenshot({ path: "test-results/tech-job-1280.png" })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({ path: "test-results/tech-job-375.png" })
  await page.addStyleTag({ content: "[data-slot=admin-tabbar]{display:none !important}[data-slot=record-page-actions]{position:static !important}" })
  await page.screenshot({ path: "test-results/tech-job-375-full.png", fullPage: true })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`/admin/jobs/${theirs!.id}`)
  await settled(page)
  await expect(page.getByText("That page is not here.")).toBeVisible()

  // A visit of their own opens with the same visit bar as the owner's (a tech does every action on their own records, docs/ROLES.md). Another person's visit stays closed.
  await page.goto(`/admin?visit=${VISIT_IDS.graceToday}`)
  await settled(page)
  const own = page.getByRole("dialog", { name: "Grace Lindqvist" })
  await expect(own.getByRole("heading", { name: "Grace Lindqvist" })).toBeVisible()
  await expect(own.getByRole("button", { name: "Mark complete" })).toBeVisible()
  await expect(own.getByRole("button", { name: "Move" })).toBeVisible()
  // her job has this one visit, so the one cancel reads Cancel job (Dec 26 2026)
  await expect(own.getByRole("button", { name: "Cancel job" })).toBeVisible()
  await page.goto(`/admin?visit=${VISIT_IDS.henryToday}`)
  await settled(page)
  // Another person's visit does not open at all for a tech (the API reads every record against what the tech sees, docs/plans/2026-12-02-tech-scope.md): no panel, no name, no phone, no street.
  await expect(page.getByRole("dialog", { name: "Henry Ostrom" })).toHaveCount(0)
  await expect(page.getByText("Henry Ostrom")).toHaveCount(0)
  await expect(page.getByRole("link", { name: /\(303\) 555-0108/ })).toHaveCount(0)
  await expect(page.getByText("5 Vista Ridge Cir")).toHaveCount(0)
})

// A tech may text only the customers on their own visits; another person's visit does not open for them at all.
test("a tech is offered Send a text on their own visit, and another person's visit does not open", async ({ page }) => {
  await signIn(page, TECH.email, "/admin")
  await page.goto(`/admin/schedule?visit=${VISIT_IDS.graceToday}`)
  await settled(page)
  const own = page.getByRole("dialog", { name: "Grace Lindqvist" })
  await own.getByRole("button", { name: "More" }).click()
  await expect(page.getByRole("menuitem", { name: "Send a text" })).toBeVisible()
  await page.keyboard.press("Escape")
  await page.goto(`/admin/schedule?visit=${VISIT_IDS.henryToday}`)
  await settled(page)
  // A tech's scope (docs/plans/2026-12-02-tech-scope.md) keeps another person's visit closed, so there is nothing on it to offer a text from.
  await expect(page.getByRole("dialog", { name: "Henry Ostrom" })).toHaveCount(0)
  await expect(page.getByText("Henry Ostrom")).toHaveCount(0)
})

test("a tech answers their own customer's text and practice mode keeps it from going out", async ({ page }) => {
  const grace = CUSTOMERS.grace
  const r = await postTwilio("/api/webhooks/twilio", { From: grace.phone, To: COMPANY_NUMBER, Body: "The gate is open", MessageSid: `SMe2eGraceReply${Date.now()}`, NumMedia: "0" })
  expect(r.status).toBe(200)
  await signIn(page, TECH.email, "/admin")
  await page.goto(`/admin?conversation=customer%3A${grace.id}`)
  await settled(page)
  const thread = page.getByRole("dialog", { name: "Grace Lindqvist" })
  // The thread is read after the page hydrates; the box is usable once the customer's own text is on screen.
  await expect(thread.getByText("The gate is open")).toBeVisible()
  await thread.getByRole("textbox", { name: "Text to Grace" }).fill("On my way.")
  await thread.getByRole("button", { name: "Send the text" }).click()
  await expect.poll(async () => (await sql<{ status: string; error: string }>("select status::text, error from message_log where customer_id = $1 and kind = 'note'", [grace.id]))[0]).toEqual({ status: "skipped", error: "contact nobody" })
})

// A tech asks for time off from their name at the top of their column on the Schedule; it is a request until an admin approves it (docs/ROLES.md). A colleague's name stays plain text.
test("a tech asks for a day off from the Schedule, the owner approves it on Home, and the tech sees the band and removes it", async ({ page, browser }) => {
  test.setTimeout(150_000)
  await signIn(page, TECH.email, "/admin/schedule")
  await page.goto("/admin/schedule?view=day")
  await settled(page)
  await expect(page.getByRole("button", { name: "Time off for Ryan Garner" })).toHaveCount(0)
  const mine = page.getByRole("button", { name: "Time off for Tech Two" })
  await expect(mine).toBeVisible()
  await mine.click()
  const dialog = page.getByRole("dialog", { name: "Request time off" })
  await expect(dialog.getByRole("combobox", { name: "Person" })).toHaveCount(0)
  await dialog.getByRole("button", { name: "Request time off" }).click()
  await expect(dialog).toHaveCount(0)
  // nothing is blocked while it waits
  await expect(page.getByText("Request sent")).toBeVisible()
  await expect(page.locator('[data-slot="time-off-band"]')).toHaveCount(0)
  const rows = async () => sql<{ status: string }>("select status from time_off where person_id = $1 and removed_at is null", [TECH.id])
  await expect.poll(async () => (await rows()).map((r) => r.status)).toEqual(["pending"])

  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, OWNER.email, "/admin")
  await openHomeLine(owner, "time-off")
  await owner.getByRole("button", { name: "Review" }).click()
  await owner.getByRole("dialog", { name: "Time off request" }).getByRole("button", { name: "Approve" }).click()
  await expect.poll(async () => (await rows()).map((r) => r.status)).toEqual(["approved"])

  await page.reload()
  await settled(page)
  await expect(page.locator('[data-slot="time-off-band"]')).toHaveCount(1)
  await page.screenshot({ path: "test-results/tech-time-off-1280.png" })
  // the name opens the dialog again, and the saved day is listed with Remove
  await mine.click()
  await dialog.getByRole("button", { name: /^Remove time off .* for Tech Two$/ }).click()
  await expect(page.locator('[data-slot="time-off-band"]')).toHaveCount(0)
  await expect.poll(async () => (await rows()).length).toBe(0)
  // on a phone the name is a 44 px target
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto("/admin/schedule?view=day")
  await settled(page)
  const phoneName = page.getByRole("button", { name: "Time off for Tech Two" })
  await expect(phoneName).toBeVisible()
  expect((await phoneName.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await page.screenshot({ path: "test-results/tech-time-off-375.png" })
})
