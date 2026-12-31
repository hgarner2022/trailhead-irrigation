"use client"

import { useState, type ReactNode } from "react"
import { TooltipProvider } from "@/components/ui/tooltip"
import { TimeGridDndProvider } from "@/components/blocks/TimeGrid"
import { ScheduleOverlays } from "./ScheduleOverlays"
import { ScheduleProtoCalendar } from "./ScheduleProtoCalendar"
import { ScheduleProtoDialogs } from "./ScheduleProtoDialogs"
import { ScheduleProtoHeader } from "./ScheduleProtoHeader"
import { GRID_HEIGHT, ScheduleProtoPanels, SchedulePeek } from "./ScheduleProtoPanels"
import type { Proto } from "./use-schedule-prototype"

// The Schedule screen itself (docs/plans/2026-11-25-scheduler-design.md, sections 7 and 9, and the reviews of Nov 26): the header, the calendar, the peek, the two panels and the dialogs over one
// `Proto` (the hook's state). The prototype's stories and the walkthrough make theirs over a fixture world; the live page (`_screens/ScheduleScreen.tsx`) makes its own over the app's data. This file has
// no fixtures and no walkthrough in it, so the live page imports it and nothing of the prototype's sample world. Drag, resize, the keyboard, a row dropped from Unscheduled and Edit all move a visit the same
// way: a toast says "Moved to ..." with Notify the customer and Undo. A click on a block opens its peek (Edit, Mark complete, Open job).

export function ScheduleStage({ p, withOverlays = true, onNotify, note, aside }: { p: Proto; /** a prototype's line above the calendar (Check tomorrow); the live page has none */ note?: ReactNode; /** a prototype's panel beside the calendar */ aside?: ReactNode; /** the walkthrough draws the toast and the message once for every screen */ withOverlays?: boolean; /** the live page: Notify the customer opens the app's own Send a text */ onNotify?: (ids: string[]) => void }) {
  // From 1280 the open map takes the calendar's place at the calendar's size (docs/plans/2026-12-26-unscheduled-research.md): the panels draw it into this host, and closing it brings the calendar back.
  const [mapHost, setMapHost] = useState<HTMLElement | null>(null)
  return (
    <TooltipProvider>
      <TimeGridDndProvider>
        <div data-slot="schedule-prototype" className={p.state.toast ? "space-y-3 pb-28 md:space-y-4 md:pb-20" : "space-y-3 md:space-y-4"}>
          <ScheduleProtoHeader p={p} />
          {note}
          <div className="flex items-start gap-4">
            <div data-slot="schedule-stage" className="relative min-w-0 flex-1">
              {p.mapLarge ? <div ref={setMapHost} data-slot="schedule-map-stage" className={`cal-enter flex flex-col overflow-hidden rounded-lg border border-border bg-background ${GRID_HEIGHT}`} /> : <ScheduleProtoCalendar p={p} />}
              <SchedulePeek p={p} />
            </div>
            <ScheduleProtoPanels p={p} mapHost={mapHost} />
            {aside}
          </div>
          <ScheduleProtoDialogs p={p} />
          {withOverlays && <ScheduleOverlays store={p.store} people={p.people} toastSeconds={p.toastSeconds} onNotify={onNotify} />}
        </div>
      </TimeGridDndProvider>
    </TooltipProvider>
  )
}
