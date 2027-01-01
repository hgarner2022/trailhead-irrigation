"use client"

import { useMemo } from "react"
import { CircleCheck, CircleDollarSign, MessageCircleQuestion, Shuffle } from "lucide-react"
import { DataGrid, type GridColumnDef } from "@/components/blocks/DataGrid"
import type { GridCardSlots } from "@/components/blocks/DataGridCard"
import { ReportPage } from "@/components/blocks/ReportPage"
import { SummaryBand } from "@/components/blocks/SummaryBand"
import { TIME_ZONE, money, shortDate, shortDay } from "@/lib/admin/format"
import { clock12 } from "@/lib/booking/day-time"
import type { JevFigures, LoggedRow } from "@/lib/jev/report"
import { plural, reportsCrumb } from "./report-list"

// The Jev report (docs/JEV.md, "The log and shadow mode"): what Jev would have chosen beside what our rule chose, and what the office then booked. A prototype for the owner's
// review: no route draws it. Pure props. On a phone each question is one card whose three times are labelled, so the hidden `…Card` columns say which is which.

export interface JevReportProps {
  figures: JevFigures
  /** first name by person id, to tell apart two times that differ only by the person */
  people?: Record<string, string>
  spentUsd: number
  capUsd: number
  mode: "off" | "shadow" | "on"
  onBack?: () => void
}

const CARD: GridCardSlots = { title: "when", money: "placeCard", line: ["ruleCard"], state: "jevCard", when: ["bookedCard"] }
const COUNTED: Record<JevReportProps["mode"], string> = {
  shadow: "The last 90 days. Jev is not shown on the office's screens.",
  on: "The last 90 days.",
  off: "The last 90 days. Jev is off.",
}

const at = (day: string, start: string | null) => `${shortDay(day)}${start ? ` at ${clock12(start)}` : ", any time"}`
const whereOf = (r: LoggedRow) => (r.question === "time" ? "New job" : "Unscheduled")
const ruleWords = (r: LoggedRow) => (r.rule ? at(r.rule.day, r.rule.start) : "None")
const times = (n: number) => plural(n, "time")

function jevWords(r: LoggedRow, people: Record<string, string>): string {
  if (!r.answered) return "No answer"
  if (!r.jev) return "Same"
  const personOnly = r.rule?.day === r.jev.day && r.rule.start === r.jev.start
  const name = personOnly ? people[r.jev.personId] : undefined
  return `${at(r.jev.day, r.jev.start)}${name ? ` · ${name}` : ""}`
}
const bookedWords = (r: LoggedRow) => (r.chosen ? at(r.chosen.day, r.chosen.start) : "Not booked yet")

export function JevReport({ figures, people = {}, spentUsd, capUsd, mode, onBack }: JevReportProps) {
  const columns = useMemo<GridColumnDef<LoggedRow>[]>(() => {
    const text = (id: string, header: string, words: (r: LoggedRow) => string): GridColumnDef<LoggedRow> => ({ id, accessorFn: words, header, cell: ({ row: { original: r } }) => words(r) })
    // a time sorts by its day and start, not by its words ("Fri" before "Thu")
    const timed = (id: string, header: string, words: (r: LoggedRow) => string, key: (r: LoggedRow) => { day: string; start: string | null } | null): GridColumnDef<LoggedRow> => ({
      ...text(id, header, words),
      accessorFn: (r) => {
        const t = key(r)
        return t ? `${t.day} ${t.start ?? ""}` : ""
      },
      meta: { csv: (r) => words(r as LoggedRow) },
    })
    const carded = (id: string, words: (r: LoggedRow) => string): GridColumnDef<LoggedRow> => ({ ...text(id, id, words), enableHiding: false, enableSorting: false })
    return [
      { id: "when", accessorFn: (r) => r.createdAt.getTime(), header: "When", meta: { bare: true, csv: (r) => (r as LoggedRow).createdAt.toISOString() }, cell: ({ row: { original: r } }) => <span className="whitespace-nowrap">{shortDate(r.createdAt.toISOString(), TIME_ZONE)}</span> },
      text("where", "Where it was asked", whereOf),
      text("town", "City", (r) => r.town ?? ""),
      timed("rule", "Our rule's time", ruleWords, (r) => r.rule),
      timed("jev", "Jev's time", (r) => jevWords(r, people), (r) => r.jev ?? (r.answered ? r.rule : null)),
      timed("booked", "What was booked", bookedWords, (r) => r.chosen),
      carded("placeCard", (r) => [whereOf(r), r.town].filter(Boolean).join(", ")),
      carded("ruleCard", (r) => `Our rule: ${ruleWords(r)}`),
      { ...carded("jevCard", (r) => `Jev: ${jevWords(r, people)}`), cell: ({ row: { original: r } }) => <span className="type-admin-body">{`Jev: ${jevWords(r, people)}`}</span> },
      carded("bookedCard", (r) => `Booked: ${bookedWords(r)}`),
    ]
  }, [people])
  // one run can hold several rows, so a row is keyed by where it sits in the list
  const ids = useMemo(() => new Map(figures.rows.map((r, i) => [r, String(i)])), [figures.rows])

  const band = [
    // one per New job question and one per waiting visit, so the three figures beside it are parts of it
    { label: "Questions asked", value: String(figures.suggestions), icon: MessageCircleQuestion },
    { label: "Agreed with our rule", value: String(figures.agreed), icon: CircleCheck },
    { label: "Chose another time", value: String(figures.differed), icon: Shuffle },
    { label: "Spent this month", value: `$${spentUsd.toFixed(2)} of ${money(capUsd)}`, icon: CircleDollarSign },
  ]
  const { tookJev, tookRule, tookOther, minutesSaved } = figures
  const noAnswer = figures.suggestions - figures.answered
  const lines = [
    noAnswer > 0 && `Jev had no answer ${times(noAnswer)}.`,
    tookJev + tookRule + tookOther > 0 && `When Jev chose another time, the office booked Jev's time ${times(tookJev)}, our rule's time ${times(tookRule)} and another time ${times(tookOther)}.`,
    minutesSaved !== 0 && `In all, Jev's times add ${plural(Math.abs(minutesSaved), "minute")} ${minutesSaved > 0 ? "less" : "more"} driving than our rule's.`,
  ].filter((line): line is string => Boolean(line))

  return (
    <ReportPage title="Jev report" crumb={reportsCrumb(onBack)} counted={COUNTED[mode]}>
      <SummaryBand items={band} />
      {lines.length > 0 && (
        <div data-slot="jev-took" className="space-y-1">
          {lines.map((line) => (
            <p key={line} className="type-admin-body text-foreground">
              {line}
            </p>
          ))}
        </div>
      )}
      <DataGrid
        columns={columns}
        card={CARD}
        data={figures.rows}
        getRowId={(r) => ids.get(r) ?? r.runId}
        hiddenColumns={["placeCard", "ruleCard", "jevCard", "bookedCard"]}
        exportName="jev"
        nameTone="plain"
        emptyTitle="No questions yet."
        emptyLine=""
      />
    </ReportPage>
  )
}
