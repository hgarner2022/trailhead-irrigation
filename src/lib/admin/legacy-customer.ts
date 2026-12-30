import { customerUrl } from "./links"

/**
 * An older address that opened the customer in a side panel (`/admin?customer=<id>`, `/admin/schedule?customer=<id>`, `/admin/customers?customer=<id>`, a link in an old
 * email or bookmark, on any admin page) goes to the customer's own page. Null for every other address, and for the page itself. Pure; the proxy runs it on every /admin request.
 */
export function legacyCustomerRedirect(pathname: string, search: string): string | null {
  if (pathname !== "/admin" && !pathname.startsWith("/admin/")) return null
  if (pathname.startsWith("/admin/customers/") || pathname.startsWith("/admin/sign-in")) return null
  const params = new URLSearchParams(search)
  // `?new=1&customer=<id>` is New quote for that customer (their page's own button), never a customer to open
  if (params.has("new")) return null
  const id = params.get("customer")
  return id ? customerUrl(id) : null
}
