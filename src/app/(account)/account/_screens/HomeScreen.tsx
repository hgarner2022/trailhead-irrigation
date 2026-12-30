import type { SeasonTiming } from "@/lib/settings/season-windows"
import { InvoiceBanner } from "@/components/blocks/InvoiceBanner"
import { NextVisitCard } from "@/components/blocks/NextVisitCard"
import { HomeSwitcher } from "@/components/blocks/HomeSwitcher"
import { PassCard } from "@/components/blocks/PassCard"
import { PassSellCard } from "@/components/blocks/PassSellCard"
import type { SeasonPassVisit } from "@/lib/season-pass"
import { PreferenceAsk } from "@/components/blocks/PreferenceAsk"
import { Grid, GridCol, Stack } from "@/components/ui/grid"
import type { PortalCustomerType, PortalJobType } from "@/api/v1/portal/schemas"
import type { Pass, TimingPreference } from "@/lib/admin/types"
import { nextRow, portalTimeline } from "@/lib/portal/timeline"
import { preferenceOf } from "@/lib/admin/format"
import type { TimingKind } from "@/lib/portal/preference-words"
import { visitPageOf } from "@/lib/portal/visit-page"
import type { Company } from "@/lib/settings/company"
import { withBookedTime, type BookedTimes } from "@/lib/portal/booked-time"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { CATALOGUE, type ServiceEntry } from "@/lib/booking/services"
import { BOOK_LINKS_OFF, bookLink, offerLink, type BookLinks } from "@/lib/booking-links"
import { startOfPhrase } from "@/lib/portal/time-offers"
import { openInvoices } from "./account-model"
import { HomeOffers } from "./HomeOffers"
import { homeOffers, passOfferFacts } from "./home-offers-model"
import { rowOf } from "./VisitsScreen"
import { VisitControls, type VisitActions } from "./VisitControls"
import { PageContainer } from "@/components/ui/page-container"

// Home: what is next, and the card (docs/plans/2026-11-19-customer-side-design.md, "Account structure (Nov 22 2026)"). In order: the invoice waiting to be paid on top (Hannah, Nov 20 2026:
// what the customer must act on comes first), the quiet timing banner while we are asking for a preference, then the next visit with its exact time as the headline and Reschedule as the
// one filled button (Cancel visit a quiet link, or Text Ryan inside 24 hours), and the Season Pass card for someone who holds one. That is all: the visits are the Visits tab's, the plan is the
// Season Pass tab's, and a customer with no pass sees no pass on Home (the Season Pass tab explains it, once). On a laptop it is a 12-column grid, the visit and invoice seven columns and the card
// five; one column on a phone. Spacing is the 8-point scale through `Stack` and `Grid`. Pure composition over the data the page loads; the server actions arrive through `VisitActions`.
// With nothing coming up (Ryan, Nov 30 2026), Home advertises in place of the empty card: what Ryan offers now (`homeOffers`, season-aware, up to three whole-card links) with
// Book a visit as the one filled button, then the Season Pass sell card for someone holding no pass, its button an outline and its one price the customer's own yard's when the account knows the zones (`passOfferFacts`). The empty card stays only when nothing is on offer. From `lg` a row of the latest visits fills the band under the top row (real rows, the Visits tab's; hidden on a phone).

export interface HomeScreenProps extends VisitActions {
  customer: PortalCustomerType
  jobs: PortalJobType[]
  /** ISO day */
  today: string
  /** the season dates and timing numbers Settings holds (`loadSeasonTiming`), for the months in words; the seed's when absent */
  timing?: SeasonTiming
  /** the business's details (Settings, Company settings) for the Text Ryan link; the seed's when absent */
  company?: Company
  /** the newest pass the customer holds, with the card and season line; absent for a customer who never held one */
  pass?: Pass | null
  /** the current pass of each other home, when the customer has one for each of two homes; one dropdown of streets then switches the card */
  otherPasses?: readonly Pass[]
  /** the days `visits.areaDays` offers for the visits the customer may reschedule, by visit id, up to five each */
  days?: Record<string, string[]>
  /** with slots: the booked start of each visit ("10:30"), and the open days with their start times for the next visit's Reschedule */
  times?: BookedTimes
  offers?: Record<string, readonly DayTimeOffer[]>
  /** the visit kind we are asking a timing for (the "Preference request" went out); absent when nothing is being asked */
  ask?: TimingKind
  /** the customer chose a timing in the banner's dialog */
  onSavePreference?: (kind: TimingKind, preference: TimingPreference) => void | Promise<unknown>
  /** the booking catalogue as Settings holds it (`bookingCatalogue(await loadCatalogue())`); the defaults when absent */
  catalogue?: readonly ServiceEntry[]
  /** the Season Pass's visits priced from the same rows (`passVisitsFrom`), for the sell card; the defaults when absent */
  passVisits?: readonly SeasonPassVisit[]
  /** where the booking links go (`loadAccountBookLinks`); today's when absent */
  book?: BookLinks
}

export function HomeScreen({ company, timing, customer, jobs, today, pass, otherPasses = [], days = {}, times, offers, onReschedule, onRescheduleTime, onHold, onCancel, ask, onSavePreference, catalogue = CATALOGUE, passVisits, book = BOOK_LINKS_OFF }: HomeScreenProps) {
  const invoices = openInvoices(jobs)
  // An invoice to pay makes Pay now the screen's one filled button: Book a visit and the visit's buttons are outlines (docs/DESIGN.md, the one primary).
  const owing = invoices.length > 0
  const timeline = portalTimeline(customer, jobs, today, timing)
  const next = nextRow(timeline)
  // a visit whose API row already carries its exact time (`window`) needs no override; `times` is the prototype's stand-in for one that does not
  const start = next && !next.visit.window ? times?.[next.id] : undefined
  // nothing coming up: what Ryan offers now, and the pass sell card for someone holding none
  const offer = next ? null : homeOffers({ today, timing, catalogue, jobs, pass })
  // the sell card prices the customer's own yard when the account knows its zones, and its button carries them into the booking
  const yard = passOfferFacts(customer, today, timing)
  // While we are asking for a timing, the question card above says it; the visit card then names the visit and nothing else (no default timing as a headline, no repeated sentence).
  const asking = Boolean(ask) && next?.visit.kind === ask
  // wide screens only: the next few visits after the one above, then the latest past ones (the Visits tab holds them all)
  const latest = [...timeline.upcoming.slice(next ? 1 : 0), ...timeline.past].slice(0, 3)
  const model = next ? withBookedTime(visitPageOf(next.job, next.visit, customer, today, company, timing), start, { scheduled: next.visit.status === "scheduled", who: next.visit.personFirstName, told: next.visit.windowTold }) : null
  return (
    <PageContainer as="main" width="page" data-slot="account-home" className="py-8 sm:py-12">
      <h1 className="mb-6 type-title text-navy">Your Trailhead account</h1>
      <Stack gap="xl">
        <Stack gap="lg">
          {(invoices.length > 0 || ask) && (
            <Stack gap="lg" data-slot="home-top">
              {invoices.length > 0 && (
                <section aria-label={invoices.length > 1 ? "Invoices" : "Invoice"} data-slot="home-invoices">
                  <Stack gap="sm">
                    {invoices.map((i) => (
                      <InvoiceBanner key={i.id} jobName={i.jobName} total={i.total} dueOn={i.dueOn} status={i.status} payHref={i.payHref} />
                    ))}
                  </Stack>
                </section>
              )}
              {ask && <PreferenceAsk timing={timing} kind={ask} value={(pass && preferenceOf(pass, ask)) || "recommended"} onSave={onSavePreference} />}
            </Stack>
          )}
          <Grid cols={{ base: 1, lg: 12 }} gap="lg">
            <GridCol span={{ base: "full", lg: pass ? 7 : "full" }}>
              <Stack gap="lg">
                {offer?.offers.length ? (
                  <HomeOffers offers={offer.offers} wide={!pass} quiet={owing} book={book} />
                ) : (
                  <NextVisitCard
                    bookHref={bookLink(book)}
                    quiet={owing}
                    visit={
                      next && model
                        ? {
                            heading: asking ? next.service : model.dayHeading,
                            detail: asking ? null : model.dayDetail,
                            service: asking ? "" : next.service,
                            where: model.where,
                            label: next.label,
                            mustBeHome: next.visit.mustBeHome,
                            href: next.href,
                            actions: <VisitControls job={next.job} visit={next.visit} today={today} days={days[next.id]} offers={offers?.[next.id]} currentStart={start ?? startOfPhrase(next.visit.window)} textHref={model.textHref} onReschedule={onReschedule} onRescheduleTime={onRescheduleTime} onHold={onHold} onCancel={onCancel} quiet={owing} />,
                          }
                        : null
                    }
                  />
                )}
              </Stack>
            </GridCol>
            {pass && (
              <GridCol span={{ base: "full", lg: 5 }}>
                <Stack gap="md" data-slot="home-pass">
                  <HomeSwitcher homes={[pass, ...otherPasses].map((p) => ({ id: p.id, street: p.at ?? "", panel: <PassCard pass={p} priority={p === pass} className="w-full" /> }))} />
                  {pass.status === "cancelled" && (
                    <p data-slot="pass-canceled" className="type-body text-foreground">
                      {`Your ${pass.season} Season Pass is canceled. We won't charge you again. `}
                      <a href={bookLink(book)} className="font-semibold text-primary-deep underline underline-offset-2">
                        Book a visit
                      </a>
                    </p>
                  )}
                </Stack>
              </GridCol>
            )}
          </Grid>
        </Stack>
        {offer?.sellPass && <PassSellCard href={offerLink(book, "season-pass", yard.zones ?? undefined)} buttonVariant="outline" visits={passVisits} zones={yard.zones} firstName={yard.firstName} season={yard.season} />}
        {latest.length > 0 && (
          <section aria-labelledby="home-visits-heading" data-slot="home-visits" className="hidden lg:block">
            <Stack gap="md">
              <h2 id="home-visits-heading" className="type-heading text-navy">
                Visits
              </h2>
              <ul className="divide-y divide-border rounded-lg border border-border bg-card px-6 shadow-sm">{latest.map((r) => rowOf(r, times))}</ul>
            </Stack>
          </section>
        )}
      </Stack>
    </PageContainer>
  )
}
