import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import "server-only"
import { loadCompany } from "@/lib/settings/server/company"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { loadTimeOffers } from "@/lib/portal/server/reschedule"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { view } from "@/api/v1/portal/me"
import { loadPortalJobs } from "@/api/v1/portal/load"
import { today as todayOf } from "@/api/v1/shared"
import { googleCalendarUrl } from "@/emails/calendar"
import { loadAccountBookLinks } from "@/lib/booking/server/book-links"
import { readAppUrl } from "@/lib/env"
import { visitCalendarUrl } from "@/lib/messaging/tokens"
import { photosList } from "@/api/v1/photos/handlers"
import { photosConfigured } from "@/lib/photos/store"
import { addMyPhoto, addMyPhotoByLink, cancelMyVisit, cancelMyVisitByLink, changeMyTime, changeMyTimeByLink, holdMyTime, removeMyPhoto } from "../../actions"
import { customerCtx, loadAccount, visitDoor } from "../../account-data"
import { NotACustomer } from "../../_screens/NotACustomer"
import { VisitScreen } from "../../_screens/VisitScreen"

// The page a text's link opens carries a token in its address; keep it out of the Referer header sent to anything we link to.
export const metadata: Metadata = { title: "Visit", referrer: "no-referrer" }
export const dynamic = "force-dynamic"

/**
 * One visit: its day, what it is, what it costs or what was paid, and what the customer may do about it. Another customer's visit is not found (it is not
 * in this customer's jobs). A text's link (`?t=`, `visitLinkUrl`) opens this page with no session, or on a phone signed in as somebody else, as the visit's own customer held to this one visit (`visitDoor`): the
 * token is checked here against the visit's customer and expiry, and the sheets get the token bound into their server actions. A wrong or expired link goes to sign-in, or to the signed-in person's own account.
 */
export default async function VisitPage({ params, searchParams }: { params: Promise<{ visitId: string }>; searchParams: Promise<{ t?: string }> }) {
  const { visitId } = await params
  const { t } = await searchParams
  const { signedIn, link } = await visitDoor(visitId, t)
  const byLink = link !== null
  const origin = readAppUrl()

  let ctx: Ctx | null
  if (link) ctx = link
  else if (t && !signedIn) redirect("/account/sign-in")
  else {
    ctx = await customerCtx()
    if (!ctx) return <NotACustomer />
  }
  const here: Ctx = ctx
  const timing = await loadSeasonTiming(here.organizationId, { database: () => here.db })

  let customer, jobs, today: string
  if (byLink) {
    const customerId = (here.principal as { customerId: string }).customerId
    // Only this visit's job, with only this visit on it, and the customer without their yard: the link opens one visit and nothing else.
    const loaded = (await view(here, customerId).then(async (c) => [c, await loadPortalJobs(here, customerId)] as const))
    const job = loaded[1].find((j) => j.visits.some((v) => v.id === visitId))
    if (!job) notFound()
    customer = { ...loaded[0], properties: [] }
    jobs = [{ ...job, visits: job.visits.filter((v) => v.id === visitId) }]
    today = todayOf(here)
  } else {
    const account = await loadAccount(here)
    ;({ customer, jobs, today } = account)
  }

  const job = jobs.find((j) => j.visits.some((v) => v.id === visitId))
  const visit = job?.visits.find((v) => v.id === visitId)
  if (!job || !visit) notFound()
  const offers = visit.reschedule === "yes" ? ((await loadTimeOffers(here, [visitId]))[visitId] ?? []) : undefined
  const company = await loadCompany()
  // A booked visit adds to a calendar as an all-day event: its day is a promise, its window is a message.
  const calendar =
    visit.status === "scheduled" && visit.scheduledOn
      ? { googleHref: googleCalendarUrl({ id: visit.id, name: visit.name.toLowerCase(), day: visit.scheduledOn, startTime: null, location: `${job.address}, ${job.town}`, icsUrl: "" }, company), icsHref: visitCalendarUrl(origin, visit.id) }
      : undefined
  const onRescheduleTime = byLink ? changeMyTimeByLink.bind(null, t!) : changeMyTime
  // a link may call only the handlers marked for it, and holding a time is not one: a link's pick still checks the time is open
  const onHold = byLink ? undefined : holdMyTime
  const onCancel = byLink ? cancelMyVisitByLink.bind(null, t!) : cancelMyVisit
  // This customer's photos of the visit (their own, and Ryan's marked ones once it is Done), through the same rules as everything else; a link-held
  // customer adds through the link and has no Remove (the link opens this one visit only).
  // A picture's address carries the link's token for a customer who came in by the link (the serving route reads it from the query and checks it against this visit).
  const withToken = (url: string) => (byLink ? `${url}?t=${encodeURIComponent(t!)}` : url)
  const photoItems = await callApi(here, photosList, { id: visitId }).then((r) => r.data.map((p) => ({ ...p, url: withToken(p.url) })), () => [])
  const photos = { items: photoItems, configured: photosConfigured(), onAdd: byLink ? addMyPhotoByLink.bind(null, t!) : addMyPhoto, ...(byLink ? { link: t! } : { onRemove: removeMyPhoto }) }
  return (
    <>
      <VisitScreen timing={timing} book={await loadAccountBookLinks(here.organizationId)} company={company} customer={customer} job={job} visitId={visitId} today={today} offers={offers} calendar={calendar} photos={photos} onRescheduleTime={onRescheduleTime} onHold={onHold} onCancel={onCancel} />
      {byLink && (
        <p className="mx-auto max-w-3xl container-padding-x pb-8 text-base">
          <Link href="/account" className="font-semibold text-primary-deep underline underline-offset-2">
            See your Trailhead account
          </Link>
        </p>
      )}
    </>
  )
}
