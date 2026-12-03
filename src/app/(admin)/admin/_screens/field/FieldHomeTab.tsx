"use client"

import { useState } from "react"
import type { Attention } from "@/lib/admin/types"
import { FieldTeam } from "./FieldTeam"
import { dayMoneyOf } from "./field-app-lists"
import { isPastWindow, myDay, type FieldStop } from "./field-model"
import { greetingFor, personColourIndex } from "./field-view"
import { HERE } from "./field-fixture"
import { FieldHome, type FieldHomeProps } from "./FieldHome"
import type { TeamRow } from "./team-model"

// Home from the stops, for either role (one component, driven by role and data): Ryan's counts and money are everyone's, his cards and map his own, and People lists him first; a tech is handed only his own stops, so no other person, visit or total can reach the screen.
export function FieldHomeTab({ role, mine, team, teamName, meName, day, now, needRows, sent, who, ...rest }: { role: "admin" | "tech"; mine: FieldStop[]; team: FieldStop[]; teamName: string; meName: string; day: string; now: number; needRows: Attention[] } & Omit<FieldHomeProps, "title" | "role" | "day" | "now" | "money" | "team" | "needRows" | "counts" | "sent" | "who"> & { sent: string[]; who: string }) {
  const [everyone, setEveryone] = useState(false)
  const admin = role === "admin"
  const mineToday = myDay(mine, day)
  const teamToday = myDay(admin ? team : [], day)
  const rowOf = (id: string, name: string, today: ReturnType<typeof myDay>, me = false): TeamRow => ({
    id,
    name,
    done: today.rows.filter((r) => r.done).length,
    total: today.rows.length,
    late: today.rows.filter((r) => isPastWindow(r, now)).length,
    ...(me ? { me } : {}),
    ...(today.next ? { next: { time: today.next.window, street: today.next.street, active: sent.includes(today.next.id) } } : {}),
  })
  const people: TeamRow[] = admin ? [rowOf("me", meName, mineToday, true), ...(team.length ? [rowOf("person_truck-2", teamName, teamToday)] : [])] : []
  const all = [...mineToday.rows, ...teamToday.rows]
  const counts = { late: all.filter((r) => isPastWindow(r, now)).length, ahead: all.filter((r) => !r.done && !isPastWindow(r, now)).length, done: all.filter((r) => r.done).length }
  if (everyone) return <FieldTeam team={people} onPerson={rest.onPerson ?? (() => undefined)} onBack={() => setEveryone(false)} />
  return <FieldHome role={role} title={greetingFor(now, who)} day={mineToday} now={now} here={HERE[mineToday.rows[0]?.visit?.personId ?? ""]} colour={personColourIndex(mineToday.rows[0]?.visit?.personId)} {...(admin ? { money: dayMoneyOf([...mine, ...team], day) } : {})} team={people} needRows={needRows} counts={counts} sent={sent} who={who} {...rest} onEveryone={() => setEveryone(true)} />
}
