/**
 * The Jobs screen's data with what the live job page's newer cards need: a property id and a yard on two jobs' visits (so Property reads its gate code, must be
 * home and access note and has an Edit), one earlier complete visit at Ana's property (so "Past visits" has a row), and photos on Ana's visit (one from the
 * customer, one from the crew). Stories and tests only.
 */
import type { AdminData, SoldJob, Visit, Yard } from "@/lib/admin/types"
import type { PhotoItem } from "@/lib/photos/types"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import { YARD } from "./visits-fixture"

export { JOBS_TODAY }

export const ANA_YARD: Yard = { zones: 8, controller: "Rachio 3 in the garage", gateCode: "5102", mustBeHome: true, accessNote: "Side gate by the garage, dog is friendly.", contactName: "Ana", contactPhone: "+13035550122" }
export const ANA_PROPERTY = "prop-ana"
export const DANA_PROPERTY = "prop-dana"

const photo = (id: string, over: Partial<PhotoItem>): PhotoItem => ({
  id, visitId: "office-owed", jobId: "job-d", customerId: "c-ana", url: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="darkseagreen"/></svg>')}`,
  contentType: "image/jpeg", bytes: 2_000_000, addedBy: "ryan@trailheadirrigation.com", addedByName: "Ryan Garner", byCustomer: false, shownToCustomer: false, canRemove: true, createdAt: "2026-11-10T17:00:00Z", ...over,
})

const pastVisit: Visit = {
  id: "ana-past", clientId: "c-ana", clientName: "Ana Ruiz", town: "Lafayette", kind: "repair", status: "completed", isPass: false, jobberUrl: "", jobId: "job-ana-past", propertyId: ANA_PROPERTY,
  scheduledOn: "2026-10-14", completedOn: "2026-10-14", startAt: "2026-10-14T15:00:00Z", price: 145, personId: "person_truck-1", personName: "Ryan Garner", property: ANA_YARD,
  notes: "Replaced a cracked head in zone 5. Controller battery is low; replace next spring.",
}
const pastJob: SoldJob = {
  id: "job-ana-past", customerId: "c-ana", kind: "repair", status: "done", source: "office", soldOn: "2026-10-13", visitIds: ["ana-past"],
  lines: [{ id: "l-ana-past", name: "Repair", description: "A visit to find the problem and fix what we can that day.", quantity: 1, unitPrice: 145, taxable: false, visitId: "ana-past" }],
  total: 145, payments: [{ id: "pay-ana-past", jobId: "job-ana-past", visitId: "ana-past", amount: 145, method: "venmo", status: "succeeded", paidOn: "2026-10-14" }], money: { paid: 145, total: 145, owed: 0, words: "Paid" },
}

/** The same data with a return visit on one job (scheduled, unpaid, nothing sent): a job with two visits, which is the one that draws a Visits card. */
export function withReturnVisit(data: AdminData, jobId: string, id = `${jobId}-return`): AdminData {
  const first = data.visits.find((v) => v.jobId === jobId)
  if (!first) return data
  const back: Visit = { ...first, id, status: "scheduled", scheduledOn: "2026-12-02", startAt: "2026-12-02T15:00:00Z", completedOn: undefined, payments: [], invoice: undefined, chargeFailed: undefined, price: 95, skipped: undefined }
  return { ...data, visits: [...data.visits, back], jobs: (data.jobs ?? []).map((j) => (j.id === jobId ? { ...j, visitIds: [...j.visitIds, id] } : j)) }
}

/** The same data with one job's scheduled visit moved to Tue, Nov 10, two days before the fixtures' today and never marked complete: a Late visit. */
export function withLateVisit(data: AdminData, jobId: string): AdminData {
  return { ...data, visits: data.visits.map((v) => (v.jobId === jobId && v.status === "scheduled" ? { ...v, scheduledOn: "2026-11-10", startAt: "2026-11-10T16:00:00Z" } : v)) }
}

/** The same data with one job's scheduled visit on the fixtures' today (Thu, Nov 12): the visit's own day, when Mark complete leads. */
export function withVisitToday(data: AdminData, jobId: string): AdminData {
  return { ...data, visits: data.visits.map((v) => (v.jobId === jobId && v.status === "scheduled" ? { ...v, scheduledOn: "2026-11-12", startAt: "2026-11-12T21:00:00Z" } : v)) }
}

export const jobPageData: AdminData = {
  ...jobsData,
  visits: [
    ...jobsData.visits.map((v): Visit => (v.id === "office-owed" ? { ...v, property: ANA_YARD, propertyId: ANA_PROPERTY } : v.id === "office-scheduled" ? { ...v, propertyId: DANA_PROPERTY, property: YARD } : v)),
    pastVisit,
  ],
  // the repair's line carries what the visit includes, as a line made from the catalogue does
  jobs: [...(jobsData.jobs ?? []).map((j) => (j.id === "job-d" ? { ...j, lines: (j.lines ?? []).map((l) => ({ ...l, description: pastJob.lines![0]!.description })) } : j)), pastJob],
  photos: [photo("ph-theirs", { addedBy: "customer", addedByName: null, byCustomer: true, shownToCustomer: true, canRemove: false, addedAtBooking: true, createdAt: "2026-11-06T16:08:00Z" }), photo("ph-ours", { shownToCustomer: true })],
  photosConfigured: true,
}
