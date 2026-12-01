"use client"

import { FieldHeader, HeaderButtons } from "@/components/blocks/field"
import type { ProtoWorld } from "../design/schedule-prototype-model"
import type { WorldStore } from "../design/schedule-world-store"
import { SchedulePrototype } from "../design/SchedulePrototype"
import { FieldShell } from "./FieldShell"
import { stopIdOf } from "./field-schedule-world"

// The field's Schedule tab (Dec 1 2026, parity matrix S1 to S5, V7): the office phone Schedule itself (`SchedulePrototype`: Week, Day, Month and List, the peek, Move, Unscheduled with Place and Schedule all,
// Reorder stops), run over the signed-in person's own visits. A tech's world has one person, so the People control is not drawn; an admin's has the team and the control opens with Me and Everyone.
// Tapping a visit opens it: the peek's Open job goes to the field visit (the gate code and the access note), tomorrow's included. Nothing here is the field's own: the screen's words are the office's.

export interface FieldScheduleProps {
  world: ProtoWorld
  store: WorldStore
  /** the signed-in person, for the Me shortcut (an admin only; a tech's world has no People control) */
  me?: string
  /** a visit opens in the field */
  onOpenVisit: (visitId: string) => void
  onCreate?: () => void
  /** where the Schedule was left, so it opens as it was */
  view?: "week" | "day" | "month" | "list"
  day?: string
  toastSeconds?: number
}

export function FieldSchedule({ world, store, me, onOpenVisit, onCreate, view = "day", day, toastSeconds }: FieldScheduleProps) {
  return (
    <FieldShell header={<FieldHeader title="Schedule" level={2} door={<HeaderButtons onCreate={onCreate} />} />}>
      <SchedulePrototype
        world={world}
        store={store}
        view={view}
        day={day}
        me={me}
        hidden={[]}
        toastSeconds={toastSeconds}
        onOpenJob={(jobId, visitId) => onOpenVisit(stopIdOf(visitId || jobId))}
        onNewJob={onCreate}
        withOverlays
      />
    </FieldShell>
  )
}
