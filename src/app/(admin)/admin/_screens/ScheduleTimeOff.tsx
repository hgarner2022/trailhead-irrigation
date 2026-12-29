"use client"

import { TimeOffDialog } from "@/components/blocks/TimeOffDialog"
import { insideWords, type TimeOffValue } from "@/components/blocks/time-off-model"
import { dayOf } from "@/lib/admin/calendar"
import { TIME_ZONE } from "@/lib/admin/format"
import { timeOffRowsOf } from "@/lib/admin/schedule-live"
import type { AdminData, Person } from "@/lib/admin/types"
import type { TimeOffActions } from "./action-types"
import { timeOffWords } from "./design/schedule-prototype-model"

// The Time off dialog on the live Schedule (docs/plans/2026-11-25-scheduler-design.md, 7.9): opened from a person's name at the top of their column, or from a saved band. The person is
// fixed and the dialog starts on the day of the column. It lists what the person already has with Remove beside each day (the same list Settings, People draws). A saved band opens it in edit
// mode: Save adds the new days and then takes the old one away, Remove takes it away. What the API says about visits already inside the time off ("They stay where they are.") is the
// notice above the calendar, worded as Settings words it. Client component; the server actions come from the page.

export interface TimeOffTarget {
  personId: string
  /** the day of the column pressed, or of the band */
  day: string
  /** a saved day of time off: the dialog edits it */
  offId?: string
}

export interface ScheduleTimeOffProps {
  target: TimeOffTarget
  people: readonly Person[]
  data: Pick<AdminData, "timeOff">
  /** ISO instant: saved days before today are not listed */
  today: string
  actions: TimeOffActions
  onClose: () => void
  /** what the last Add or Remove said, for the notice above the calendar; null when it said nothing */
  onSaid: (said: { tone: "info" | "warning" | "error"; text: string } | null) => void
  /** a tech: what they add is a request an admin answers, so the dialog says so and never edits saved time in place */
  asks?: boolean
}

export function ScheduleTimeOff({ target, people, data, today, actions, onClose, onSaid, asks = false }: ScheduleTimeOffProps) {
  const person = people.find((p) => p.id === target.personId)
  if (!person) return null
  const saved = asks ? undefined : (data.timeOff ?? []).find((o) => o.id === target.offId)
  const todayDay = dayOf(today, TIME_ZONE)
  const initial: TimeOffValue = saved
    ? { personId: person.id, allDay: saved.startTime === null || saved.endTime === null, from: saved.day, to: saved.day, startTime: saved.startTime ?? "12:00", endTime: saved.endTime ?? "14:00", note: saved.note ?? "" }
    : { personId: person.id, allDay: true, from: target.day, to: target.day, startTime: "12:00", endTime: "14:00", note: "" }

  const remove = async (id: string) => {
    const out = await actions.remove(id)
    onSaid(out.ok ? null : { tone: "error", text: out.message })
    return out.ok
  }
  const onSave = async (v: TimeOffValue) => {
    const out = await actions.add(v)
    if (!out.ok) return onSaid({ tone: "error", text: out.message })
    // an edit is the new days first and then the old one away, so a refusal never loses what was there
    if (saved && !(await remove(saved.id))) return
    const words = insideWords(out.data.visitsInside)
    if (asks) return onSaid({ tone: "info", text: words ? `Request sent. ${words}` : "Request sent" })
    onSaid(words ? { tone: "warning", text: words } : null)
  }
  return (
    <TimeOffDialog
      open
      hidePerson
      {...(asks ? { title: "Request time off", saveLabel: "Request time off", noteHint: null } : {})}
      onOpenChange={(o) => !o && onClose()}
      people={[{ id: person.id, name: person.name }]}
      initial={initial}
      mode={saved ? "edit" : "add"}
      onSave={onSave}
      onRemove={saved ? async () => void (await remove(saved.id)) : undefined}
      saved={{ person: { id: person.id, name: person.name }, list: timeOffRowsOf(data.timeOff ?? []).filter((o) => o.day >= todayDay), words: timeOffWords, onRemove: async (id) => void (await remove(id)) }}
    />
  )
}
