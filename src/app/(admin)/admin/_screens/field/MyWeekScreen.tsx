"use client"

import { Fragment, type ReactNode } from "react"
import { FieldHeader, HeaderButtons, useFieldColumn } from "@/components/blocks/field"
import type { FieldStop, WeekDay } from "./field-model"
import { todayRowOf, type Whose } from "./field-view"
import type { AreaGroup } from "@/lib/admin/types"
import { PeopleMenu } from "@/components/blocks/PeopleMenu"
import type { Person } from "@/lib/admin/types"
import { TodayGroup } from "@/components/blocks/TodayGroup"
import { TodayVisitRow } from "@/components/blocks/TodayVisitRow"
import { Button } from "@/components/ui/button"
import { FieldShell } from "./FieldShell"
import { cn } from "@/lib/utils"

// The Schedule tab (research, job 8; Storybook only): the next days, each its written date over its visits in route order, read only; a day with nothing says "No visits yet." and keeps its place. For an owner or an admin the
// header carries the people picker (Me, each person, All): Hannah's rule of Dec 1 2026, the only difference between a tech and Ryan is which schedule they see. A tech is given no `people`, so no picker is drawn.

export interface MyWeekScreenProps {
  days: WeekDay[]
  /** an admin: whose schedule the People menu can show (a tech is given none and sees no control) */
  people?: Person[]
  /** the ids hidden from the schedule */
  hidden?: string[]
  /** the signed-in person, for the Me shortcut */
  me?: string
  onToggle?: (id: string) => void
  onSet?: (hidden: string[]) => void
  onCreate?: () => void
  onInbox?: () => void
  areas?: AreaGroup[]
  /** under the title: the Schedule's day strip and an admin's people switch */
  controls?: ReactNode
  /** the visits waiting for a day (marked Not done, then Later): the office's Unscheduled list, first, each with its reason */
  unscheduled?: FieldStop[]
  /** more than one person's visits are on the list: each row's person (colour edge and name); left out, one person and no coloured edge */
  whose?: Whose
  /** a row opens its visit (the gate code and the access note for tomorrow) */
  onOpen?: (id: string) => void
  /** Place on an Unscheduled row: the sheet that gives the visit a day (and a person) */
  onPlace?: (id: string) => void
}

export function MyWeekScreen({ days, people, hidden = [], me, onToggle, onSet, onCreate, onInbox, areas = [], onOpen, unscheduled = [], controls, onPlace, whose }: MyWeekScreenProps) {
  const { inShell, column } = useFieldColumn()
  return (
    <FieldShell
      header={
        <>
          <FieldHeader
            title="Schedule"
            door={inShell ? undefined : <HeaderButtons onInbox={onInbox} unread={false} onCreate={onCreate} />}
          />
          {controls && <div className={cn(column, "pt-2")}>{controls}</div>}
          {people && people.length > 1 && <div className={cn(column, "pt-3")}><PeopleMenu people={people} hidden={hidden} onToggle={(id) => onToggle?.(id)} me={me} onSet={onSet} className="min-h-12 w-full justify-start" /></div>}
        </>
      }
    >
      <h2 className="sr-only">Schedule</h2>
      {unscheduled.length > 0 && (
        <TodayGroup heading="Unscheduled" group="ahead" count={unscheduled.length}>
          {unscheduled.map((s) => (
            <Fragment key={s.id}>
              <TodayVisitRow {...todayRowOf({ ...s, route: 0 }, areas)} window="" route={undefined} work="not-done" workLabel={s.notDone ?? "Not done"} pills={{ work: true }} hidePerson edge={whose?.(s.id)?.edge ?? null} personLine={whose?.(s.id)?.name} onOpen={(id) => onOpen?.(id)} />
              {onPlace && (
                <li className="bg-card px-4 py-2">
                  <Button type="button" variant="outline" size="field" className="w-full text-navy" onClick={() => onPlace(s.id)}>
                    {`Place ${s.firstName}`}
                  </Button>
                </li>
              )}
            </Fragment>
          ))}
        </TodayGroup>
      )}
      {days.every((d) => d.rows.length === 0) && unscheduled.length === 0 && <p className="type-admin-body text-foreground">No visits yet.</p>}
      {days
        .filter((d) => d.rows.length > 0)
        .map((d) => (
          <TodayGroup key={d.day} heading={d.dayWords} group="ahead" count={d.rows.length}>
            {d.rows.map((r) => (
              <TodayVisitRow key={r.id} {...todayRowOf(r, areas)} route={undefined} hidePerson edge={whose?.(r.id)?.edge ?? null} personLine={whose?.(r.id)?.name} onOpen={(id) => onOpen?.(id)} />
            ))}
          </TodayGroup>
        ))}
    </FieldShell>
  )
}
