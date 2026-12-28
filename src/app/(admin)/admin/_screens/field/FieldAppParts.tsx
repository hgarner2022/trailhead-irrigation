"use client"

import { ChevronRight } from "lucide-react"
import { createPortal } from "react-dom"
import { useAdminBar } from "@/components/blocks/admin-bar"
import { NeedsAttention, type NeedsAttentionProps } from "@/components/blocks/NeedsAttention"
import { PeopleMenu } from "@/components/blocks/PeopleMenu"
import { SectionCard } from "@/components/blocks/SectionCard"
import { groupHeading } from "@/components/blocks/TodayGroup"
import type { Attention, Person } from "@/lib/admin/types"
import { DayStrip, stripLabel, TODAY, WEEK } from "./DayStrip"
import { addDays } from "./field-model"
import { PUSH_NOW } from "./push-fixture"

// Two pieces of the field app's screens (Storybook only), kept out of FieldApp so it stays one readable file.

/** Needs action in the Inbox: the office's own block and rows in a card ("Nothing needs you." at zero). A row is a link to its record; the app takes the press and opens the record in place. */
export function NeedsCard({ rows, onOpen, onAction, title, label, readOnly = true }: { /** a row's one button; the app answers it (round 5, Dec 4 2026) */ onAction?: NeedsAttentionProps["onAction"]; rows: Attention[]; onOpen: (href: string) => void; /** the card's own title; none under a section heading */ title?: string; /** the region's name when it is not Needs action (a section) */ label?: string; readOnly?: boolean }) {
  return (
    <div
      data-slot="field-needs"
      // a phone row is one group (Dec 3 2026): the words, their age, and the one action with Dismiss under them, level with the words, 48 px targets kept
      className="[&_li]:gap-1 [&_li]:py-2 [&_li>div]:ml-11 [&_li>div]:items-start"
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
        <NeedsAttention items={rows} now={PUSH_NOW} readOnly={readOnly} onAction={readOnly ? undefined : onAction} onDismiss={readOnly || !onAction ? undefined : async () => ({ ok: true })} />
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
}

/** Under the Schedule's title: the day strip (Today, the next six days, Week), and for an admin the people switch (Me, each person, Everyone) with one line per person. */
export function ScheduleControls({ day, picked, onPick, people, hidden, onHidden }: ScheduleControlsProps) {
  // inside the app the strip is pinned in the frame's header, under its row, and stays fully in view while the list scrolls; alone (a story of one screen) it sits in the page
  const slot = useAdminBar()?.controls ?? null
  const strip = (
    <DayStrip value={picked} onChange={onPick} items={[{ value: TODAY, label: "Today" }, ...Array.from({ length: 6 }, (_, i) => addDays(day, i + 1)).map((d) => ({ value: d, label: stripLabel(d) })), { value: WEEK, label: "Week" }]} />
  )
  return (
    <div className="mt-1 flex flex-col gap-1.5">
      {slot ? createPortal(strip, slot) : strip}
      {people && <PeopleMenu people={people} hidden={hidden} me="me" onToggle={(id: string) => onHidden(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id])} onSet={onHidden} className="min-h-(--control-touch) w-full justify-start" />}
    </div>
  )
}
