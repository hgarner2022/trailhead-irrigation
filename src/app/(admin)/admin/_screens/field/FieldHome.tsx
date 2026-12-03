"use client"

import { useState } from "react"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { FieldEmpty, FieldHeader, NextStopCard } from "@/components/blocks/field"
import { groupHeading } from "@/components/blocks/TodayGroup"
import { useUndoToast } from "@/components/blocks/UndoToast"
import { SectionCard } from "@/components/blocks/SectionCard"
import type { Attention } from "@/lib/admin/types"
import { CalendarCheck } from "lucide-react"
import { isPastWindow, type MyDay } from "./field-model"
import { cardOf } from "./field-view"
import { FieldShell } from "./FieldShell"
import { NeedsCard } from "./FieldAppParts"

// Home, Ryan's first tab (docs/plans/2026-12-02-field-app-holistic-design.md, 3.1; Hannah's order, Dec 2 2026): the whole business today. Today's money first (the office's four figures, Today as the hero), then My next stop with
// its action on the card, then each person's day (a summary that scales: one line and the three who most need him, then Everyone), the top three Needs action rows with See all, and the day's three counts. Nothing is pinned.

export interface TeamRow {
  id: string
  name: string
  done: number
  total: number
  late: number
}

export interface FieldHomeProps {
  /** the signed-in person's own day */
  day: MyDay
  now: number
  money: { label: string; value: string }[]
  team: TeamRow[]
  needRows: Attention[]
  counts: { late: number; ahead: number; done: number }
  sent: string[]
  who: string
  onOpen: (id: string) => void
  onMyWay: (id: string) => Promise<{ ok: true } | { ok: false; message: string }>
  onMyWayUndo?: (id: string) => void
  onPerson: (id: string) => void
  onEveryone: () => void
  onNeeds: () => void
  onOpenNeed: (href: string) => void
  onSchedule: () => void
}

const THREE = 3

export function FieldHome({ day, now, money, team, needRows, counts, sent, who, onOpen, onMyWay, onMyWayUndo, onPerson, onEveryone, onNeeds, onOpenNeed, onSchedule }: FieldHomeProps) {
  const toast = useUndoToast()
  const [gone, setGone] = useState<string[]>(sent)
  const next = day.next
  const sentNext = Boolean(next && gone.includes(next.id))
  const send = async () => {
    if (!next) return
    const out = await onMyWay(next.id)
    if (!out.ok) return
    setGone((g) => [...g, next.id])
    onOpen(next.id)
    toast(`Texted ${next.firstName}: ${who} is on the way. `, async () => (setGone((g) => g.filter((x) => x !== next.id)), onMyWayUndo?.(next.id)))
  }
  const hero = money.find((m) => m.label === "Today")
  const rest = money.filter((m) => m.label !== "Today")
  const ranked = [...team].sort((a, b) => b.late - a.late || a.done / Math.max(a.total, 1) - b.done / Math.max(b.total, 1))
  const out = team.length
  const sumDone = team.reduce((n, t) => n + t.done, 0) + day.rows.filter((r) => r.done).length
  const sumTotal = team.reduce((n, t) => n + t.total, 0) + day.rows.length
  const sumLate = team.reduce((n, t) => n + t.late, 0)
  const nothing = day.empty && team.every((t) => t.total === 0)
  return (
    <FieldShell header={<FieldHeader title="Today" line={day.dayWords} />}>
      {hero && (
        <section data-slot="field-home-money" aria-label="Today's money" className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
          <p className="flex items-baseline justify-between gap-3">
            <span className="type-admin-meta text-muted-foreground">{hero.label}</span>
            <span className="type-admin-title text-navy tabular-nums">{hero.value}</span>
          </p>
          <dl className="grid grid-cols-3 gap-2 border-t border-border pt-3">
            {rest.map((m) => (
              <div key={m.label} className="flex flex-col">
                <dt className="type-admin-meta text-muted-foreground">{m.label}</dt>
                <dd className="type-admin-label text-foreground tabular-nums">{m.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {nothing && <FieldEmpty icon={CalendarCheck} title="Nothing booked today. Jobs with no day wait on the Schedule." action={<Button variant="outline" size="touch" onClick={onSchedule}>Open Schedule</Button>} />}
      {next && (
        <div data-slot="field-home-next">
          <NextStopCard
            stop={cardOf(next)}
            state={sentNext ? "sent" : "next"}
            pastWindow={isPastWindow(next, now)}
            onOpen={() => onOpen(next.id)}
            heading={isPastWindow(next, now) ? "Late" : "Ahead today"}
            action={
              <Button size="touch" className="w-full" onClick={() => (sentNext ? onOpen(next.id) : void send())}>
                {sentNext ? "Open visit" : "On my way"}
              </Button>
            }
          />
        </div>
      )}
      {day.finished && <FieldEmpty icon={CalendarCheck} title="Every visit is done." />}
      {out > 0 && (
        <section data-slot="field-home-people" aria-labelledby="home-people" className="flex flex-col gap-2">
          <h2 id="home-people" className="type-admin-section text-navy">People</h2>
          <p className="type-admin-meta text-muted-foreground tabular-nums">{`${out + 1} people, ${sumDone} of ${sumTotal} complete${sumLate ? `, ${groupHeading("past", sumLate)}` : ""}`}</p>
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
            {ranked.slice(0, THREE).map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onPerson(t.id)} className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-2 px-4 text-left outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                  <span className="type-admin-label text-navy">{t.name}</span>
                  <span className="flex items-center gap-1 type-admin-meta text-muted-foreground tabular-nums">
                    {t.done} of {t.total} complete{t.late > 0 ? `, ${groupHeading("past", t.late)}` : ""}
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {ranked.length > THREE && (
            <Button variant="outline" size="touch" onClick={onEveryone}>
              Everyone
            </Button>
          )}
        </section>
      )}
      <div data-slot="field-home-needs" className="flex flex-col gap-2">
        <NeedsCard rows={needRows.slice(0, THREE)} onOpen={onOpenNeed} title="Needs action" label="Top three" readOnly={false} />
        {needRows.length > 0 && (
          <Button variant="outline" size="touch" onClick={onNeeds}>
            {`See all (${needRows.length})`}
          </Button>
        )}
      </div>
      <SectionCard title="Today" id="home-counts">
        <button type="button" onClick={onSchedule} data-slot="field-home-counts" className="flex w-full cursor-pointer flex-wrap gap-x-4 gap-y-1 text-left type-admin-label text-navy outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <span>{groupHeading("past", counts.late)}</span>
          <span>{groupHeading("ahead", counts.ahead)}</span>
          <span>{groupHeading("done", counts.done)}</span>
        </button>
      </SectionCard>
    </FieldShell>
  )
}
