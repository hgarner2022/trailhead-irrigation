"use client"

import Link from "next/link"
import { useState, useSyncExternalStore } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { PERSON_CLASSES } from "@/components/blocks/day-map-helpers"
import { personStyle } from "@/components/blocks/time-grid-style"
import { EmptyState } from "@/components/blocks/EmptyState"
import { TodayGroup } from "@/components/blocks/TodayGroup"
import { TodayVisitRow } from "@/components/blocks/TodayVisitRow"
import { cn } from "@/lib/utils"
import type { Person } from "@/lib/admin/types"
import { useOpenVisit } from "./RecordHost"
import type { TodayRow, TodayView } from "./today-model"

// Today's jobs (owner, 17 Nov 2026, after Jobber's "Today's appointments": "today's visits in our language"; the words are the design's, section 5.1): a By job /
// By person toggle over the same rows. By visit is three groups, Past its window, Ahead today and Complete today; By person is
// each person's day under their name and initials, in route order, the number the map pin carries. The choice is kept per
// browser. Every row opens its panel in place. The bar on a row is the PERSON's colour (the same orange or navy as their pin and their Schedule row) and only By job has it, the one list that mixes people; the legend above the rows names each person by that colour.
// Client component: the toggle, the stored choice and the click.

type View = "job" | "person"
const STORE = "trailhead.home.today-view"

// The stored choice is read as an external store, so the server and the first client render both say By job and the stored choice
// follows. A change is held in the component as well, so a blocked or private browser still switches for the page.
function readStored(): View {
  try {
    return window.localStorage.getItem(STORE) === "person" ? "person" : "job"
  } catch {
    return "job"
  }
}
const subscribe = () => () => {}

function Row({ row, byPerson, order, onOpen }: { row: TodayRow; byPerson?: boolean; order: readonly Person[]; onOpen: (id: string) => void }) {
  // a coloured edge only on a list that mixes people: By person lists one person at a time, so it has none
  const at = order.findIndex((p) => p.id === row.personId)
  return <TodayVisitRow {...row} route={byPerson ? row.route : undefined} edge={byPerson || at < 0 ? null : personStyle(at).bar} onOpen={onOpen} />
}

function PeopleLegend({ people }: { people: readonly Person[] }) {
  if (people.length < 2) return null
  return (
    <ul data-slot="today-people-legend" aria-label="People" className="flex flex-wrap gap-x-5 gap-y-1.5 type-admin-meta text-muted-foreground">
      {people.map((person, i) => (
        <li key={person.id} className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2.5 rounded-full", PERSON_CLASSES[i % PERSON_CLASSES.length])} />
          {person.name}
        </li>
      ))}
    </ul>
  )
}

export interface TodayVisitsProps {
  view: TodayView
  /** the people on the schedule, in order: each one's place is their colour */
  people: Person[]
  /** the next day with stops when today has none, as a link to it on the Schedule */
  next?: { day: string; heading: string }
  className?: string
}

export function TodayVisits({ view, people: order, next, className }: TodayVisitsProps) {
  const open = useOpenVisit()
  const stored = useSyncExternalStore(subscribe, readStored, () => "job" as View)
  const [picked, setPicked] = useState<View | undefined>()
  const choice = picked ?? stored
  const change = (value: string) => {
    const next: View = value === "person" ? "person" : "job"
    setPicked(next)
    try {
      window.localStorage.setItem(STORE, next)
    } catch {
      // private window or blocked storage: the choice just is not kept past this page
    }
  }
  const onOpen = (id: string) => open?.(id)
  const { groups, people } = view // (the people with a day today; `order` is everyone on the schedule, for the colours)
  if (view.rows.length === 0) {
    return (
      <div data-slot="today-visits" className={cn("space-y-2", className)}>
        <EmptyState
          title="Nothing booked today."
          line="Jobs with no day wait on the Schedule."
          className="py-8"
          action={
            <Button size="touch" asChild variant="outline">
              <Link href="/admin/schedule">Open Schedule</Link>
            </Button>
          }
        />
        {next && (
          <p data-slot="today-next" className="text-center type-admin-body text-muted-foreground">
            Next up:{" "}
            <Link href={`/admin/schedule?day=${next.day}`} className="rounded-sm text-foreground underline underline-offset-4 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {next.heading}
            </Link>
          </p>
        )}
      </div>
    )
  }
  return (
    <div data-slot="today-visits" className={cn("space-y-4", className)}>
      <Tabs value={choice} onValueChange={change}>
        <TabsList aria-label="Group today's jobs" className="w-full sm:w-fit group-data-[orientation=horizontal]/tabs:h-11 md:group-data-[orientation=horizontal]/tabs:h-9">
          <TabsTrigger value="job" className="flex-1 sm:flex-none">
            By job
          </TabsTrigger>
          <TabsTrigger value="person" className="flex-1 sm:flex-none">
            By person
          </TabsTrigger>
        </TabsList>
        <TabsContent value="job" className="space-y-5">
          <PeopleLegend people={order} />
          {(["past", "ahead", "done"] as const).map((group) => (
            <TodayGroup key={group} group={group} count={groups[group].length}>
              {groups[group].map((row) => (
                <Row key={row.id} row={row} order={order} onOpen={onOpen} />
              ))}
            </TodayGroup>
          ))}
        </TabsContent>
        <TabsContent value="person" className="space-y-5">
          {people.length === 0 && <EmptyState size="sm" title="No visits yet." />}
          {people.map((person) => (
            <section key={person.personId} data-slot="today-person" aria-labelledby={`today-person-${person.personId}`} className="space-y-2">
              <h3 id={`today-person-${person.personId}`} className="type-admin-label text-navy">
                {person.name}
                <span className="ml-2 font-normal text-muted-foreground">{person.rows.length === 1 ? "1 visit" : `${person.rows.length} visits`}</span>
              </h3>
              <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {person.rows.map((row) => (
                  <Row key={row.id} row={row} byPerson order={order} onOpen={onOpen} />
                ))}
              </ul>
            </section>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  )
}
