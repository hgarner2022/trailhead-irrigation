"use client"

import { useState } from "react"
import { ChoiceRows, FieldSheet } from "@/components/blocks/field"
import { SplitButton } from "@/components/blocks/SplitButton"
import { DayCalendar } from "@/components/blocks/DayCalendar"
import { useUndoToast } from "@/components/blocks/UndoToast"
import { OFFICE_STARTS } from "@/lib/booking/day-time"
import type { Person, Visit } from "@/lib/admin/types"
import type { VisitActions } from "../visit-actions-types"
import { dayLabel, dayOfVisit } from "../visit-panel-model"
import { soonestPick } from "./field-day"

// "Move or reassign" (decided Dec 2 2026; the same sheet places a visit from Unscheduled). Ryan sees the person first, "Me" at the top, then each person; the calendar opens on the day the visit has (tomorrow for a visit with no
// day) and the primary says what the customer is told. A tech has no person row: his own stops stay his own. The office's `visits.move` takes the person and the day; the text goes unless the visit is moved quietly under More-free "Move without texting".
// NEW words for Hannah: "Move or reassign", "Who". The rest are the office's own.

export interface FieldMoveProps {
  visit: Visit
  today: string
  actions?: VisitActions
  /** Ryan: the people a stop can go to, Me first; a tech is given none */
  people?: readonly Person[]
  /** the signed-in person's id ("me") */
  me?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** the visit was placed or moved (and to whom): the screen goes back to its list */
  onMoved?: (day: string, personId: string) => void
  /** a visit with no day is placed, not moved */
  placing?: boolean
}

export function FieldMove({ visit, today, actions, people = [], me = "me", open, onOpenChange, onMoved, placing = false }: FieldMoveProps) {
  const first = visit.clientName.split(" ")[0]
  const current = dayOfVisit(visit)
  const [who, setWho] = useState(visit.personId ?? me)
  const [pick, setPick] = useState<{ day: string; start: string | null }>(() => soonestPick(today, current, people.find((x) => x.id === (visit.personId ?? me))))
  const [problem, setProblem] = useState("")
  const toast = useUndoToast()
  const ordered = [...people].sort((a, b) => Number(b.id === me) - Number(a.id === me))
  const go = async (notify: boolean) => {
    const personId = who
    if (!actions) {
      console.info("move or reassign", visit.id, pick.day, pick.start ?? "", personId, notify ? "text" : "quiet")
      return (onOpenChange(false), onMoved?.(pick.day, personId))
    }
    const out = await actions.move(visit.id, pick.day, pick.start, { personId, notify })
    if (!out.ok) return setProblem(out.message)
    toast(`${placing ? "Placed on" : "Moved to"} ${dayLabel(pick.day)}${notify ? "" : ", no text sent"}. `, async () => void (await actions.putBack(visit.id, out.data)))
    onOpenChange(false)
    onMoved?.(pick.day, personId)
  }
  return (
    <FieldSheet open={open} onOpenChange={onOpenChange} title={placing ? "Place" : "Move"} primaryNode={<SplitButton className="w-full [&>button:first-child]:flex-1" label="Move and text the customer" menuLabel="More ways to move" onClick={() => void go(true)} menu={[{ label: "Move without texting", disabled: pick.start !== null && pick.start !== (visit.startTime ?? "").slice(0, 5), onSelect: () => void go(false) }]} />}>
      <div className="flex flex-col gap-4">
        {ordered.length > 1 && <ChoiceRows legend="Who" value={who} onChange={setWho} options={ordered.map((p) => ({ value: p.id, label: p.id === me ? `Me, ${p.name}` : p.name }))} />}
        <DayCalendar offers={[]} free={{ from: today, timesFor: () => OFFICE_STARTS }} hidePastWeeks className="space-y-3" density="sheet" headingLevel={3} legend="Day" value={pick} onChange={(next) => setPick({ day: next.day ?? pick.day, start: next.start ?? pick.start })} />
        <p role="alert" className="type-admin-body text-destructive empty:hidden">{problem}</p>
      </div>
    </FieldSheet>
  )
}
