import { describe, expect, it } from "vitest"
import { legacyCustomerRedirect } from "./legacy-customer"

// Every address that used to open the customer panel reaches the customer's page: the redirect runs for any admin page.
describe("legacyCustomerRedirect", () => {
  it.each(["/admin", "/admin/schedule", "/admin/jobs", "/admin/customers", "/admin/invoices", "/admin/quotes", "/admin/requests", "/admin/reports", "/admin/settings"])("%s?customer=c1 goes to the page", (path) => {
    expect(legacyCustomerRedirect(path, "?customer=c1")).toBe("/admin/customers/c1")
  })
  it("leaves New quote for a customer alone: the id is who the quote is for", () => {
    expect(legacyCustomerRedirect("/admin/quotes", "?new=1&customer=c1")).toBeNull()
  })
  it("keeps the id safe for an address and ignores other addresses", () => {
    expect(legacyCustomerRedirect("/admin", "?customer=cus%20x%2Fy")).toBe("/admin/customers/cus%20x%2Fy")
    expect(legacyCustomerRedirect("/admin", "?job=j1")).toBeNull()
    expect(legacyCustomerRedirect("/admin/customers/c1", "?customer=c1")).toBeNull()
    expect(legacyCustomerRedirect("/account", "?customer=c1")).toBeNull()
  })
})
