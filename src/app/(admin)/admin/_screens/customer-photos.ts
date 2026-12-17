import type { AdminData } from "@/lib/admin/types"
import type { PhotoItem } from "@/lib/photos/types"

/**
 * The Photos card on the customer's page: the photos the CUSTOMER sent, on any of their visits (`byCustomer`) or with the request a job of theirs came from (`fromRequest`), oldest first, once each.
 * Read from the admin data's photos (`loadAdminPhotos`, which already holds a tech to the visits they had and gives them no request's); staff only, and the page offers no Remove.
 */
export function customerPhotosOf(data: Pick<AdminData, "photos">, customerId: string): PhotoItem[] {
  const seen = new Set<string>()
  return (data.photos ?? []).filter((p) => p.customerId === customerId && (p.byCustomer || p.fromRequest) && !seen.has(p.id) && Boolean(seen.add(p.id)))
}
