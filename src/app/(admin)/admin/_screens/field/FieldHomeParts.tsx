"use client"

import { useEffect, useMemo, useRef } from "react"
import { ChevronRight, Check } from "lucide-react"
import { Button } from "@/components/ui/button"
import { FieldChip, type FieldTone } from "@/components/blocks/field"
import { groupHeading } from "@/components/blocks/TodayGroup"
import { StatusPill } from "@/components/blocks/StatusPill"
import { personStyle } from "@/components/blocks/time-grid-style"
import { mapStops } from "../home-week"
import { ScheduleDayMap } from "../ScheduleDayMap"
import type { Person } from "@/lib/admin/types"
import { cn } from "@/lib/utils"
import { isPastWindow, type RouteStop } from "./field-model"
import { FieldChips } from "./FieldChips"
import { hasStatus, PEOPLE_FILTERS, rankTeam, type PeopleFilter, type TeamRow } from "./team-model"
import { needLines } from "./needs-sections"
import type { Attention } from "@/lib/admin/types"
import { money } from "@/lib/admin/format"

// The pieces of Home (docs/plans/2026-12-02-field-app-holistic-design.md, 3.1): the map of the signed-in person's own visits, the swipeable cards of them, People and Needs action as one line per section.

/** The map under the greeting: only this person's visits, each a small numbered pin (its place in his day) in his colour with its start time beside it, a quiet check once done, the next one emphasised, his own dot; no route lines. Pressing a pin selects its card; the selected pin is centred. Blank background when the tiles cannot load. */
export function HomeMap({ rows, nextId, selectedId, onSelect, here, colour = 0 }: { rows: RouteStop[]; nextId?: string; selectedId?: string; onSelect: (id: string) => void; here?: readonly [number, number]; colour?: number }) {
  const stops = useMemo(() => mapStops(rows.flatMap((r) => (r.visit ? [r.visit] : []))), [rows])
  // the person's colour is their place in the organisation's list (Ryan orange, Aaron navy), the same on a pin, a Schedule row and a People dot
  const people = useMemo(() => Array.from({ length: colour + 1 }, (_, i) => ({ id: i === colour ? (rows[0]?.visit?.personId ?? "me") : `_${i}` }) as Person), [rows, colour])
  const markers = useMemo(() => ({ stateOf: (id: string) => (rows.find((r) => r.id === id)?.done ? ("done" as const) : id === nextId ? ("next" as const) : ("ahead" as const)), ...(here ? { here } : {}) }), [rows, nextId, here])
  return <ScheduleDayMap className="h-full min-h-0 w-full rounded-none border-0 [&_.maplibregl-ctrl-bottom-right]:hidden [&_.maplibregl-ctrl-bottom-left]:hidden" stops={stops} people={people} selectedId={selectedId} onSelect={(id) => id && onSelect(id)} markers={markers} pinLabel={(v) => rows.find((r) => r.id === v.id)?.window ?? ""} pinName={(v, n) => { const r = rows.find((x) => x.id === v.id); return r ? `Visit ${n}, ${r.window}, ${r.street}` : `Visit ${n}` }} />
}

// A card has no coloured edge: the edge is a PERSON's colour and appears only where a list holds more than one person (Schedule: Everyone, Week); Home's cards are one person's, so the pill says the state and the pin carries the colour.
const STATE: Record<"done" | "active" | "late" | "ahead", { label: string; tone: FieldTone }> = {
  done: { label: "Complete", tone: "good" },
  active: { label: "Active", tone: "info" },
  late: { label: "Late", tone: "warn" },
  ahead: { label: "Scheduled", tone: "quiet" },
}

/** One row of cards, in start order, swiped sideways: completed ones to the left, the next one (or the Active one) centred. Pressing a card opens the stop. The card in the middle is the focused one (`onFocus`, after the swipe settles); a focus set from outside (a pin pressed) scrolls its card to the middle. */
export function VisitCards({ rows, now, active, centreId, focusId, onFocus, onOpen }: { rows: RouteStop[]; now: number; active: string[]; centreId?: string; focusId?: string; onFocus?: (id: string) => void; onOpen: (id: string) => void }) {
  const row = useRef<HTMLUListElement>(null)
  const reported = useRef(centreId)
  const centre = (id: string | undefined, smooth: boolean) => {
    const list = row.current
    const card = id ? list?.querySelector<HTMLElement>(`[data-card="${id}"]`) : null
    if (list && card) list.scrollTo?.({ left: Math.max(0, card.offsetLeft - (list.clientWidth - card.offsetWidth) / 2), behavior: smooth ? "smooth" : "auto" })
  }
  useEffect(() => centre(centreId, false), [centreId, rows.length])
  useEffect(() => {
    if (focusId && focusId !== reported.current) (reported.current = focusId, centre(focusId, true))
  }, [focusId])
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const settle = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const list = row.current
      if (!list) return
      const mid = list.scrollLeft + list.clientWidth / 2
      const nearest = [...list.querySelectorAll<HTMLElement>("[data-card]")].map((c) => ({ id: c.dataset.card!, d: Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) })).sort((a, b) => a.d - b.d)[0]
      if (nearest && nearest.id !== reported.current) (reported.current = nearest.id, onFocus?.(nearest.id))
    }, 150)
  }
  return (
    <ul ref={row} onScroll={settle} data-slot="field-home-cards" aria-label="Your visits" className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
      {rows.map((r) => {
        const state = STATE[r.done ? "done" : active.includes(r.id) ? "active" : isPastWindow(r, now) ? "late" : "ahead"]
        return (
          <li key={r.id} data-card={r.id} className="w-[80%] shrink-0 snap-center">
            <button type="button" onClick={() => onOpen(r.id)} className={cn("flex min-h-32 w-full cursor-pointer flex-col gap-1 rounded-lg border border-border bg-card p-4 text-left outline-hidden focus-visible:ring-2 focus-visible:ring-ring")} aria-label={`${r.customer}, ${r.street}, ${r.service}, ${r.span ?? r.window}, ${state.label}`}>
              <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="flex items-center gap-1.5 whitespace-nowrap type-admin-label text-navy">
                  {r.done && <Check className="size-4 text-positive" aria-hidden />}
                  {r.span ?? r.window}
                </span>
                <FieldChip tone={state.tone}>{state.label}</FieldChip>
              </span>
              <span className="type-admin-label text-navy">{r.customer}</span>
              <span className="type-admin-body text-foreground [overflow-wrap:anywhere]">{r.street}</span>
              <span className="type-admin-meta text-muted-foreground">{`${r.service} · ${money(r.price)}${r.done && r.moneyWord ? ` · ${r.moneyWord}` : ""}`}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

const THREE = 3

/** People: Ryan first, then the few who most need him (late, then least done), a status filter from four people up, Everyone for the rest; visits with no one are the last row, "No one yet". */
export function PeopleList({ team, onPerson, onEveryone, filter, setFilter }: { team: TeamRow[]; onPerson: (id: string) => void; onEveryone: () => void; filter: PeopleFilter; setFilter: (f: PeopleFilter) => void }) {
  const ranked = rankTeam(team).filter((t) => hasStatus(t, filter))
  const shown = ranked.slice(0, THREE + 1)
  return (
    <section data-slot="field-home-people" aria-labelledby="home-people" className="flex flex-col gap-2">
      <h2 id="home-people" className="type-admin-section text-navy">People</h2>
      {team.length > THREE + 1 && <FieldChips label="Status" value={filter} onChange={(v) => setFilter(v as PeopleFilter)} items={PEOPLE_FILTERS.map((f) => ({ ...f }))} />}
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {shown.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => onPerson(t.id)} className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
              <span className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2 type-admin-label text-navy">
                  {!t.none && <span aria-hidden data-slot="person-colour" className={cn("size-2.5 shrink-0 rounded-full", personStyle(Math.max(0, team.indexOf(t))).dot)} />}
                  {t.none ? "No one yet" : t.name}
                </span>
                {t.next && (
                  <span className="flex flex-wrap items-center gap-x-2 type-admin-meta text-muted-foreground">
                    {t.next.time} · {t.next.street}
                    {t.next.active && <StatusPill status="job-active" label="Active" />}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-1 type-admin-meta text-muted-foreground tabular-nums">
                <span className="text-right">
                  {t.done} of {t.total} complete
                  {t.late > 0 && <span className="block text-warning-ink">{groupHeading("past", t.late)}</span>}
                </span>
                <ChevronRight className="size-4" aria-hidden />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {ranked.length > shown.length && (
        <Button variant="outline" size="touch" onClick={onEveryone}>
          Everyone
        </Button>
      )}
    </section>
  )
}

/** Needs action as Jobber's To do: one line per section with its count and its oldest row's words, the urgent first; each opens the Needs action tab on that section. */
export function NeedsLines({ rows, role, onNeeds }: { rows: Attention[]; role: "admin" | "tech"; onNeeds: (section?: string) => void }) {
  const lines = needLines(rows, role)
  return (
    <section data-slot="field-home-needs" aria-labelledby="home-needs" className="flex flex-col gap-2">
      <h2 id="home-needs" className="type-admin-section text-navy">Needs action</h2>
      {lines.length === 0 ? (
        <p className="type-admin-body text-muted-foreground">Nothing needs you.</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {lines.map((l) => (
            <li key={l.section}>
              <button type="button" onClick={() => onNeeds(l.section)} className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 py-2 text-left outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                <span className="flex min-w-0 flex-col">
                  <span className={cn("type-admin-label", l.urgent ? "text-warning-ink" : "text-navy")}>{l.section}</span>
                  <span className="type-admin-meta text-muted-foreground [overflow-wrap:anywhere]">{l.line}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1 type-admin-label text-navy tabular-nums">
                  {l.count}
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
