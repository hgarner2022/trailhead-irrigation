"use client"

import { useState, type ReactNode } from "react"
import { CalendarCheck, Sun } from "lucide-react"
import { ActionBar, FieldEmpty, FieldHeader, HeaderButtons, NextStopCard, OfflineBanner, PermissionAsk, useFieldColumn } from "@/components/blocks/field"
import type { AreaGroup } from "@/lib/admin/types"
import { TodayGroup } from "@/components/blocks/TodayGroup"
import { TodayVisitRow } from "@/components/blocks/TodayVisitRow"
import { Notice } from "@/components/blocks/Notice"
import { isPastWindow, type MyDay } from "./field-model"
import { cardOf, todayRowOf, type Whose } from "./field-view"
import { useUndoToast } from "@/components/blocks/UndoToast"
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
  /** Text on the next-visit card opens the in-app thread with that customer (never the phone's own messages app) */
  onText?: (id: string) => void
  /** On my way texts at once (decided Dec 2 2026: no confirm sheet); `notify` false is the quiet start, never offered here */
  onMyWay?: (id: string, notify?: boolean) => Promise<Answer>
  /** Undo on the "Texted Christopher" line: the text is stopped */
  onMyWayUndo?: (id: string) => void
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
  /** more than one person's visits are on the list: each row's person (colour edge and name) and the next-visit card's owner; left out, one person and no coloured edge */
  whose?: Whose
  /** no signal: the banner, and how many writes wait */
  offline?: { waiting: number }
}

export function MyDayScreen({ day, now, sent = [], onOpen, onText, onMyWay, who = "Ryan", onCreate, onInbox, unread, notice, areas = [], offline, askNotifications, needs, money, needsCount = 0, title = "Today", controls, onNeeds, onMyWayUndo, whose }: MyDayScreenProps) {
  const { inShell } = useFieldColumn()
  const [gone, setGone] = useState<string[]>(sent)
  const toast = useUndoToast()
  const next = day.next
  const nextSent = Boolean(next && gone.includes(next.id))
  const doneCount = day.rows.filter((r) => r.done).length
  // On my way acts at once: the text goes, the line at the bottom offers Undo for ten seconds and the stop opens (decided Dec 2 2026)
  const send = async () => {
    if (!next) return
    const out = onMyWay ? await onMyWay(next.id, true) : ({ ok: true } as const)
    if (!out.ok) return
    setGone((ids) => [...ids, next.id])
    toast(offline ? `Texting ${next.firstName}. ` : `Texted ${next.firstName}. `, async () => (setGone((ids) => ids.filter((x) => x !== next.id)), onMyWayUndo?.(next.id)))
    onOpen?.(next.id)
  }
  // the hero is the current stop: the list is the other stops, the remaining ones in route order and the done ones under them
  const rows = day.rows.filter((r) => r.id !== next?.id)
  const groups = [
    { key: "past" as const, rows: rows.filter((r) => isPastWindow(r, now)) },
    { key: "ahead" as const, rows: rows.filter((r) => !r.done && !isPastWindow(r, now)) },
    { key: "done" as const, rows: rows.filter((r) => r.done) },
  ]
  // Needs action is a small chip in the title row (it is the Inbox's list): nothing under the title
  const needsChip = needsCount > 0 ? (
    <button type="button" data-slot="field-needs-count" onClick={() => (onNeeds ? onNeeds() : document.getElementById("field-needs-h")?.scrollIntoView({ behavior: "smooth", block: "start" }))} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 type-admin-meta font-medium text-navy outline-hidden hover:bg-stone focus-visible:ring-2 focus-visible:ring-ring">
      Needs action
      <span className="rounded-full bg-navy px-2 type-admin-dense font-semibold leading-5 text-white tabular-nums">{needsCount}</span>
    </button>
  ) : undefined
  return (
    <FieldShell
      banner={offline && <OfflineBanner waiting={offline.waiting} />}
      header={
        <FieldHeader
          title={title}
          line={day.dayWords}
          door={inShell ? needsChip : <HeaderButtons onInbox={onInbox} onCreate={onCreate} />}
        >
          {day.rows.length > 0 && (
            <p data-slot="field-day-count" className="type-admin-meta text-muted-foreground tabular-nums">
              {`${doneCount} of ${day.rows.length} complete`}
            </p>
          )}
          {money && money.length > 0 && (
            <p data-slot="field-day-money" className="flex gap-x-3 type-admin-meta text-muted-foreground tabular-nums">
              {money.filter((m) => m.label !== "Today").map((m) => (
                <span key={m.label}>
                  {m.label} <span className="font-semibold text-foreground">{m.value}</span>
                </span>
              ))}
            </p>
          )}
          {controls}
        </FieldHeader>
      }
      bar={next && <ActionBar primary={nextSent ? { label: "Open visit", onClick: () => onOpen?.(next.id) } : { label: "On my way", onClick: () => void send() }} />}
    >
      {notice && (
        <Notice tone="success" role="status" className="type-admin-body">
          {notice}
        </Notice>
      )}
      {askNotifications && <PermissionAsk kind="notifications" title={NOTIFICATIONS_ASK.title} line={NOTIFICATIONS_ASK.line} onAllow={askNotifications.onAllow} onLater={askNotifications.onLater} />}
      {day.empty && <FieldEmpty icon={Sun} title="Nothing booked today." />}
      {day.finished && <FieldEmpty icon={CalendarCheck} title="Every visit is done." />}
      {next && <NextStopCard stop={cardOf(next)} state={nextSent ? "sent" : "next"} pastWindow={isPastWindow(next, now)} person={whose?.(next.id)?.name} onOpen={() => onOpen?.(next.id)} {...(onText ? { onText: () => onText(next.id) } : {})} />}
      {rows.length > 0 && (
        <div className="flex flex-col gap-5">
          <h2 className="sr-only">Today&apos;s visits</h2>
          {groups.filter((g) => g.rows.length > 0).map((g) => (
            <TodayGroup key={g.key} group={g.key} count={g.rows.length}>
              {g.rows.map((r) => (
                <TodayVisitRow key={r.id} {...todayRowOf(r, areas)} hidePerson edge={whose?.(r.id)?.edge ?? null} personLine={whose?.(r.id)?.name} {...(whose ? { route: undefined } : {})} onOpen={(id) => onOpen?.(id)} />
              ))}
            </TodayGroup>
          ))}
        </div>
      )}
      {needs}
    </FieldShell>
  )
}
