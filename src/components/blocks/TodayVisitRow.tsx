import { cn } from "@/lib/utils"
import type { MoneyState, WorkState } from "@/lib/admin/jobs"
import { areaBorder } from "./area-colours"
import { StatusPill } from "./StatusPill"

// One visit on Today (owner, 17 Nov 2026): the window it opens ("8 to 10 am"), the customer's first name and town over the
// service, the person's initials in a circle, the visit's pill and, once it is done, the
// money word at the right. The bar on the left is the visit's area in the colour the Schedule legend gives it. A Done row strikes
// the customer line through and keeps the service readable. The whole row is one 44px button that opens the visit; the
// screen supplies `onOpen`, so the block knows nothing of panels. Pure render apart from the click, a client component.

export interface TodayVisitRowProps {
  id: string
  /** "8 to 10 am", or "Any time" */
  window: string
  firstName: string
  town: string
  service: string
  personName: string
  initials: string
  /** the area's place in the list, for the bar; -1 for the quiet bar */
  areaIndex: number
  work: WorkState
  workLabel: string
  /** On my way was pressed and the visit is not complete: the work pill is the Active pill */
  active?: boolean
  money: MoneyState
  /** "Paid, Venmo", "$95 unpaid", "Invoice sent": only on a Done visit */
  moneyWord: string
  /** the visit's place in its person's day, shown before the window when the list is by person */
  route?: number
  /** the field app's day is one person's: no initials circle */
  hidePerson?: boolean
  /** the field app's left edge: the person's colour (`personStyle(i).bar`) when more than one person is on the list; `null` draws none (one person, no colour to explain). Left out, the area's colour as the office draws it. */
  edge?: string | null
  /** the person's name under the line, beside the edge: the colour is never the only signal */
  personLine?: string
  /** the field's row: the street first, then the customer, service and town; a pill only when the state is not the expected one (`pills` says which) */
  street?: string
  pills?: { work?: boolean }
  onOpen: (id: string) => void
  className?: string
}

export function TodayVisitRow({ id, window, firstName, town, service, personName, initials, areaIndex, work, workLabel, active, money, moneyWord, route, hidePerson, edge, personLine, street, pills, onOpen, className }: TodayVisitRowProps) {
  const done = work === "done"
  return (
    <li data-slot="today-visit-row" data-work={work} className={cn("bg-card", edge === null ? "" : cn("border-l-4", edge ?? areaBorder(areaIndex)), className)}>
      <button
        type="button"
        onClick={() => onOpen(id)}
        className="flex min-h-14 w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:flex-nowrap"
      >
        {route !== undefined && (
          <span data-slot="route-number" className="w-5 shrink-0 type-admin-body font-semibold tabular-nums text-navy">
            <span className="sr-only">Stop </span>
            {route}
          </span>
        )}
        {window && <span className={cn("shrink-0 type-admin-body tabular-nums text-muted-foreground", street ? "w-[4.75rem] whitespace-nowrap" : "w-24")}>{window}</span>}
        {street ? (
          <span className="min-w-0 flex-1 basis-40">
            <span className={cn("block truncate type-admin-label text-navy", done && "line-through decoration-muted-foreground/60")}>{street}</span>
            <span className="block truncate type-admin-meta text-muted-foreground">
              {firstName} · {service} · {town}
            </span>
            {personLine && <span data-slot="row-person" className="block type-admin-meta font-medium text-navy">{personLine}</span>}
          </span>
        ) : (
        <span className="min-w-0 flex-1 basis-40 type-admin-body">
          <span className={cn("block truncate text-foreground", done && "line-through decoration-muted-foreground/60")}>
            {firstName}
            <span className="text-muted-foreground"> · {town}</span>
          </span>
          <span className="block truncate type-admin-meta text-muted-foreground">{service}</span>
        </span>
        )}
        {!hidePerson && <span data-slot="person-initials" title={personName} className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-stone type-admin-dense font-semibold text-navy">
          <span aria-hidden>{initials || "?"}</span>
          <span className="sr-only">{personName}</span>
        </span>}
        <span className={cn("ml-auto flex flex-wrap items-center justify-end gap-1 empty:hidden", !street && "sm:min-w-44")}>
          {pills?.work !== false && <StatusPill status={active ? "job-active" : work} label={workLabel} data-pill="work" />}
          {moneyWord && <StatusPill status={money} label={moneyWord} data-pill="money" />}
        </span>
      </button>
    </li>
  )
}
