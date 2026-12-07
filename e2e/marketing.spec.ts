import { expect, test } from "./fixtures"

// 9. The marketing site renders: the pages a visitor lands on, the one Book Online in the header, Sign in in the footer, and the booking page's Jobber embed.
for (const path of ["/", "/sprinkler-repair", "/pricing"]) {
  test(`marketing page ${path} renders with one Book Online in the header and Sign in in the footer`, async ({ page }) => {
    const response = await page.goto(path)
    expect(response?.status()).toBe(200)
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible()
    await expect(page.getByRole("banner").getByRole("link", { name: "Book Online" })).toHaveCount(1)
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/account/sign-in")
  })
}

test("/book renders the Jobber booking embed", async ({ page }) => {
  const response = await page.goto("/book")
  expect(response?.status()).toBe(200)
  await expect(page.getByRole("banner").getByRole("link", { name: "Book Online" })).toHaveCount(1)
  // The suite reaches nobody outside, so Jobber's script never loads; what proves the page carries the embed is the slot it fills and the script tag aimed at it.
  const embed = page.locator('script[src*="work_request_embed_snippet.js"]')
  await expect(embed).toBeAttached()
  await expect(embed).toHaveAttribute("form_url", /clienthub\.getjobber\.com\/client_hubs\/.+embedded_work_request_form/)
  const slot = await embed.getAttribute("clienthub_id")
  await expect(page.locator(`[id="${slot}"]`)).toBeAttached()
})
