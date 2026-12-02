"use client"

import type { Attention } from "@/lib/admin/types"
import { dayMoneyOf } from "./field-app-lists"
import { isPastWindow, myDay, type FieldStop } from "./field-model"
import { FieldHome, type FieldHomeProps } from "./FieldHome"

// Ryan's Home from the stops: his own day, each other person's progress and the business's money (everyone's stops), handed to `FieldHome`. Pure wiring.
export function FieldHomeTab({ mine, team, teamName, day, now, needRows, ...rest }: { mine: FieldStop[]; team: FieldStop[]; teamName: string; day: string; now: number; needRows: Attention[] } & Omit<FieldHomeProps, "day" | "now" | "money" | "team" | "needRows" | "counts">) {
  const mineToday = myDay(mine, day)
  const teamToday = myDay(team, day)
  const all = [...mineToday.rows, ...teamToday.rows]
  const people = team.length ? [{ id: "person_truck-2", name: teamName, done: teamToday.rows.filter((r) => r.done).length, total: teamToday.rows.length, late: teamToday.rows.filter((r) => isPastWindow(r, now)).length }] : []
  const counts = { late: all.filter((r) => isPastWindow(r, now)).length, ahead: all.filter((r) => !r.done && !isPastWindow(r, now)).length, done: all.filter((r) => r.done).length }
  return <FieldHome day={mineToday} now={now} money={dayMoneyOf([...mine, ...team], day)} team={people} needRows={needRows} counts={counts} {...rest} />
}
