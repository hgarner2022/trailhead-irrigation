"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { DayCalendar } from "@/components/blocks/DayCalendar"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { RowMore } from "@/components/blocks/RowMore"
import { SegmentedControl } from "@/components/blocks/SegmentedControl"
import { SplitButton } from "@/components/blocks/SplitButton"
import { Input } from "@/components/ui/input"
import { Stack } from "@/components/ui/grid"
import { addDays } from "@/lib/admin/calendar"
import { shortDay } from "@/lib/admin/format"
import { DAY_TOOLS, closeQuestion, moveCount } from "./day-tools-words"
import { movableOn, placementProblems, visitsWords } from "./schedule-prototype-model"
import type { Proto } from "./use-schedule-prototype"

// Close this day and Move this day's visits: a PROTOTYPE for the owner's review (docs/plans/2027-01-01-close-a-day-research.md; Jobber's Move Visits, Housecall Pro's bulk reschedule). The Day
// view's heading gets a small menu. Closing a day moves nothing and tells nobody; a closed day is drawn Closed and no move may pick it. Moving a day's visits is the person's choice of where:
// to one day (each visit keeps its time and its person; what that would break is listed first, in the words a single move uses) or into Unscheduled. The app never picks the days. The split
// button is Move's own (text the customers, or move without texting). Nothing is sent or saved; the live Schedule never draws this (`dayTools` is the prototype's).

type Open = null | "close" | "move"
const NOTE_MAX = 140
const MAX_LINES = 4

export function ScheduleDayTools({ p, open: initial = null }: { p: Proto; /** a story opens a dialog at once */ open?: Open }) {
  const { day, state } = p
  const [open, setOpen] = useState<Open>(initial)
  const closed = state.closed?.includes(day) ?? false
  const moving = movableOn(state, day)
  return (
    <>
      <RowMore
        label={`More for ${shortDay(day)}`}
        items={[closed ? { label: DAY_TOOLS.open, onSelect: () => p.dispatch({ type: "open-day", day }) } : { label: DAY_TOOLS.close, onSelect: () => setOpen("close") }, moving.length > 0 && { label: DAY_TOOLS.move, onSelect: () => setOpen("move") }]}
      />
      <ConfirmDialog
        slot="close-day"
        title={DAY_TOOLS.close}
        message={closeQuestion(day, moving.length)}
        confirmLabel={DAY_TOOLS.close}
        open={open === "close"}
        onOpenChange={(next) => !next && setOpen(null)}
        onConfirm={async () => {
          p.dispatch({ type: "close-day", day })
          // a closed day with visits on it: where they go is the next question
          if (moving.length > 0) window.setTimeout(() => setOpen("move"), 0)
          return { ok: true }
        }}
      />
      {open === "move" && <MoveDayDialog p={p} onClose={() => setOpen(null)} />}
    </>
  )
}

function MoveDayDialog({ p, onClose }: { p: Proto; onClose: () => void }) {
  const { day, state } = p
  const moving = movableOn(state, day)
  const [where, setWhere] = useState<"day" | "unscheduled">("day")
  const [to, setTo] = useState<string | null>(null)
  const [note, setNote] = useState("")
  // what each visit would break on the chosen day, in a single move's words; the day's own visits move together, so they never clash with each other
  const problems = to ? moving.flatMap((b) => placementProblems(state, p.people, { id: b.id, day: to, personId: b.personId, start: b.start, minutes: b.minutes, town: b.town, kind: b.kind }).slice(0, 1).map((line) => `${state.meta[b.id]?.customer ?? b.name}: ${line}`)) : []
  const toDay = where === "day"
  return (
    <ConfirmDialog
      slot="move-day"
      size="md"
      title={DAY_TOOLS.move}
      message={moveCount(day, moving.length)}
      confirmLabel={DAY_TOOLS.moveUnscheduled}
      open
      onOpenChange={(next) => !next && onClose()}
      onConfirm={async (variant) => {
        p.dispatch({ type: "move-day", day, to: toDay ? to : null, notified: variant === "text" })
        return { ok: true }
      }}
      renderConfirm={
        toDay
          ? ({ confirm, pending }) => <SplitButton label={DAY_TOOLS.moveAndText} menuLabel="More ways to move" disabled={pending || !to} onClick={() => confirm("text")} menu={[{ label: DAY_TOOLS.moveQuiet, disabled: note.trim() !== "", onSelect: () => confirm("quiet") }]} />
          : undefined
      }
    >
      <SegmentedControl label={DAY_TOOLS.where} options={[{ value: "day", label: DAY_TOOLS.toDay }, { value: "unscheduled", label: DAY_TOOLS.toUnscheduled }]} value={where} onChange={(v) => setWhere(v as typeof where)} className="w-fit" />
      {toDay ? (
        <Stack gap="md">
          <DayCalendar
            offers={[]}
            timed={false}
            free={{ from: addDays(p.today, 0), except: [day, ...(state.closed ?? [])] }}
            density="sheet"
            headingLevel={3}
            legend="Day"
            current={day}
            currentLabel="Current day"
            value={{ day: to, start: null }}
            onChange={(next) => setTo(next.day ?? null)}
          />
          <p className="type-ui-small text-muted-foreground">{DAY_TOOLS.keeps}</p>
          {problems.length > 0 && (
            <Notice tone="warning" data-slot="move-day-problems">
              <p className="font-medium">{`${visitsWords(problems.length)} would break a rule on ${shortDay(to!)}. Moving them is your call.`}</p>
              <ul className="list-disc pl-5">
                {problems.slice(0, MAX_LINES).map((line) => (
                  <li key={line}>{line}</li>
                ))}
                {problems.length > MAX_LINES && <li>{`and ${problems.length - MAX_LINES} more`}</li>}
              </ul>
            </Notice>
          )}
          <FormRow label={DAY_TOOLS.line} hint={DAY_TOOLS.lineHint}>
            <Input value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} placeholder="Rained out today" className="min-h-(--control-touch)" />
          </FormRow>
        </Stack>
      ) : (
        <p className="type-ui-small text-muted-foreground">{DAY_TOOLS.waits}</p>
      )}
    </ConfirmDialog>
  )
}
