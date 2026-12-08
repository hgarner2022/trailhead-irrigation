"use client"

import { useState } from "react"
import { Sun } from "lucide-react"
import { ActionBar, FieldEmpty, FieldHeader } from "@/components/blocks/field"
import { useUndoToast } from "@/components/blocks/UndoToast"
import type { Attention } from "@/lib/admin/types"
import { type MyDay } from "./field-model"
import { FieldShell } from "./FieldShell"
import { type PeopleFilter, type TeamRow } from "./team-model"
import { HomeMap, NeedsLines, PeopleList, VisitCards } from "./FieldHomeParts"

// Home, ONE screen for both roles (docs/plans/2026-12-02-field-app-holistic-design.md, 3.1; Jobber's Home, Dec 3 2026): the greeting and the date, a map of the signed-in person's OWN visits for today with the day line over its foot
// ("10 visits", "1 of 10 complete", "1 late" and, for Ryan, the whole business's money), the swipeable cards of those visits in start order, and ONE pinned On my way for the next. Ryan adds Done / Ahead / Unpaid, People and Needs action;
// a tech has his own counts and his own Needs action lines only: no money total, no one else's visit, pin, name or count.

export interface FieldHomeProps {
  role: "admin" | "tech"
  /** "Good morning, Ryan" (`greetingFor`) */
  title: string
  /** the signed-in person's own day */
  day: MyDay
  now: number
  /** Ryan's: Today, Done, Ahead, Unpaid over everyone's visits; a tech is given none */
  money?: { label: string; value: string }[]
  /** Ryan's People rows (himself first); a tech is given none */
  team?: TeamRow[]
  needRows: Attention[]
  /** the visits of the day counted: Ryan's are the whole business's, a tech's his own */
  counts: { late: number; ahead: number; done: number }
  sent: string[]
  who: string
  onOpen: (id: string) => void
  onMyWay: (id: string) => Promise<{ ok: true } | { ok: false; message: string }>
  onMyWayUndo?: (id: string) => void
  onPerson?: (id: string) => void
  onEveryone?: () => void
  onNeeds: (section?: string) => void
  /** "View schedule": Ryan's opens everyone's day, a tech's his own */
  onSchedule: () => void
  /** the person's own place on the map, [lng, lat] (a sample point here; the phone's location in the real app) */
  here?: readonly [number, number]
  /** the person's place in the organisation's list, which sets their colour (`personStyle`) */
  colour?: number
}

export function FieldHome({ role, title, day, now, money, team = [], needRows, counts, sent, onOpen, onMyWay, onMyWayUndo, onPerson, onEveryone, onNeeds, onSchedule, here, colour }: FieldHomeProps) {
  const toast = useUndoToast()
  const [gone, setGone] = useState<string[]>(sent)
  const [picked, setPicked] = useState<string | undefined>(undefined)
  const [filter, setFilter] = useState<PeopleFilter>("all")
  const next = day.next
  const sentNext = Boolean(next && gone.includes(next.id))
  const send = async () => {
    if (!next) return
    const out = await onMyWay(next.id)
    if (!out.ok) return
    setGone((g) => [...g, next.id])
    onOpen(next.id)
    toast(`Texted ${next.firstName}. `, async () => (setGone((g) => g.filter((x) => x !== next.id)), onMyWayUndo?.(next.id)))
  }
  const visits = counts.late + counts.ahead + counts.done
  const total = money?.find((m) => m.label === "Today")
  const rest = (money ?? []).filter((m) => m.label !== "Today")
  const meName = team.find((t) => t.me)?.name
  const own = day.rows
  const focus = picked && own.some((r) => r.id === picked) ? picked : (next?.id ?? own.at(-1)?.id)
  return (
    <FieldShell className="gap-4" header={<FieldHeader title={title} line={day.dayWords} />} bar={next && <ActionBar primary={sentNext ? { label: "Open visit", onClick: () => onOpen(next.id) } : { label: "On my way", onClick: () => void send() }} />}>
      <section data-slot="field-home-day" aria-label="Today" className="-mx-4 -mt-8 flex flex-col">
        {own.length > 0 && (
          <div data-slot="field-home-map" className="relative h-[clamp(12rem,calc(100svh-37rem),16.5rem)] overflow-hidden">
            <HomeMap rows={own} nextId={next?.id} selectedId={focus} onSelect={setPicked} here={here} colour={colour} />
            <div aria-hidden data-slot="field-home-scrim" className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-cream from-60% via-cream/85 to-transparent" />
            <div className="absolute inset-x-0 bottom-12 flex items-end justify-between gap-3 px-4">
              <p className="flex flex-col type-admin-label text-navy tabular-nums">
                <span>{total ? `${visits} visits · ${total.value}` : `${visits} visits`}</span>
                <span className="type-admin-meta font-normal">
                  {`${counts.done} of ${visits} complete`}
                  {counts.late > 0 && <span className="font-medium text-warning-ink">{`, ${counts.late} late`}</span>}
                </span>
              </p>
              <button type="button" onClick={onSchedule} className="flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-border bg-background px-4 type-admin-label text-navy shadow-xs outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
                View schedule
              </button>
            </div>
          </div>
        )}
      </section>
      {own.length === 0 && <FieldEmpty icon={Sun} title="Nothing booked today." />}
      {own.length > 0 && (
        <section data-slot="field-home-visits" aria-labelledby="home-visits" className="relative -mt-10 flex flex-col gap-2">
          <h2 id="home-visits" className="sr-only">{meName ? `Next visit · ${meName}` : "Next visit"}</h2>
          <VisitCards rows={own} now={now} active={gone} centreId={next?.id ?? own.at(-1)?.id} focusId={focus} onFocus={setPicked} onOpen={onOpen} />
        </section>
      )}
      {role === "admin" && rest.length > 0 && (
        <dl data-slot="field-home-money" className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-card px-4 py-3">
          {rest.map((m) => (
            <div key={m.label} className="flex flex-col">
              <dt className="type-admin-meta text-muted-foreground">{m.label}</dt>
              <dd className="type-admin-label text-foreground tabular-nums">{m.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {role === "admin" && team.length > 0 && <PeopleList team={team} onPerson={(id) => onPerson?.(id)} onEveryone={() => onEveryone?.()} filter={filter} setFilter={setFilter} />}
      <NeedsLines rows={needRows} role={role} onNeeds={onNeeds} />
    </FieldShell>
  )
}
