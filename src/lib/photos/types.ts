/** A photo as a screen holds it (the API's `PhotoOut`, which this matches): the address a browser uses is `url`, `/api/photos/<id>`, never the store's own. */
export interface PhotoItem {
  id: string
  visitId: string
  jobId: string
  customerId: string
  url: string
  contentType: string
  bytes: number
  /** staff: the email that added it; `customer` for the customer's own; a customer is told `staff` */
  addedBy: string
  addedByName: string | null
  byCustomer: boolean
  shownToCustomer: boolean
  /** staff only: the checklist item this photo was taken for; null for an ordinary visit photo */
  checklistItemId?: string | null
  canRemove: boolean
  createdAt: string
  /** the customer attached it when they booked (the booking flow's optional Add photos): staff see "Added when booked" */
  addedAtBooking?: boolean
  /** a photo of the request the job came from (read through the request, never copied): the job page shows it with the customer's own */
  fromRequest?: boolean
}
