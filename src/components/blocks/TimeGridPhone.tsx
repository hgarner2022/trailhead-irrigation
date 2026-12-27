"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import { firstNameOf } from "@/lib/admin/people"
import { worksOn } from "@/lib/admin/calendar"
import { cn } from "@/lib/utils"
import { PeopleMenu } from "./PeopleMenu"
import { AnytimeStrip } from "./AnytimeStrip"
import { DayAgenda } from "./DayAgenda"
import { TimeGridColumn } from "./TimeGridColumn"
import { HourGutter, PersonSubRow, GUTTER } from "./TimeGridHeader"
import { PHONE_HOUR_PX, conflictMap, visibleRange } from "./time-grid-model"
import type { TimeGridProps } from "./time-grid-types"

// The clock on a phone (docs/plans/2026-11-25-scheduler-design.md, 7.2 and 7.13): a swipeable strip of days, a row of person chips ("All" first),
// then the chosen day for the chosen people on the same clock at 88 px an hour so a 30 minute visit is still a 44 px target. No drag, no hover
// plus: a tap opens the visit (`onSelect`; its peek has Edit), and a swipe across the day goes to the next or the last. Every control is 44 px. Pure props.

const CHIP = "type-admin-body flex min-h-(--control-touch) shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border px-3 transition-colors duration-(--motion-fast) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"

export function TimeGridPhone(props: TimeGridProps) {
  const { people, columns, selectedId, hoverId } = props
  const colours = props.allPeople ?? people
  const colourOf = useCallback((id: string) => Math.max(0, colours.findIndex((p) => p.id === id)), [colours])
  const names = useCallback((id: string) => firstNameOf(colours.find((p) => p.id === id)?.name ?? people.find((p) => p.id === id)?.name) ?? "They", [colours, people])
  const [dayIndex, setDayIndex] = useState(() => Math.max(0, columns.findIndex((c) => c.today)))
  const [hidden, setHidden] = useState<readonly string[]>([])
  const swipe = useRef<number | null>(null)
  const column = columns[Math.min(dayIndex, columns.length - 1)]
  const chosen = people.filter((p) => !hidden.includes(p.id))
  const timeOff = useMemo(() => props.timeOff ?? [], [props.timeOff])
  const planned = useMemo(() => props.planned ?? [], [props.planned])
  const timed = useMemo(() => [...props.blocks, ...planned].filter((b) => b.day === column?.day), [props.blocks, planned, column])
  const anytime = useMemo(() => (props.anytime ?? []).filter((b) => b.day === column?.day), [props.anytime, column])
  const range = useMemo(() => visibleRange(chosen, timed), [chosen, timed])
  const conflicts = useMemo(() => conflictMap(props.blocks.filter((b) => b.day === column?.day), timeOff, names), [props.blocks, column, timeOff, names])
  const all = useMemo(() => [...timed, ...anytime], [timed, anytime])
  if (!column) return null
  // a Day on a phone is an agenda, and so is a Week day with two or more people (two columns of a clock would be under 150 px each)
  const agenda = columns.length === 1 || chosen.length > 1
  const go = (n: number) => setDayIndex((i) => Math.min(columns.length - 1, Math.max(0, i + n)))

  return (
    <div data-slot="time-grid" data-form="phone" className={cn("min-w-0", props.className)}>
      {/* `relative`: the strip must be the containing block of today's `sr-only` words. They are absolutely positioned, and without it they escaped the strip's own scroll and, once today's chip sat past the right edge (a Friday or a Saturday at 375), made the whole page 412 wide (visual audit, Dec 26 2026). */}
      <div role="group" aria-label="Day" className={cn("relative -mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-2", columns.length === 1 && "hidden")}>
        {columns.map((c, i) => (
          <button key={c.day} type="button" aria-pressed={i === dayIndex} onClick={() => setDayIndex(i)} className={cn(CHIP, "min-w-16 snap-start", i === dayIndex ? "border-navy bg-navy text-white" : cn("border-transparent", c.today ? "text-primary-dark" : "text-navy"))}>
            <span className="font-semibold">{c.label}</span>
            {c.count && <span className={cn("type-admin-dense tabular-nums", i === dayIndex ? "text-white/85" : "text-muted-foreground")}>{c.count}</span>}
            {c.today && <span className="sr-only">, today</span>}
          </button>
        ))}
        <button type="button" onClick={() => { const i = columns.findIndex((c) => c.today); if (i >= 0) setDayIndex(i); props.onToday?.() }} className={cn(CHIP, "min-w-16 snap-start border-border bg-background text-navy")}>
          Today
        </button>
      </div>
      {props.personRow !== false && <div className="pb-2"><PeopleMenu people={people} hidden={hidden} onToggle={(id) => setHidden((h) => (h.includes(id) ? h.filter((x) => x !== id) : people.length - h.length > 1 ? [...h, id] : h))} /></div>}
      {(column.caption || (props.showPersonNames && column.stats)) && (
        <p data-slot="day-stats" className="type-admin-meta mb-3 px-0.5 tabular-nums text-muted-foreground">
          {(props.showPersonNames ? [column.caption, column.towns, ...(agenda ? [] : chosen).map((p) => { const s = column.stats?.[p.id]; return s ? `${firstNameOf(p.name)}: ${[s.open, s.driving && `${s.driving} drive`].filter(Boolean).join(", ")}` : null })].filter(Boolean).join(" · ") : column.caption ?? "")}
        </p>
      )}
      {agenda ? (
        <DayAgenda
          day={column.day}
          people={chosen.map((p) => ({ id: p.id, name: p.name, first: names(p.id), colour: colourOf(p.id) }))}
          blocks={all.filter((b) => !b.planned)}
          timeOff={timeOff.filter((o) => o.day === column.day)}
          stats={column.stats}
          drives={props.drives}
          now={props.now}
          conflicts={conflicts}
          selectedId={selectedId}
          onSelect={props.onSelect}
          onTimeOffClick={props.onTimeOffClick}
          personPress={props.personPress}
        />
      ) : (
        <>
      {anytime.length > 0 && (
        <div className="mb-2 flex items-start gap-2" data-slot="anytime-row">
          <span className="type-admin-dense w-14 shrink-0 pt-1 text-muted-foreground">Any time</span>
          <div className="min-w-0 flex-1 space-y-1">
            {chosen.map((p) => (
              <AnytimeStrip key={p.id} touch labelled={false} label={`Any time, ${names(p.id)}`} blocks={anytime.filter((b) => b.personId === p.id)} personIndex={colourOf(p.id)} initials={p.initials} who={p.name} selectedId={selectedId} hoverId={hoverId} onSelect={props.onSelect} />
            ))}
          </div>
        </div>
      )}
      {(chosen.length > 1 || chosen.some((p) => props.personPress?.may(p.id))) && <div className="flex"><div className={GUTTER} /><div className="min-w-0 flex-1"><PersonSubRow people={chosen} colourOf={colourOf} day={column.day} press={props.personPress} touch /></div></div>}
      <div
        className="flex overflow-hidden rounded-lg border border-border bg-background"
        onTouchStart={(e) => { swipe.current = e.touches[0]?.clientX ?? null }}
        onTouchEnd={(e) => { const x0 = swipe.current; swipe.current = null; const x1 = e.changedTouches[0]?.clientX; if (x0 !== null && x1 !== undefined && Math.abs(x1 - x0) > 70) go(x1 < x0 ? 1 : -1) }}
      >
        <HourGutter range={range} hourPx={PHONE_HOUR_PX} nowMinutes={props.now?.day === column.day ? props.now.minutes : undefined} />
        {chosen.map((p) => (
          <TimeGridColumn
            key={p.id}
            day={column.day}
            person={p}
            personIndex={colourOf(p.id)}
            range={range}
            hourPx={PHONE_HOUR_PX}
            working={worksOn(p, column.day)}
            blocks={timed.filter((b) => b.personId === p.id)}
            timeOff={timeOff.filter((o) => o.day === column.day && o.personId === p.id)}
            conflicts={conflicts}
            drives={props.showPersonNames ? props.drives : undefined}
            nowMinutes={props.now?.day === column.day ? props.now.minutes : undefined}
            selectedId={selectedId}
            hoverId={hoverId}
            touch
            onTimeOffClick={props.personPress && !props.personPress.may(p.id) ? undefined : props.onTimeOffClick}
            timeOffHint={props.personPress ? "" : undefined}
            onSelect={props.onSelect}
          />
        ))}
      </div>
        </>
      )}
    </div>
  )
}
