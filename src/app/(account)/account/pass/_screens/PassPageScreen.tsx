import { cn } from "@/lib/utils"
import { Stack } from "@/components/ui/grid"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { HomeSwitcher } from "@/components/blocks/HomeSwitcher"
import { PassCard } from "@/components/blocks/PassCard"
import { PreferenceAsk } from "@/components/blocks/PreferenceAsk"
import type { Pass, TimingPreference } from "@/lib/admin/types"
import { preferenceOf } from "@/lib/admin/format"
import { CancelPassDialog, type ActionResult } from "./CancelPassDialog"
import { EarlierSeasons } from "./EarlierSeasons"
import { PassActions } from "@/components/blocks/PassActions"
import type { AddInspectionDialogProps } from "@/components/blocks/AddInspectionDialog"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import { BOOK_LINKS_OFF, bookLink, type BookLinks } from "@/lib/booking-links"
import { DayAtTime } from "@/components/blocks/DayAtTime"
import type { SheetResult } from "@/components/blocks/RescheduleSheet"
import { PassVisitRows } from "./PassVisitRows"
import type { BookedTimes } from "@/lib/portal/booked-time"
import type { TimingKind } from "@/lib/portal/preference-words"
import { cardAction, chargeLine, earlierSeasons, passHeadline } from "./pass-page-model"
import { PageContainer } from "@/components/ui/page-container"

// The Season Pass tab: the customer's plan, and only the plan (docs/plans/2026-11-19-customer-side-design.md, "Account structure (Nov 22 2026)"). The visits are the Visits tab's, with their money and
// receipts; this page holds what the plan is. In order: whatever needs the customer now (a card that did not go through, a day to pick; a banner while we are asking for a
// timing), the pass card at its full size (the brand's one showcase: the artwork and the sheen), "Your season" with the plan's visits as plan lines (state and timing, no money, no receipt), the
// one line about how it is paid, and the plan's own actions (add the July inspection, cancel); a visit is canceled from its own line with the visit page's Cancel visit. Earlier seasons sit under it. A canceled pass shows the grey card, one
// line and the earlier seasons. Pure composition over `pass` and `today`; the route's page.tsx supplies both. Server component; the dialogs carry their own client boundaries.

export interface PassPageScreenProps {
  /** the current season's pass */
  pass: Pass
  /** the current pass of each other home, with its own actions (one pass per home, Hannah, Dec 30 2026); one dropdown of streets then switches between them */
  others?: (Pick<PassPageScreenProps, "pass" | "onCancel" | "onUpdateCard" | "onChangePreference" | "timing" | "inspectionDays">)[]
  /** every pass this customer has held; the earlier seasons are listed under the current one */
  passes?: Pass[]
  /** ISO date the plan lines are read from */
  today: string
  /** the saved closed days before a visit (Settings › Services, "Changes online"), for which visits may still be canceled online; absent reads the default */
  cutoffDays?: number
  /** called when the customer confirms the cancel dialog */
  onCancel?: () => ActionResult | Promise<ActionResult>
  /** called when the customer saves a timing for the turn-on or the blowout (a preference is kept for every season) */
  onChangePreference?: (kind: TimingKind, preference: TimingPreference) => void | Promise<unknown>
  /** the customer added the July inspection, with the day they picked or the timing they gave (the two-week rule) */
  onAddInspection?: AddInspectionDialogProps["onAdd"]
  /** the open days and start times for the July inspection when it is added on a day: the server's offer (`passes.inspectionDays`) on the live page, sample days in a story */
  inspectionDays?: AddInspectionDialogProps["days"]
  /** the season dates and timing numbers Settings holds (`loadSeasonTiming`), so the day-or-Preference choice matches the booking form; absent reads the defaults */
  timing?: SeasonTiming
  /** the visit page's cancel (`cancelMyVisit`): each visit the customer may still cancel opens the same Cancel visit sheet; a pass visit becomes the pass skip */
  onCancelVisit?: (visitId: string, reason: string) => SheetResult | Promise<SheetResult>
  /** the customer picked one of the offered days for a visit that has no day */
  /** the customer asked to update the card; the wiring sends them to Stripe's hosted page. Rendered as a form action. */
  onUpdateCard?: () => void | Promise<void>
  /** the booked start of each visit by visit id ("10:30"), so the next visit reads its exact time */
  times?: BookedTimes
  /** the visit kind we are asking a timing for (the "Preference request" went out); absent when nothing is being asked */
  ask?: TimingKind
  /** where the booking links go (`loadAccountBookLinks`); today's when absent */
  book?: BookLinks
}

function UpdateCardButton({ onUpdateCard, variant, className, label = "Update your card" }: { onUpdateCard?: () => void | Promise<void>; variant?: "outline"; className?: string; label?: string }) {
  const button = (
    <Button variant={variant} className={className} type={onUpdateCard ? "submit" : "button"}>
      {label}
    </Button>
  )
  return onUpdateCard ? <form action={onUpdateCard}>{button}</form> : button
}

function Title({ children }: { children: string }) {
  return <h2 className="type-heading text-navy">{children}</h2>
}

type SeasonProps = Omit<PassPageScreenProps, "passes" | "others" | "book">

/** The plan of one pass: its visits as plan lines, how it is paid, and its own actions. */
function YourSeason({ pass, today, cutoffDays, onCancel, onChangePreference, onAddInspection, inspectionDays, timing, onCancelVisit, onUpdateCard, times, ask }: SeasonProps) {
  return (
    <Card data-slot="your-season">
      <CardHeader>
        <Title>Your season</Title>
      </CardHeader>
      <CardContent className="space-y-4">
        <PassVisitRows pass={pass} onChangePreference={onChangePreference} times={times} note={!ask} today={today} cutoffDays={cutoffDays} onCancelVisit={onCancelVisit} />
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-4">
          <p data-slot="charge-line" className="type-meta text-muted-foreground">
            {chargeLine(pass)}
          </p>
          {!pass.cardLast4 && <UpdateCardButton onUpdateCard={onUpdateCard} variant="outline" label={cardAction(pass)} />}
        </div>
        <p data-slot="renew-line" className="-mt-2 type-meta text-muted-foreground">
          Your pass renews by itself each year.
        </p>
        <div data-slot="plan-actions" className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <PassActions pass={pass} today={today} timing={timing} inspectionDays={inspectionDays} include={["inspection"]} onAddInspection={onAddInspection} />
          <CancelPassDialog onConfirm={onCancel} at={pass.at} />
        </div>
      </CardContent>
    </Card>
  )
}

/** One home's pass: the card, then its plan. */
function PassPanel({ first = false, ...props }: SeasonProps & { first?: boolean }) {
  return (
    <Stack gap="lg">
      <PassCard pass={props.pass} priority={first} className="w-full" />
      {props.pass.status !== "cancelled" && <YourSeason {...props} />}
    </Stack>
  )
}

export function PassPageScreen({ pass, others = [], passes = [pass], today, cutoffDays, onCancel, onChangePreference, onAddInspection, inspectionDays, timing, onCancelVisit, onUpdateCard, times, ask, book = BOOK_LINKS_OFF }: PassPageScreenProps) {
  const cancelled = pass.status === "cancelled"
  const earlier = earlierSeasons(passes, pass, ...others.map((o) => o.pass))
  const headline = passHeadline(pass, today)
  // Only a state that needs the customer is a headline; a pass that is simply on its way is told by the card and its plan lines.
  const needs = headline.action === "update-card" || headline.action === "book"
  return (
    <PageContainer as="main" width="text" data-slot="pass-page" data-status={pass.status} className="space-y-6 py-8">
      <h1 className="type-title text-navy">Season Pass</h1>

      {needs && (
        <section
          data-slot="pass-headline"
          data-action={headline.action ?? undefined}
          aria-labelledby="pass-headline-title"
          className={cn("rounded-lg border p-4 sm:p-6", headline.action === "update-card" ? "border-warning/40 bg-warning/10" : "border-border bg-card")}
        >
          <h2 id="pass-headline-title" className="type-heading text-navy">
            <DayAtTime>{headline.title}</DayAtTime>
          </h2>
          {headline.line && <p className="mt-2 type-body text-foreground">{headline.line}</p>}
          {headline.action === "update-card" && <UpdateCardButton onUpdateCard={onUpdateCard} className="mt-4" />}
          {headline.action === "book" && (
            <Button asChild variant="outline" className="mt-4">
              <a href={bookLink(book)}>Book a visit</a>
            </Button>
          )}
        </section>
      )}

      {ask && !cancelled && <PreferenceAsk timing={pass.timing} kind={ask} value={preferenceOf(pass, ask) ?? "recommended"} onSave={onChangePreference} />}

      <HomeSwitcher
        homes={[
          { id: pass.id, street: pass.at ?? "", panel: <PassPanel first {...{ pass, today, cutoffDays, onCancel, onChangePreference, onAddInspection, inspectionDays, timing, onCancelVisit, onUpdateCard, times, ask }} /> },
          ...others.map((o) => ({ id: o.pass.id, street: o.pass.at ?? "", panel: <PassPanel {...{ today, cutoffDays, onCancelVisit, onAddInspection, times }} {...o} /> })),
        ]}
      />
      <EarlierSeasons passes={earlier} />
    </PageContainer>
  )
}
