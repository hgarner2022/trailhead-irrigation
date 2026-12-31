"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Notice } from "@/components/blocks/Notice"
import { addDays, worksOn } from "@/lib/admin/calendar"
import { shortDay } from "@/lib/admin/format"
import { searchDays } from "./schedule-prototype-find"
import { ScheduleStage } from "./ScheduleStage"
import { PANEL_ASIDE, PANEL_COLUMN } from "./ScheduleProtoPanels"
import { CheckDayPanel } from "./CheckDayPanel"
import { checkDay, checkWords } from "./check-day"
import { useScheduleProto, type ProtoInitial } from "./use-schedule-prototype"
import type { ProtoWorld } from "./schedule-prototype-model"

// PROTOTYPE (Storybook only): the Schedule with a note about the next working day, and "Check tomorrow" beside the calendar. The note is there only when something is flagged. Nothing here moves a visit.

export function CheckTomorrowPrototype({ open: startOpen = false, ...props }: ProtoInitial & { world: ProtoWorld; open?: boolean }) {
  const p = useScheduleProto(props)
  const [open, setOpen] = useState(startOpen)
  const next = searchDays(p.people, p.today, 1)[0] ?? addDays(p.today, 1)
  const tomorrow = next === addDays(p.today, 1)
  const checks = p.people.filter((x) => worksOn(x, next)).map((x) => checkDay(next, x, p.state.visits, p.state.meta)).filter((c) => c.stops.length)
  const words = checkWords(checks)
  const title = tomorrow ? "Check tomorrow" : `Check ${shortDay(next)}`
  const show = () => {
    p.setPanel("unscheduled", false)
    p.setPanel("map", false)
    setOpen(true)
  }
  const panel = <CheckDayPanel className={PANEL_ASIDE} open={open} onOpenChange={setOpen} title={title} day={shortDay(next)} checks={checks} />
  return (
    <ScheduleStage
      p={p}
      note={
        words ? (
          <Notice tone="warning" as="div" action={<Button type="button" variant="outline" onClick={show}>{title}</Button>}>
            {`${tomorrow ? "Tomorrow" : shortDay(next)}: ${words}.`}
          </Notice>
        ) : undefined
      }
      aside={open ? <div data-slot="check-column" className={PANEL_COLUMN}>{panel}</div> : null}
    />
  )
}
