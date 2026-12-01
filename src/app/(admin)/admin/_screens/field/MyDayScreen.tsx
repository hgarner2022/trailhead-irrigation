"use client"

import { useState, type ReactNode } from "react"
import { CalendarCheck, Sun } from "lucide-react"
import { ActionBar, AppTabBar, FieldEmpty, FieldHeader, FieldSheet, FieldStopList, FieldStopRow, HeaderButtons, NextStopCard, OfflineBanner, type AppTab } from "@/components/blocks/field"
import { Notice } from "@/components/blocks/Notice"
import { isPastWindow, type MyDay } from "./field-model"
import { cardOf, rowState, timeOf } from "./field-view"
import { FieldShell } from "./FieldShell"

// My day, the tech's first tab (docs/plans/2026-12-01-field-app-design.md, section 3; Storybook only): "Today" over the date and the count, ONE card for where next (street, the way in, Directions, Call, Text) and the rest as compact
// rows. The screen's one action is the sticky bar: On my way, then Open visit once the text has gone. No money strip, no legend, no filters. Nothing booked and every visit done are the field's own empty states.
// On my way is confirmed once in the visit panel's words and goes once per visit. `notice` is the one line a finished payment leaves.

type Answer = { ok: true } | { ok: false; message: string }

export interface MyDayScreenProps {
  day: MyDay
  /** minutes after midnight now, Mountain */
  now: number
  /** the visits On my way has gone for */
  sent?: string[]
  onOpen?: (id: string) => void
  onMyWay?: (id: string) => Promise<Answer>
  onTab?: (tab: AppTab) => void
  onCreate?: () => void
  onInbox?: () => void
  unread?: boolean
  notice?: ReactNode
  /** no signal: the banner, and how many writes wait */
  offline?: { waiting: number }
}

export function MyDayScreen({ day, now, sent = [], onOpen, onMyWay, onTab, onCreate, onInbox, unread, notice, offline }: MyDayScreenProps) {
  const [asking, setAsking] = useState(false)
  const [gone, setGone] = useState<string[]>(sent)
  const [problem, setProblem] = useState("")
  const next = day.next
  const nextSent = Boolean(next && gone.includes(next.id))
  const count = `${day.rows.length} ${day.rows.length === 1 ? "visit" : "visits"}`
  const send = async () => {
    const out = next && onMyWay ? await onMyWay(next.id) : ({ ok: true } as const)
    if (out.ok && next) (setGone((ids) => [...ids, next.id]), setAsking(false))
    else if (!out.ok) setProblem(out.message)
  }
  const rows = day.rest
  return (
    <FieldShell
      banner={offline && <OfflineBanner waiting={offline.waiting} />}
      header={
        <FieldHeader
          title="Today"
          line={day.rows.length ? `${day.dayWords} · ${count}` : day.dayWords}
          door={<HeaderButtons onInbox={onInbox} unread={unread} onCreate={onCreate} />}
        />
      }
      bar={next && <ActionBar primary={nextSent ? { label: "Open visit", onClick: () => onOpen?.(next.id) } : { label: "On my way", onClick: () => setAsking(true) }} />}
      tabs={<AppTabBar current="day" onTab={onTab} unread={unread} />}
    >
      {notice && (
        <Notice tone="success" role="status" className="type-field-body">
          {notice}
        </Notice>
      )}
      {day.empty && <FieldEmpty icon={Sun} title="Nothing booked today." />}
      {day.finished && <FieldEmpty icon={CalendarCheck} title="Every visit is done." />}
      {next && <NextStopCard stop={cardOf(next)} state={nextSent ? "sent" : "next"} pastWindow={isPastWindow(next, now)} onOpen={() => onOpen?.(next.id)} />}
      {rows.length > 0 && (
        <section aria-labelledby="field-today" className="flex flex-col gap-3">
          <h2 id="field-today" className="type-field-caption text-foreground">
            {day.finished ? "Done today" : "Today's visits"}
          </h2>
          <FieldStopList label={day.finished ? "Done today" : "Today's visits"}>
            {rows.map((r) => (
              <FieldStopRow key={r.id} time={timeOf(r)} street={r.street} line={`${r.customer} · ${r.service}`} done={r.done} state={rowState(r, isPastWindow(r, now))} onOpen={() => onOpen?.(r.id)} name={`${r.street}, ${r.service}, ${r.window}${r.done ? `, ${r.moneyWord || "Done"}` : ""}`} />
            ))}
          </FieldStopList>
        </section>
      )}
      <FieldSheet open={asking} onOpenChange={setAsking} title="On my way" description="Texts the customer that you are coming. You can send one per visit per day." primary={{ label: "Send text", onClick: send }}>
        {problem && (
          <Notice tone="error" role="alert" className="type-field-body">
            {problem}
          </Notice>
        )}
      </FieldSheet>
    </FieldShell>
  )
}
