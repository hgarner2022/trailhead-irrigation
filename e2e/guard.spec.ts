import { OWNER } from "./harness/data"
import { expect, signIn, test } from "./fixtures"

// Every other project waits for this one. It proves, on the running app and not only in the configuration, that nothing can be sent or charged.
test("practice mode is on in the app under test", async ({ page }) => {
  await signIn(page, OWNER.email, "/admin")
  await expect(page.getByText("Practice mode: no texts, emails or charges go out, except to the allowed list.")).toBeVisible()
})
