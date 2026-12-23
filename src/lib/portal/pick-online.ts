// Which service a visit is, and whether its customer may pick another day and time for it online. Pure: `changeFor` takes the answer (`picksOnline`), the API's own check
// (`visits.areaDays`, `visits.pick`) and the office's line about the customer's changes read the same one, so a button and its refusal never disagree.

/** The slice of a catalogue row this reads: a database row, `AdminData.services`, or the defaults (`SERVICE_LIST`, which have no id). */
export interface OnlineService {
  id?: string
  key: string
  kind: string
  active?: boolean
  bookable?: boolean
  quoteOnly?: boolean
}

export interface VisitService {
  kind: string
  /** the visit is on a Season Pass: the customer holds it already, so its service need not be sold online on its own */
  isPass: boolean
  /** the service rows the visit names: its own and its live lines' */
  serviceIds: readonly (string | null | undefined)[]
}

/** Whether days and times of a service may be picked online: never a quoted or inactive one, and one that is Off online only for a Season Pass visit. */
const offeredOnline = (service: OnlineService, isPass: boolean): boolean => service.active !== false && !service.quoteOnly && (isPass || service.bookable !== false)

/**
 * The service a visit is for: the row of its own kind its lines name (the one kept off online when they name two, so a visit that took on quoted work stays with the office), else
 * the kind's own row, one booked online first. Undefined for a kind the catalogue does not hold.
 */
export function serviceOfVisit<T extends OnlineService>(visit: VisitService, services: readonly T[]): T | undefined {
  const ofKind = services.filter((x) => x.kind === visit.kind)
  const named = ofKind.filter((x) => x.id !== undefined && visit.serviceIds.includes(x.id))
  if (named.length) return named.find((x) => !offeredOnline(x, visit.isPass)) ?? named[0]
  return ofKind.find((x) => offeredOnline(x, visit.isPass)) ?? ofKind[0]
}

/** Whether the offer rule has days for this visit that its customer may pick from online. */
export function picksOnline(visit: VisitService, services: readonly OnlineService[]): boolean {
  const service = serviceOfVisit(visit, services)
  return service !== undefined && offeredOnline(service, visit.isPass)
}
