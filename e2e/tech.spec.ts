import { COMPANY_NUMBER, CUSTOMERS, OWNER, TECH, VISIT_IDS } from "./harness/data"
import { expect, postTwilio, settled, signIn, sql, test } from "./fixtures"

// 8. A tech signs in and sees only what a tech may.
test("a tech sees only their own conversations and cannot change anything on a visit", async ({ page, browser }) => {
  for (const who of [CUSTOMERS.grace, CUSTOMERS.henry]) {
    const r = await postTwilio("/api/webhooks/twilio", { From: who.phone, To: COMPANY_NUMBER, Body: `${who.first} here`, MessageSid: `SMe2e${who.first}${Date.now()}`, NumMedia: "0" })
    expect(r.status).toBe(200)
  }

  // The owner, for contrast: has the New job button, and the visit has its action buttons.
  const owner = await (await browser.newContext()).newPage()
  await signIn(owner, OWNER.email, "/admin")
  await expect(owner.getByRole("button", { name: "New job" })).toBeVisible()
  await owner.goto(`/admin?visit=${VISIT_IDS.graceToday}`)
  await settled(owner)
  await expect(owner.getByRole("dialog", { name: "Grace Lindqvist" }).getByRole("button", { name: "Mark done" })).toBeVisible()
  await owner.context().close()

  await signIn(page, TECH.email, "/admin")
  await expect(page.getByRole("heading", { level: 1, name: "Today" })).toBeVisible()
  await expect(page.getByRole("button", { name: "New job" })).toHaveCount(0)

  // Messages: the tech's own customer is there, the owner's is not, and opening the owner's customer by address finds nothing.
  await page.getByRole("button", { name: /^Messages/ }).click()
  const inbox = page.getByRole("dialog", { name: "Messages" })
  await expect(inbox.getByRole("button", { name: /Grace Lindqvist/ })).toBeVisible()
  await expect(inbox.getByRole("button", { name: /Henry Ostrom/ })).toHaveCount(0)
  await page.goto(`/admin?conversation=customer%3A${CUSTOMERS.henry.id}`)
  await settled(page)
  await expect(page.getByText("Conversation not found")).toBeVisible()

  // A visit of their own opens read-only: no Mark done, Move or Cancel. Another person's visit hides the customer's phone and street.
  await page.goto(`/admin?visit=${VISIT_IDS.graceToday}`)
  await settled(page)
  const own = page.getByRole("dialog", { name: "Grace Lindqvist" })
  await expect(own.getByRole("heading", { name: "Grace Lindqvist" })).toBeVisible()
  await expect(own.getByRole("button", { name: "Mark done" })).toHaveCount(0)
  await expect(own.getByRole("button", { name: "Move" })).toHaveCount(0)
  await expect(own.getByRole("button", { name: "Cancel visit" })).toHaveCount(0)
  await page.goto(`/admin?visit=${VISIT_IDS.henryToday}`)
  await settled(page)
  const other = page.getByRole("dialog", { name: "Henry Ostrom" })
  await expect(other.getByRole("heading", { name: "Henry Ostrom" })).toBeVisible()
  await expect(other.getByRole("link", { name: /\(303\) 555-0108/ })).toHaveCount(0)
  await expect(other.getByText("5 Vista Ridge Cir")).toHaveCount(0)
})

// A tech may text only the customers on their own visits, so Send a text is not offered on anyone else's visit.
test("a tech is offered Send a text on their own visit and not on another person's", async ({ page }) => {
  await signIn(page, TECH.email, "/admin")
  await page.goto(`/admin/schedule?visit=${VISIT_IDS.graceToday}`)
  await settled(page)
  const own = page.getByRole("dialog", { name: "Grace Lindqvist" })
  await own.getByRole("button", { name: "More" }).click()
  await expect(page.getByRole("menuitem", { name: "Send a text" })).toBeVisible()
  await page.keyboard.press("Escape")
  await page.goto(`/admin/schedule?visit=${VISIT_IDS.henryToday}`)
  await settled(page)
  const other = page.getByRole("dialog", { name: "Henry Ostrom" })
  await expect(other.getByRole("button", { name: "Mark done" })).toBeVisible()
  await expect(other.getByRole("button", { name: "More" })).toHaveCount(0)
})

test("a tech answers their own customer's text and practice mode keeps it from going out", async ({ page }) => {
  const grace = CUSTOMERS.grace
  const r = await postTwilio("/api/webhooks/twilio", { From: grace.phone, To: COMPANY_NUMBER, Body: "The gate is open", MessageSid: `SMe2eGraceReply${Date.now()}`, NumMedia: "0" })
  expect(r.status).toBe(200)
  await signIn(page, TECH.email, "/admin")
  await page.goto(`/admin?conversation=customer%3A${grace.id}`)
  await settled(page)
  const thread = page.getByRole("dialog", { name: "Grace Lindqvist" })
  await thread.getByRole("textbox", { name: "Text to send" }).fill("On my way.")
  await thread.getByRole("button", { name: "Send text" }).click()
  await expect.poll(async () => (await sql<{ status: string; error: string }>("select status::text, error from message_log where customer_id = $1 and kind = 'note'", [grace.id]))[0]).toEqual({ status: "skipped", error: "contact nobody" })
})
