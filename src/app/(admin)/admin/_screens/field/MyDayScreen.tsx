"use client"

import { useState, type ReactNode } from "react"
import { CalendarCheck, Sun } from "lucide-react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { EmptyState } from "@/components/blocks/EmptyState"
import { Notice } from "@/components/blocks/Notice"
import { isPastWindow, type MyDay } from "./field-model"
import { FieldShell, type FieldTab } from "./FieldShell"
import { NextStopCard } from "./NextStopCard"
import { RouteList } from "./RouteList"

// My day, the tech's Home (docs/audit/2026-11-30/field-app.md, sketch 1; Storybook only): "Today" over the date, the next stop's card, then the
// rest of today's visits as one numbered list. No money strip, no tabs, no legend, no New job. Nothing booked is the empty state; a day where every
// visit is done says so over the list of what was done. `notice` is the one line a finished payment leaves ("Paid, Venmo. Receipt emailed to Amy.").
// On my way is confirmed once, in the visit panel's own words, and goes once per visit.

export interface MyDayScreenProps {
  day: MyDay
  /** minutes after midnight now, Mountain */
  now: number
  /** the visits On my way has gone for */
  sent?: string[]
  onOpen?: (id: string) => void
  onMyWay?: (id: string) => Promise<{ ok: true } | { ok: false; message: string }>
  onTab?: (tab: FieldTab) => void
  notice?: ReactNode
  /** the future sync line (offline outbox); nothing yet */
  status?: ReactNode
}

export function MyDayScreen({ day, now, sent = [], onOpen, onMyWay, onTab, notice, status }: MyDayScreenProps) {
  const [asking, setAsking] = useState(false)
  const [gone, setGone] = useState<string[]>(sent)
  const next = day.next
  const send = async () => {
    const out = next && onMyWay ? await onMyWay(next.id) : ({ ok: true } as const)
    if (out.ok && next) setGone((ids) => [...ids, next.id])
    return out
  }
  return (
    <FieldShell title="Today" line={day.dayWords} status={status} tab="home" onTab={onTab}>
      {notice && (
        <Notice tone="success" role="status" className="text-base">
          {notice}
        </Notice>
      )}
      {day.empty && <EmptyState icon={Sun} title="Nothing booked today." className="rounded-lg border border-border bg-card" />}
      {day.finished && <EmptyState icon={CalendarCheck} title="Every visit is done." className="rounded-lg border border-border bg-card py-8" />}
      {next && <NextStopCard stop={next} pastWindow={isPastWindow(next, now)} onMyWaySent={gone.includes(next.id)} onOpen={() => onOpen?.(next.id)} onMyWay={() => setAsking(true)} />}
      {day.rest.length > 0 && (
        <section aria-labelledby="field-today" className="flex flex-col gap-3">
          <h2 id="field-today" className="type-admin-card text-navy">
            {day.finished ? "Done today" : "Today's visits"}
          </h2>
          <RouteList rows={day.rest} now={now} onOpen={onOpen} label={day.finished ? "Done today" : "Today's visits"} />
        </section>
      )}
      <ConfirmDialog
        slot="field-on-my-way"
        title="On my way"
        message="Texts the customer that you are coming. You can send one per visit per day."
        confirmLabel="Send text"
        open={asking}
        onOpenChange={setAsking}
        onConfirm={send}
      />
    </FieldShell>
  )
}
