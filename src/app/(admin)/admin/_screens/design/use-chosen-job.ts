"use client"

import { useEffect, useState } from "react"
import type { GridBlock } from "@/components/blocks/time-grid-model"
import type { Proto } from "./use-schedule-prototype"

// The Unscheduled visit somebody pressed, in the list or on the map (docs/plans/2026-12-31-schedule-map.md): its Recommended day is shown, on the calendar as a dotted block that is not in the
// schedule, and on the map as its house. Nothing is placed: Schedule does that. Pressing a map circle that holds several visits holds them all, and shows no time.

const clock = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))

export function useChosenJob(p: Proto) {
  const [ids, setIds] = useState<readonly string[]>([])
  const jobs = p.jobs.filter((j) => ids.includes(j.id))
  const one = jobs.length === 1 ? jobs[0] : undefined
  const pick = one?.pick
  const { setDay } = p
  const askOffers = p.live?.askOffers
  // the day follows the choice, also when the Recommended time arrives after the press
  useEffect(() => {
    if (pick?.day) setDay(pick.day)
  }, [one?.id, pick?.day, setDay])
  const choose = (next: readonly string[]) => {
    setIds(next)
    if (next.length !== 1) return
    askOffers?.([next[0]!])
    // on a phone the list is a sheet over the Schedule: the choice opens the map sheet in its place
    if (!p.wide) p.setPanel("map", true)
  }
  const personId = p.people.find((x) => x.name === pick?.personName)?.id
  const ghost: GridBlock | null =
    one && pick && personId
      ? { id: one.id, day: pick.day, personId, start: clock(pick.start), minutes: clock(pick.end) - clock(pick.start), title: one.address ?? one.street ?? one.customer, name: one.customer.split(" ")[0]!, kind: "other", town: one.town, service: one.service, planned: { day: pick.day, personId, start: clock(pick.start) }, locked: true }
      : null
  // the Week is wider than its frame: the dotted block is brought into view, or a press on a Friday looks like nothing happened
  const shown = ghost && !p.mapLarge ? `${ghost.id}|${ghost.day}|${p.view}|${p.day}` : null
  useEffect(() => {
    if (!shown) return
    const id = shown.split("|")[0]!
    const frame = requestAnimationFrame(() => document.querySelector(`[data-slot="schedule-stage"] [data-slot="time-block"][data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", inline: "center" }))
    return () => cancelAnimationFrame(frame)
  }, [shown])
  return { jobs, one, ghost, choose, clear: () => setIds([]) }
}

export type ChosenJob = ReturnType<typeof useChosenJob>
