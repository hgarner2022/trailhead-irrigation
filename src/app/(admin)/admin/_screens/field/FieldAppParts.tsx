"use client"

import { ChevronRight } from "lucide-react"
import { NeedsAttention } from "@/components/blocks/NeedsAttention"
import { PeopleMenu } from "@/components/blocks/PeopleMenu"
import { SectionCard } from "@/components/blocks/SectionCard"
import { groupHeading } from "@/components/blocks/TodayGroup"
import type { Attention, Person } from "@/lib/admin/types"
import { DayStrip, stripLabel, TODAY, WEEK } from "./DayStrip"
import { addDays } from "./field-model"
import { PUSH_NOW } from "./push-fixture"

// Two pieces of the field app's screens (Storybook only), kept out of FieldApp so it stays one readable file.

/** Needs action in the Inbox: the office's own block and rows in a card ("Nothing needs you." at zero). A row is a link to its record; the app takes the press and opens the record in place. */
export function NeedsCard({ rows, onOpen, title, label }: { rows: Attention[]; onOpen: (href: string) => void; /** the card's own title; none under a section heading */ title?: string; /** the region's name when it is not Needs action (a section) */ label?: string }) {
  return (
    <div
      data-slot="field-needs"
      role="region"
      aria-label={label ?? "Needs action"}
      onClickCapture={(e) => {
        const a = (e.target as HTMLElement).closest("a[href]")
        if (!a) return
        e.preventDefault()
        e.stopPropagation()
        onOpen(a.getAttribute("href") ?? "")
      }}
    >
      <SectionCard title={title} id="field-needs-h">
        <NeedsAttention items={rows} now={PUSH_NOW} readOnly />
      </SectionCard>
    </div>
  )
}

export interface ScheduleControlsProps {
  /** today */
  day: string
  picked: string
  onPick: (value: string) => void
  /** an admin: whose schedule (a tech is given none and sees no switch) */
  people?: Person[]
  hidden: string[]
  onHidden: (hidden: string[]) => void
  /** an admin on today: one line per person */
  line?: { name: string; done: number; total: number; late: number }
  /** the line is pressed: that person's day (a person's day is the same screen with their name in the title, the late stop on top with the word Late) */
  onLine?: () => void
  /** that person's day is open: the line says so and goes back */
  lineOpen?: boolean
}

/** Under the Schedule's title: the day strip (Today, the next six days, Week), and for an admin the people switch (Me, each person, Everyone) with one line per person. */
export function ScheduleControls({ day, picked, onPick, people, hidden, onHidden, line, onLine, lineOpen }: ScheduleControlsProps) {
  return (
    <div className="mt-1 flex flex-col gap-1.5">
      <DayStrip value={picked} onChange={onPick} items={[{ value: TODAY, label: "Today" }, ...Array.from({ length: 6 }, (_, i) => addDays(day, i + 1)).map((d) => ({ value: d, label: stripLabel(d) })), { value: WEEK, label: "Week" }]} />
      {people && <PeopleMenu people={people} hidden={hidden} me="me" onToggle={(id: string) => onHidden(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id])} onSet={onHidden} className="min-h-11 w-full justify-start" />}
      {line && (
        <button type="button" data-slot="field-person-line" aria-pressed={lineOpen} onClick={onLine} className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 text-left type-admin-meta text-muted-foreground outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
          <span>
            {lineOpen ? (
              <span className="font-semibold text-foreground">Back to my day</span>
            ) : (
              <>
                <span className="font-semibold text-foreground">{line.name}:</span> {line.done} of {line.total} done{line.late > 0 ? `, ${groupHeading("past", line.late)}` : ""}
              </>
            )}
          </span>
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        </button>
      )}
    </div>
  )
}
