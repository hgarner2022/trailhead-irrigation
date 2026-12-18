// The one rule for which photo a customer reads: their own upload, or a staff photo marked "Show to customer" once the visit is Complete. Pure, so the
// API (`src/api/v1/photos/access.ts` re-exports it), the serving route and "What we did" on the receipt, the pay page and the emails all read the same rule.

export const customerSees = (photo: { addedBy: string; shownToCustomer: boolean }, visit: { status: string }) =>
  photo.addedBy === "customer" || (photo.shownToCustomer && visit.status === "completed")
