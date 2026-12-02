"use client"

import { useState, type ReactNode } from "react"
import { CalendarCheck, ChevronRight, Sun } from "lucide-react"
import { ActionBar, FieldEmpty, DayBar, FieldHeader, HeaderButtons, NextStopCard, OfflineBanner, PermissionAsk, useFieldColumn } from "@/components/blocks/field"
import type { AreaGroup } from "@/lib/admin/types"
import { TodayGroup } from "@/components/blocks/TodayGroup"
import { TodayVisitRow } from "@/components/blocks/TodayVisitRow"
import { Notice } from "@/components/blocks/Notice"
import { isPastWindow, type MyDay } from "./field-model"
import { cardOf, todayRowOf } from "./field-view"
import { FieldOnMyWay } from "./FieldOnMyWay"
import { FieldShell } from "./FieldShell"

// My day, the tech's first tab (docs/plans/2026-12-01-field-app-design.md, section 3; Storybook only): "Today" over the date and the count, ONE card for where next (street, the way in, Directions, Call, Text) and the rest as compact
// rows. The screen's one action is the sticky bar: On my way, then Open visit once the text has gone. No money strip, no legend, no filters. Nothing booked and every visit done are the field's own empty states.
// On my way is confirmed once in the office's words (`FieldOnMyWay`: the person who is coming, the exact text, "Start without notifying") and goes once per visit. `notice` is the one line a finished payment leaves.

/** The one sentence before the system's own prompt. NEW words, flagged for Hannah (the earlier "Tell you when a customer texts back?" named a push that does not exist). */
export const NOTIFICATIONS_ASK = { title: "Tell you when a visit is assigned to you?", line: "You can change this in More." } as const

type Answer = { ok: true } | { ok: false; message: string }

export interface MyDayScreenProps {
  day: MyDay
  /** minutes after midnight now, Mountain */
  now: number
  /** the visits On my way has gone for */
  sent?: string[]
  onOpen?: (id: string) => void
  /** `notify` false is "Start without notifying" */
  onMyWay?: (id: string, notify?: boolean) => Promise<Answer>
  /** the signed-in person's first name: who is coming, in the text */
  who?: string
  onCreate?: () => void
  onInbox?: () => void
  unread?: boolean
  notice?: ReactNode
  /** the admin's areas, for the town colour bar on each row */
  areas?: AreaGroup[]
  /** the first visit was just assigned and notifications have not been asked: the one ask, in context (never at launch) */
  askNotifications?: { onAllow?: () => void; onLater?: () => void }
  /** the screen's title: "Schedule" inside the app (My day is the Schedule's today view), "Today" standing alone */
  title?: string
  /** under the date: the Schedule's day strip, and for an admin the people switch and one line per person */
  controls?: ReactNode
  /** the Needs action row was pressed (the app: go to the Inbox); left out, it scrolls to the list on this screen */
  onNeeds?: () => void
  /** an admin's day in money, the office's Today strip's own figures (Today, Done, Ahead, Unpaid) as one line under the date; a tech is given none and reads only "N of M done" */
  money?: { label: string; value: string }[]
  /** how many Needs action rows wait: one quiet row at the top that goes to the list; nothing at zero */
  needsCount?: number
  /** Needs action, the office's own list (what a push maps to): under the day's visits */
  needs?: ReactNode
  /** no signal: the banner, and how many writes wait */
  offline?: { waiting: number }
}

export function MyDayScreen({ day, now, sent = [], onOpen, onMyWay, who = "Ryan", onCreate, onInbox, unread, notice, areas = [], offline, askNotifications, needs, money, needsCount = 0, title = "Today", controls, onNeeds }: MyDayScreenProps) {
  const { inShell } = useFieldColumn()
  const [asking, setAsking] = useState(false)
  const [gone, setGone] = useState<string[]>(sent)
  const next = day.next
  const nextSent = Boolean(next && gone.includes(next.id))
  const count = `${day.rows.length} ${day.rows.length === 1 ? "visit" : "visits"}`
  const doneCount = day.rows.filter((r) => r.done).length
  const send = async (notify: boolean) => {
    const out = next && onMyWay ? await onMyWay(next.id, notify) : ({ ok: true } as const)
    if (out.ok && next) (setGone((ids) => [...ids, next.id]), setAsking(false))
    return out
  }
  // the hero is the current stop: the list is the other stops, the remaining ones in route order and the done ones under them
  const rows = day.rows.filter((r) => r.id !== next?.id)
  const groups = [
    { key: "past" as const, rows: rows.filter((r) => isPastWindow(r, now)) },
    { key: "ahead" as const, rows: rows.filter((r) => !r.done && !isPastWindow(r, now)) },
    { key: "done" as const, rows: rows.filter((r) => r.done) },
  ]
  return (
    <FieldShell
      banner={offline && <OfflineBanner waiting={offline.waiting} />}
      header={
        <FieldHeader
          title={title}
          line={day.dayWords}
          door={inShell ? undefined : <HeaderButtons onInbox={onInbox} onCreate={onCreate} />}
        >
          {money && money.length > 0 && (
            <p data-slot="field-day-money" className="mt-1 flex flex-wrap gap-x-3 type-admin-meta text-muted-foreground tabular-nums">
              {money.map((m) => (
                <span key={m.label}>
                  {m.label} <span className="font-semibold text-foreground">{m.value}</span>
                </span>
              ))}
            </p>
          )}
          {controls}
          <DayBar done={doneCount} total={day.rows.length} />
        </FieldHeader>
      }
      bar={next && <ActionBar primary={nextSent ? { label: "Open visit", onClick: () => onOpen?.(next.id) } : { label: "On my way", onClick: () => setAsking(true) }} />}
    >
      {needsCount > 0 && (
        <button type="button" data-slot="field-needs-count" onClick={() => (onNeeds ? onNeeds() : document.getElementById("field-needs-h")?.scrollIntoView({ behavior: "smooth", block: "start" }))} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 text-left type-admin-label text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
          Needs action
          <span className="flex items-center gap-2">
            <span className="rounded-full bg-navy px-2 type-admin-dense font-semibold leading-5 text-white tabular-nums">{needsCount}</span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </span>
        </button>
      )}
      {notice && (
        <Notice tone="success" role="status" className="type-admin-body">
          {notice}
        </Notice>
      )}
      {askNotifications && <PermissionAsk kind="notifications" title={NOTIFICATIONS_ASK.title} line={NOTIFICATIONS_ASK.line} onAllow={askNotifications.onAllow} onLater={askNotifications.onLater} />}
      {day.empty && <FieldEmpty icon={Sun} title="Nothing booked today." />}
      {day.finished && <FieldEmpty icon={CalendarCheck} title="Every visit is done." />}
      {next && <NextStopCard stop={cardOf(next)} state={nextSent ? "sent" : "next"} pastWindow={isPastWindow(next, now)} onOpen={() => onOpen?.(next.id)} />}
      {rows.length > 0 && (
        <div className="flex flex-col gap-5">
          <h2 className="sr-only">Today&apos;s visits</h2>
          {groups.filter((g) => g.rows.length > 0).map((g) => (
            <TodayGroup key={g.key} group={g.key} count={g.rows.length}>
              {g.rows.map((r) => (
                <TodayVisitRow key={r.id} {...todayRowOf(r, areas)} hidePerson onOpen={(id) => onOpen?.(id)} />
              ))}
            </TodayGroup>
          ))}
        </div>
      )}
      {needs}
      {next && <FieldOnMyWay open={asking} onOpenChange={setAsking} facts={{ first: next.firstName, who, service: next.service.toLowerCase(), amount: "", phone: next.phone ?? "", address: next.street, dueOn: "" }} onConfirm={send} />}
    </FieldShell>
  )
}
