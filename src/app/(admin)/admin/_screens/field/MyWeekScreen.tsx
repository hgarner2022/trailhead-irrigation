"use client"

import { AppTabBar, FieldHeader, FieldStopList, FieldStopRow, HeaderButtons, PersonPicker, type AppTab, type PickerPerson } from "@/components/blocks/field"
import type { WeekDay } from "./field-model"
import { rowState, timeOf } from "./field-view"
import { FieldShell } from "./FieldShell"

// The Schedule tab (research, job 8; Storybook only): the next days, each its written date over its visits in route order, read only; a day with nothing says "No visits yet." and keeps its place. For an owner or an admin the
// header carries the people picker (Me, each person, All): Hannah's rule of Dec 1 2026, the only difference between a tech and Ryan is which schedule they see. A tech is given no `people`, so no picker is drawn.

export interface MyWeekScreenProps {
  days: WeekDay[]
  /** an owner or an admin: whose schedule the picker can show */
  people?: PickerPerson[]
  who?: string
  onWho?: (who: string) => void
  onTab?: (tab: AppTab) => void
  onCreate?: () => void
  onInbox?: () => void
}

export function MyWeekScreen({ days, people, who = "me", onWho, onTab, onCreate, onInbox }: MyWeekScreenProps) {
  const name = who === "me" ? "" : who === "all" ? "Everyone" : (people?.find((p) => p.id === who)?.name ?? "")
  return (
    <FieldShell
      header={
        <>
          <FieldHeader
            title="Schedule"
            line={name}
            door={<HeaderButtons onInbox={onInbox} unread={false} onCreate={onCreate} />}
          />
          {people && <div className="mx-auto w-full max-w-lg px-4 pt-3">{<PersonPicker people={people} value={who} onChange={(v) => onWho?.(v)} />}</div>}
        </>
      }
      tabs={<AppTabBar current="schedule" onTab={onTab} />}
    >
      {days.map((d) => (
        <section key={d.day} aria-labelledby={`field-week-${d.day}`} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id={`field-week-${d.day}`} className="type-admin-card text-navy">
              {d.dayWords}
            </h2>
            {d.rows.length === 0 && <p className="type-admin-body text-foreground">No visits yet.</p>}
          </div>
          {d.rows.length > 0 && (
            <FieldStopList label={d.dayWords}>
              {d.rows.map((r) => (
                <FieldStopRow key={r.id} readOnly time={timeOf(r)} street={r.street} line={`${r.customer} · ${r.service}`} state={rowState(r, false)} />
              ))}
            </FieldStopList>
          )}
        </section>
      ))}
    </FieldShell>
  )
}
