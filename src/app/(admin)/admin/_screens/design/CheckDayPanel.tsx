"use client"

import { SidePanel } from "@/components/blocks/SidePanel"
import { clockWords } from "@/components/blocks/time-grid-model"
import { hoursWords } from "@/lib/admin/day-fill"
import { NOTHING_TO_FLAG, type CheckStop, type DayCheck } from "./check-day"

// PROTOTYPE (step 7 of docs/plans/2026-12-28-scheduling-efficiency-research.md): a day as booked with its flags, then an order that drives less. There is no button that moves anything.

function Stops({ stops, numbered }: { stops: readonly CheckStop[]; numbered?: boolean }) {
  return (
    <ol className="divide-y divide-border">
      {stops.map((s, n) => (
        <li key={s.id} data-slot="check-stop" className="py-2.5">
          {s.flags.map((f) => (
            <p key={f} data-slot="check-flag" className="type-admin-meta mb-1 font-semibold text-warning-ink">{f}</p>
          ))}
          <p className="type-admin-label font-semibold text-foreground">{numbered ? `${n + 1}. ${s.customer}` : `${clockWords(s.start)} · ${s.customer}`}</p>
          <p className="type-admin-meta break-words text-muted-foreground">{`${s.address}, ${s.town}`}</p>
          {!numbered && <p className="type-admin-meta text-muted-foreground">{s.service}</p>}
        </li>
      ))}
    </ol>
  )
}

export function CheckDayPanel({ open, onOpenChange, title, day, checks, className }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; day: string; checks: readonly DayCheck[]; className?: string }) {
  return (
    <SidePanel variant="docked" open={open} onOpenChange={onOpenChange} title={title} description={day} className={className}>
      <div className="flex flex-col gap-4">
        {checks.map((c) => (
          <section key={c.personId} aria-label={c.name} className="flex flex-col gap-2">
            {checks.length > 1 && <h3 className="type-admin-label font-semibold text-navy">{c.name}</h3>}
            {c.tight + c.back === 0 && <p className="type-admin-body text-foreground">{NOTHING_TO_FLAG}</p>}
            <Stops stops={c.stops} />
            <p className="type-admin-meta tabular-nums text-muted-foreground">{`${hoursWords(c.driving)} driving. Drive times are estimates.`}</p>
            {c.better && (
              <div data-slot="check-better" className="border-t border-border pt-4">
                <h3 className="type-admin-label font-semibold text-navy">Suggested order</h3>
                <p className="type-admin-meta tabular-nums text-muted-foreground">{`${hoursWords(c.better.driving)} driving`}</p>
                <Stops stops={c.better.stops} numbered />
              </div>
            )}
          </section>
        ))}
      </div>
    </SidePanel>
  )
}
