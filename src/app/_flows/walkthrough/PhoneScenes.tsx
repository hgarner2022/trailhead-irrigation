import type { ReactNode } from "react"
import { AccountNav } from "@/components/blocks/AccountNav"
import { AccountLoading, CheckoutLoading, PayLoading } from "@/components/blocks/CustomerLoading"
import { CustomerError } from "@/components/blocks/CustomerError"
import { bookingCatalogue } from "@/lib/booking/services"
import { SERVICE_LIST } from "@/lib/services"
import { typedPlace } from "@/lib/places"
import { FIXTURE_HOME, FIXTURE_PLACES } from "@/lib/places/fixture"
import { PayNotFound } from "@/app/(checkout)/pay/_screens/PayNotFound"
import { AccountNotFound } from "@/app/(account)/account/_screens/AccountNotFound"
import { andrea, canceledRepairJob, dana, invoicedJob, passJob, passJobAllDone, passJobCanceled, pastDueJob, passJobAsking, passJobCanceledVisit, passOf, repairJob, TODAY, walkTurnOnInsideCutoff, walkTurnOnJob, walkTurnOnWindowTold } from "@/app/(account)/account/_screens/account-fixtures"
import { aprilPass, aprilTimes } from "@/app/(account)/account/_screens/pass-purchase-fixtures"
import { DetailsScreen } from "@/app/(account)/account/_screens/DetailsScreen"
import { HomeScreen } from "@/app/(account)/account/_screens/HomeScreen"
import { VisitScreen } from "@/app/(account)/account/_screens/VisitScreen"
import { VisitsScreen } from "@/app/(account)/account/_screens/VisitsScreen"
import { PassEmptyScreen } from "@/app/(account)/account/pass/_screens/PassEmptyScreen"
import { PassPageScreen } from "@/app/(account)/account/pass/_screens/PassPageScreen"
import type { BookingFormProps } from "@/app/(booking)/booking/_screens/booking-form-types"
import { offers } from "./walk-data"

// The screens of the customer walk in the other situations a customer can be in (`situations.ts`): the empty account, a visit tomorrow, no visits, an old link. Each is the real screen over a
// fixture from its own stories; a function answers null for the usual situation, which the walk draws from its own state (so Reschedule, Cancel and Pay keep working there).

type PortalJobType = typeof passJob
const ok = async () => ({ ok: true as const })
const actions = { onReschedule: ok, onRescheduleTime: ok, onCancel: ok }
const noPhotos = { items: [], configured: true, onAdd: ok } as unknown as NonNullable<Parameters<typeof VisitScreen>[0]["photos"]>
const newCustomer = { ...andrea, hasHeldPass: false, card: null }

export const Nav = ({ at, children }: { at: string; children: ReactNode }) => (
  <div className="bg-stone">
    <AccountNav firstName="Andrea" current={at} />
    {children}
  </div>
)
const loading = (page: "home" | "visits" | "pass" | "details", at: string) => <Nav at={at}><AccountLoading page={page} /></Nav>

/** `onRetry` is what Try again does on the error screen: the walk puts the step back to its usual screen. */
export function emptyHome(sit: string, onRetry: () => void = () => {}): ReactNode {
  if (sit === "loading") return loading("home", "/account")
  if (sit === "error") return <Nav at="/account"><main className="mx-auto max-w-xl container-padding-x py-10"><CustomerError onRetry={onRetry} /></main></Nav>
  // the stories' own: a pass holder with every visit done, nothing in season, and every service off
  if (sit === "alldone") return <Nav at="/account"><HomeScreen customer={andrea} jobs={[passJobAllDone]} today="2027-11-20" pass={passOf(passJobAllDone)} {...actions} /></Nav>
  if (sit === "offseason") return <Nav at="/account"><HomeScreen customer={newCustomer} jobs={[repairJob]} today="2028-01-12" pass={null} {...actions} /></Nav>
  if (sit === "nothingonoffer") return <Nav at="/account"><HomeScreen customer={newCustomer} jobs={[]} today={TODAY} pass={null} catalogue={bookingCatalogue(SERVICE_LIST, { repair: "off", "spring-turn-on": "off", "fall-blowout": "off" })} {...actions} /></Nav>
  const jobs: PortalJobType[] = sit === "returning" ? [repairJob] : sit === "invoice" ? [invoicedJob] : []
  const today = sit === "returning" ? "2027-10-06" : TODAY
  return <Nav at="/account"><HomeScreen customer={sit === "invoice" ? andrea : newCustomer} jobs={jobs} today={today} pass={null} {...actions} /></Nav>
}

export function homeScene(sit: string): ReactNode {
  const home = (jobs: PortalJobType[], today: string, extra: Partial<Parameters<typeof HomeScreen>[0]> = {}) => <Nav at="/account"><HomeScreen customer={andrea} jobs={jobs} today={today} pass={passOf(jobs[0]!)} offers={offers} {...actions} {...extra} /></Nav>
  if (sit === "asking") return home([passJobAsking, repairJob], "2027-09-10", { ask: "blowout", onSavePreference: () => {} })
  if (sit === "tomorrow") return home([walkTurnOnInsideCutoff, repairJob], "2027-04-27", { pass: null })
  if (sit === "canceled") return home([passJobCanceledVisit, repairJob], TODAY)
  if (sit === "pass") return home([passJob, repairJob], TODAY, { pass: aprilPass, times: aprilTimes })
  if (sit === "invoice") return home([passJob, invoicedJob, repairJob], TODAY)
  if (sit === "pastdue") return home([pastDueJob, repairJob], TODAY, { pass: passOf(passJob) })
  if (sit === "passcanceled") return home([passJobCanceled, repairJob], TODAY, { pass: null })
  return sit === "loading" ? loading("home", "/account") : null
}

export function listScene(sit: string): ReactNode {
  if (sit === "loading") return loading("visits", "/account/visits")
  if (sit === "none") return <Nav at="/account/visits"><VisitsScreen customer={dana} jobs={[]} today={TODAY} /></Nav>
  if (sit === "past") return <Nav at="/account/visits"><VisitsScreen customer={andrea} jobs={[repairJob]} today={TODAY} /></Nav>
  return null
}

// a photo on the visit page: a flat drawing, never a real picture
const pic = (hue: number) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="hsl(${hue} 35% 62%)"/><rect y="290" width="400" height="110" fill="hsl(${hue} 30% 40%)"/></svg>`)}`
const shot = (n: number, mine: boolean) => ({ id: `photo_${n}`, visitId: "v1", jobId: "j1", customerId: "c1", url: pic(90 + n * 50), contentType: "image/jpeg", bytes: 1_500_000, addedBy: mine ? "customer" : "staff", addedByName: null, byCustomer: mine, shownToCustomer: true, canRemove: mine, createdAt: "2027-04-28T17:00:00Z" })

/** A visit page in one situation: the job and visit it is, the day it is read on, and what else it holds. */
const VISITS: Record<string, { job: PortalJobType; id: string; today: string; extra?: Partial<Parameters<typeof VisitScreen>[0]> }> = {
  tomorrow: { job: walkTurnOnInsideCutoff, id: "v1", today: "2027-04-27" },
  told: { job: walkTurnOnWindowTold, id: "v1", today: "2027-04-27" },
  noday: { job: passJob, id: "v2", today: TODAY },
  nophotos: { job: walkTurnOnJob, id: "v1", today: TODAY, extra: { photos: noPhotos } },
  invoice: { job: invoicedJob, id: "v4", today: TODAY },
  canceled: { job: canceledRepairJob, id: "v8", today: TODAY },
  asking: { job: passJobAsking, id: "v2", today: "2027-09-10", extra: { ask: { kind: "blowout", value: "recommended" } } },
  refused: { job: walkTurnOnJob, id: "v1", today: TODAY, extra: { onRescheduleTime: async () => ({ ok: false as const, message: "That day is not one of the days on offer; pick another." }) } },
  paid: { job: repairJob, id: "v3", today: TODAY },
  photos: { job: walkTurnOnJob, id: "v1", today: TODAY, extra: { photos: { items: [shot(1, true), shot(2, false), shot(3, true)], configured: true, onAdd: ok, onRemove: ok } as unknown as NonNullable<Parameters<typeof VisitScreen>[0]["photos"]> } },
  noopen: { job: walkTurnOnJob, id: "v1", today: TODAY, extra: { offers: [] } },
}
export function visitScene(sit: string): ReactNode {
  const v = VISITS[sit]
  return v ? <Nav at="/account/visits"><VisitScreen customer={andrea} job={v.job} visitId={v.id} today={v.today} offers={offers.v1} days={[]} {...actions} {...v.extra} /></Nav> : null
}

export function passScene(sit: string): ReactNode {
  if (sit === "loading") return loading("pass", "/account/pass")
  if (sit === "none") return <Nav at="/account/pass"><PassEmptyScreen /></Nav>
  if (sit === "april") return <Nav at="/account/pass"><PassPageScreen pass={aprilPass} today={TODAY} times={aprilTimes} onChangePreference={() => {}} /></Nav>
  return null
}

export function detailsScene(sit: string): ReactNode {
  if (sit === "loading") return loading("details", "/account/details")
  if (sit === "prefs") return <Nav at="/account/details"><DetailsScreen customer={andrea} preferences={{ "turn-on": "earlier", blowout: "recommended" }} onSavePreferences={ok} /></Nav>
  return null
}

export function oldLink(sit: string, onRetry: () => void = () => {}): ReactNode {
  if (sit === "invoice") return <PayNotFound />
  if (sit === "error") return <main className="mx-auto max-w-xl container-padding-x py-10"><CustomerError onRetry={onRetry} /></main>
  return <Nav at="/account/visits"><AccountNotFound /></Nav>
}

export const payLoading = <PayLoading />
export const checkoutLoading = <CheckoutLoading />
export const payOld = <PayNotFound />

/** What the booking form is given in each situation (the stories' own: a Boulder address, a typed one, Repair off, no open day). */
export function bookingProps(sit: string, today?: string): Partial<BookingFormProps> {
  if (sit === "typed") return { today, initial: { fields: { address: "9 Cottonwood Ln", place: typedPlace("9 Cottonwood Ln", "Lafayette", "80026"), town: "Lafayette" } } }
  if (sit === "outside") return { today, initial: { fields: { address: FIXTURE_PLACES[9]!.label, place: FIXTURE_PLACES[9]! } } }
  // these two open on the step that shows them, with the earlier answers filled in (the stories' own)
  const home = { address: FIXTURE_HOME.label, place: FIXTURE_HOME, town: "Erie" as const }
  if (sit === "off") return { today, catalogue: bookingCatalogue(SERVICE_LIST, { repair: "off" }), initial: { step: "service", fields: home } }
  if (sit === "full") return { today, offersFor: () => [], initial: { step: "day", service: "repair", fields: { ...home, access: "yes", accessNote: "Gate code 4471, the controller is in the garage." } } }
  return { today }
}
