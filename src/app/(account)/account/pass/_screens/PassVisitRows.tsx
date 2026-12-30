import { CancelVisitSheet } from "@/components/blocks/CancelVisitSheet"
import type { SheetResult } from "@/components/blocks/RescheduleSheet"
import { StatusPill } from "@/components/blocks/StatusPill"
import { TimingDialog } from "@/components/blocks/PreferenceAsk"
import type { Pass, TimingPreference } from "@/lib/admin/types"
import { preferenceOf } from "@/lib/admin/format"
import type { BookedTimes } from "@/lib/portal/booked-time"
import { TIMING_NEXT, type TimingKind } from "@/lib/portal/preference-words"
import { AddToCalendar } from "./AddToCalendar"
import { cancelConsequence, longDay } from "@/lib/portal/words"
import { bookedWhen, canChange, cancelsOnline, visitLineInfo, visitRows } from "./pass-page-model"

// The plan's lines, one per visit the pass holds, for the Season Pass tab: what the plan includes and where each one stands (docs/plans/2026-11-19-customer-side-design.md, "Account structure (Nov 22 2026)").
// A visit with a day reads its day and exact time; one that is done reads when; one with no day yet reads the customer's timing ("Preference: Our recommended, mid October") with a Change link until
// its day is set. These are plan lines, not visit rows: no money word, no receipt (those are the Visits tab's) and no description of what the visit includes (the visit's own page has it), and the sentence about when we schedule is said once under the list, not on every
// line. The state pill is Done or Booked; a visit still waiting on a day has none, because its preference line already says so. A visit the customer may still cancel has the visit page's own
// Cancel visit (`CancelVisitSheet`: the consequence, the reason box, the 24-hour rule), handed the server action bound to the visit; there is no second cancel flow (journeys audit finding 20).
// Server component; the dialogs carry their own client boundaries.

export interface PassVisitRowsProps {
  pass: Pass
  onChangePreference?: (kind: TimingKind, preference: TimingPreference) => void | Promise<unknown>
  /** the booked start of each visit by visit id ("10:30"), for the exact time */
  times?: BookedTimes
  /** the sentence about when we schedule under the list; left off while the banner above says it */
  note?: boolean
  /** the Mountain day, for the 24-hour rule */
  today?: string
  /** the saved closed days before a visit (Settings › Services, "Changes online"); absent reads the default */
  cutoffDays?: number
  /** the visit page's cancel (`cancelMyVisit`, `visits.cancelSelf`): a pass visit becomes the pass skip; bound to the visit here */
  onCancelVisit?: (visitId: string, reason: string) => SheetResult | Promise<SheetResult>
}

export function PassVisitRows({ pass, onChangePreference, times, note = true, today, cutoffDays, onCancelVisit }: PassVisitRowsProps) {
  const rows = visitRows(pass)
  const asking = pass.visits.some((v) => canChange(v))
  return (
    <div data-slot="pass-visit-list" className="space-y-1">
      <ul data-slot="pass-visit-rows" className="divide-y divide-border">
        {pass.visits.map((visit) => {
          const row = rows.find((r) => r.kind === visit.kind)!
          const info = visitLineInfo(visit)
          const changeable = canChange(visit)
          const preference = changeable ? preferenceOf(pass, visit.kind) : null
          const when = bookedWhen(visit, (visit.id ? times?.[visit.id] : undefined) ?? visit.startTime) ?? row.when
          return (
            <li key={row.kind} data-slot="pass-visit-row" className="flex flex-col gap-2 py-4 first:pt-0 sm:flex-row sm:items-center sm:gap-4">
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="type-item font-semibold text-foreground">{row.name}</span>
                  <span className="sr-only">{" · "}</span>
                  <span className="type-value text-foreground">{info.price}</span>
                </span>
                {when !== row.label && (
                  <span className="block type-meta text-muted-foreground">
                    {when}
                    {preference && canChange(visit) && (
                      <>
                        {" "}
                        <TimingDialog timing={pass.timing} kind={visit.kind} value={preference} onSave={onChangePreference} />
                      </>
                    )}
                  </span>
                )}
              </span>
              <span className="flex flex-wrap items-center gap-3 empty:hidden">
                {row.label !== "Preference" && <StatusPill status={row.status} label={row.label} />}
                <AddToCalendar pass={pass} visit={visit} name={row.name} />
                {today && visit.id && cancelsOnline(visit, today, cutoffDays) && (
                  <CancelVisitSheet
                    className="-my-2 h-auto px-0 py-2 text-destructive"
                    service={row.name}
                    dayWords={visit.scheduledOn ? longDay(visit.scheduledOn) : "No day yet"}
                    consequence={cancelConsequence({ pass: true, otherVisits: 0, paid: 0 })}
                    textAbout={{ name: [pass.firstName, pass.lastName].filter(Boolean).join(" "), address: pass.town, service: row.name, day: visit.scheduledOn ?? null }}
                    onCancel={onCancelVisit?.bind(null, visit.id)}
                  />
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {asking && note && (
        <p data-slot="schedule-note" className="type-body text-muted-foreground">
          {TIMING_NEXT}
        </p>
      )}
    </div>
  )
}
