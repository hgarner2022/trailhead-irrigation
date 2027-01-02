"use client"

import { useEffect, useState } from "react"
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

// Close this day and Move this day's visits (docs/plans/2027-01-01-close-a-day-research.md; Jobber's Move Visits, Housecall Pro's bulk reschedule). The Day
// view's heading gets a small menu. Closing a day moves nothing and tells nobody; a closed day is drawn Closed and no move may pick it. Moving a day's visits is the person's choice of where:
// to one day (each visit keeps its time and its person; what that would break is listed first, in the words a single move uses) or into Unscheduled. The app never picks the days. The split
// button is Move's own (text the customers, or move without texting). The component only dispatches: in Storybook the change stays on the calendar, on the live page `liveStore` sends it to the
// API (an admin's; `dayTools` is set only for one). There the warnings are the server's own (`schedule.check`, asked a visit when a day is picked), never the browser's guess.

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
        items={[
          // a day that is closed every year is not one this menu opens
          closed ? !state.closedYearly?.includes(day) && { label: DAY_TOOLS.open, onSelect: () => p.dispatch({ type: "open-day", day }) } : { label: DAY_TOOLS.close, onSelect: () => setOpen("close") },
          moving.length > 0 && { label: DAY_TOOLS.move, onSelect: () => setOpen("move") },
        ]}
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
  const nameOf = (id: string, name: string) => state.meta[id]?.customer ?? name
  // what each visit would break on the chosen day, in a single move's words; the day's own visits move together, so they never clash with each other
  const local = to && !p.dayCheck ? moving.flatMap((b) => placementProblems(state, p.people, { id: b.id, day: to, personId: b.personId, start: b.start, minutes: b.minutes, town: b.town, kind: b.kind }).slice(0, 1).map((line) => `${nameOf(b.id, b.name)}: ${line}`)) : []
  // the live page asks the server, a visit at a time, when a day is picked; until every answer is in the move waits
  const [asked, setAsked] = useState<{ day: string; lines: string[] } | null>(null)
  const check = p.dayCheck
  useEffect(() => {
    if (!check || !to) return
    let gone = false
    void Promise.all(moving.map(async (b) => ((await check(b.id, { day: to, personId: b.personId, start: b.start }, b.minutes)) ?? []).slice(0, 1).map((line) => `${nameOf(b.id, b.name)}: ${line}`))).then((all) => !gone && setAsked({ day: to, lines: all.flat() }))
    return () => { gone = true }
    // the visits of the day do not change while the dialog is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [check, to])
  const checking = Boolean(check && to && asked?.day !== to)
  const problems = check ? (asked && asked.day === to ? asked.lines : []) : local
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
        p.dispatch({ type: "move-day", day, to: toDay ? to : null, notified: variant === "text", ...(variant === "text" && note.trim() ? { note: note.trim() } : {}) })
        return { ok: true }
      }}
      renderConfirm={
        toDay
          ? ({ confirm, pending }) => <SplitButton label={DAY_TOOLS.moveAndText} menuLabel="More ways to move" disabled={pending || !to || checking} onClick={() => confirm("text")} menu={[{ label: DAY_TOOLS.moveQuiet, disabled: note.trim() !== "", onSelect: () => confirm("quiet") }]} />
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
