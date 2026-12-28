import type { SeasonTiming } from "@/lib/settings/season-windows"
import Link from "next/link"
import { EmptyState } from "@/components/blocks/EmptyState"
import { VisitRow } from "@/components/blocks/VisitRow"
import { Button } from "@/components/ui/button"
import type { PortalCustomerType, PortalJobType } from "@/api/v1/portal/schemas"
import { portalTimeline, type TimelineRow } from "@/lib/portal/timeline"
import { rowDayWithTime, type BookedTimes } from "@/lib/portal/booked-time"
import { BOOK_LINKS_OFF, bookLink, type BookLinks } from "@/lib/booking-links"
import { cn } from "@/lib/utils"
import { PageContainer } from "@/components/ui/page-container"

// Visits: the one timeline (docs/plans/2026-11-18-customer-portal-v2-design.md, section 3). "Coming up" then "Past", one row per visit with its day, what it is, the Season Pass
// label, the street when there are two properties, the money word and one pill; every row opens the visit page. A customer with two properties gets a street filter
// (links, so the filter is the URL). Pure composition over `portalTimeline`.

export interface VisitsScreenProps {
  customer: PortalCustomerType
  jobs: PortalJobType[]
  today: string
  /** the street the list is limited to; absent for all of them */
  street?: string | null
  /** the season dates and timing numbers Settings holds (`loadSeasonTiming`), for the months in words; the seed's when absent */
  timing?: SeasonTiming
  /** with slots: the booked start of each visit ("10:30"), shown after its day */
  times?: BookedTimes
  /** where the booking links go (`loadAccountBookLinks`); today's when absent */
  book?: BookLinks
}

export const rowOf = (r: TimelineRow, times?: BookedTimes) => (
  <VisitRow key={r.id} href={r.href} dayWords={r.visit.status === "scheduled" ? (r.visit.window ? `${r.dayWords} at ${r.visit.window}` : rowDayWithTime(r.dayWords, times?.[r.id])) : r.dayWords} note={r.note} service={r.service} label={r.label} street={r.street} who={r.who} money={r.money} tone={r.tone} pill={r.pill} receiptHref={r.receiptId ? `/account/receipts/${r.receiptId}` : null} />
)

function Section({ id, title, rows, empty, times, bookHref }: { id: string; title: string; rows: TimelineRow[]; empty: string; times?: BookedTimes; bookHref: string }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="type-heading text-navy">
        {title}
      </h2>
      {rows.length ? <ul className="divide-y divide-border rounded-lg border border-border bg-card px-4 shadow-sm sm:px-6">{rows.map((r) => rowOf(r, times))}</ul> : (
        <EmptyState
          scene="trail"
          size="sm"
          title={empty}
          action={
            <Button asChild variant="outline">
              <a href={bookHref}>Book a visit</a>
            </Button>
          }
        />
      )}
    </section>
  )
}

function StreetFilter({ streets, street }: { streets: string[]; street?: string | null }) {
  return (
    <nav aria-label="Property" data-slot="street-filter" className="flex flex-wrap gap-2">
      {[...streets, null].map((s) => (
        <Link
          key={s ?? "all"}
          href={s ? `/account/visits?street=${encodeURIComponent(s)}` : "/account/visits"}
          aria-current={(street ?? null) === s ? "page" : undefined}
          className={cn("rounded-full border px-3 py-1.5 type-meta font-semibold", (street ?? null) === s ? "border-primary-dark bg-primary/10 text-primary-deep" : "border-border text-navy-light hover:bg-stone")}
        >
          {s ?? "All"}
        </Link>
      ))}
    </nav>
  )
}

export function VisitsScreen({ customer, jobs, today, timing, street, times, book = BOOK_LINKS_OFF }: VisitsScreenProps) {
  const all = portalTimeline(customer, jobs, today, timing)
  const keep = (r: TimelineRow) => !street || r.job.address === street
  const upcoming = all.upcoming.filter(keep)
  const past = all.past.filter(keep)
  return (
    <PageContainer as="main" width="text" data-slot="account-visits" className="space-y-8 py-8">
      <h1 className="type-title text-navy">Visits</h1>
      {all.streets.length > 1 && <StreetFilter streets={all.streets} street={street} />}
      {all.upcoming.length + all.past.length === 0 ? (
        <EmptyState
          scene="signpost"
          titleAs="h2"
          title="No visits yet."
          line="When we book your work, every visit shows up here with its day."
          action={
            <Button asChild>
              <a href={bookLink(book)}>Book a visit</a>
            </Button>
          }
        />
      ) : (
        <>
          <Section id="visits-coming" title="Coming up" rows={upcoming} empty="Nothing booked right now." times={times} bookHref={bookLink(book)} />
          {past.length > 0 && <Section id="visits-past" title="Past" rows={past} empty="" bookHref={bookLink(book)} />}
        </>
      )}
    </PageContainer>
  )
}
