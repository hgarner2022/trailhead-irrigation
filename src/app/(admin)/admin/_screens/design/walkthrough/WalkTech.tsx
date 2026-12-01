"use client"

import { FieldApp } from "../../field/FieldApp"
import { FINISHED, LATE_NOW, NOTHING_TODAY, NOW, PAST_WINDOW, STOPS, TODAY, addPhoto, photo } from "../../field/field-fixture"
import { minutesAt } from "../../field/field-model"
import { CustomerPage } from "../CustomerPage"
import { JobPageVisit } from "../JobPageVisit"
import { RecordNotFound } from "../RecordStates"
import { customerPageOf } from "../customer-fixtures"
import type { TechKey } from "./walk-guide"

// Tech Two's side of the admin walkthrough (Dec 1 2026): the field view on a phone, clickable, and the two record pages a tech may open. A step of the guide
// starts the field view on that screen; the field view is clickable from there. Reuses the field app and the tech's record pages as they are.

// the first visit still to do, so At the visit has Mark done and Paid? has an amount
const OPEN = (STOPS.find((s) => !s.done) ?? STOPS[0]!).id
const START = { day: { at: "day" }, visit: { at: "visit", id: OPEN }, paid: { at: "paid", id: OPEN }, week: { at: "week" } } as const

export function TechView({ step }: { step: TechKey }) {
  if (step === "job") return <Frame wide><JobPageVisit start="today" readOnly /></Frame>
  if (step === "customer") return <Frame wide><CustomerPage customer={{ ...customerPageOf("pass-holder"), lastVisit: "Oct 14" }} readOnly /></Frame>
  if (step === "notTheirs") return <Frame wide><RecordNotFound section="jobs" /></Frame>
  const stops = step === "pastWindow" ? PAST_WINDOW : step === "nothingToday" ? NOTHING_TODAY : step === "allDone" || step === "nothingAhead" ? FINISHED : STOPS
  return (
    <Frame>
      <FieldApp key={step} stops={stops} day={TODAY} now={minutesAt(step === "pastWindow" ? LATE_NOW : NOW)} photos={[photo(1)]} addPhoto={addPhoto} start={step === "nothingAhead" ? { at: "week" } : step in START ? START[step as keyof typeof START] : undefined} />
    </Frame>
  )
}

function Frame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div data-slot="walk-tech" className={wide ? "mx-auto w-full max-w-6xl" : "mx-auto w-full max-w-xl"}>
      {children}
    </div>
  )
}
