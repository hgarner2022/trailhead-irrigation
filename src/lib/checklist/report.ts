import type { VisitReportData } from "@/emails/visit-report"
import { customerSees } from "@/lib/photos/customer-sees"

// "What we did" for a customer, shaped from rows (pure; the query is `src/lib/checklist/server/report.ts`). The prototype's block (`VisitReport`, `src/emails/visit-report.ts`)
// draws the checked items and the photos shared with the customer, and nothing else: an unticked item is never in the report (Hannah, Nov 22 2026: "we should never
// send anything that's not checked"), a crew note is never in it (the prototype shows no notes; notes are the crew's), and a photo is in it only when
// `customerSees` says the customer may read it (their own upload, or a staff photo with Show to customer on a Complete visit), the same rule the API and the
// serving route use. Only a Complete visit of the customer has a report. Nothing to show is no report at all (null), so no page or email draws an empty heading.

export interface ReportVisit {
  id: string
  customerId: string
  status: string
}

export interface ReportItem {
  visitId: string
  label: string
  position: number
  done: boolean
}

export interface ReportPhoto {
  id: string
  visitId: string
  addedBy: string
  shownToCustomer: boolean
  deletedAt?: Date | null
}

/**
 * The report of some visits of ONE customer, in visit order: their done items (a label once, even when two visits share it) and the photos the customer may
 * read, oldest first as given, each at `photoUrl(id)`. A visit of another customer, or one that is not Complete, adds nothing. Null when nothing is left.
 */
export function shapeVisitReport(
  customerId: string,
  visits: ReportVisit[],
  items: ReportItem[],
  photos: ReportPhoto[],
  photoUrl: (photoId: string) => string,
): VisitReportData | null {
  const ours = visits.filter((v) => v.customerId === customerId && v.status === "completed")
  const byId = new Map(ours.map((v) => [v.id, v]))
  const labels: string[] = []
  for (const v of ours) {
    for (const i of items.filter((x) => x.visitId === v.id && x.done).sort((a, b) => a.position - b.position)) {
      const label = i.label.trim()
      if (label && !labels.includes(label)) labels.push(label)
    }
  }
  const shown = photos.filter((p) => !p.deletedAt && byId.has(p.visitId) && customerSees(p, byId.get(p.visitId)!))
  if (labels.length === 0 && shown.length === 0) return null
  return { items: labels.map((label) => ({ label, done: true })), photos: shown.map((p) => ({ url: photoUrl(p.id) })) }
}

/** Whether an invoice carries the report: on unless the office unticked "Include the visit report" when it was sent (the `invoice.sent` event's `report: false`). */
export const reportIncluded = (sentDetail: Record<string, unknown> | null | undefined): boolean => sentDetail?.report !== false
