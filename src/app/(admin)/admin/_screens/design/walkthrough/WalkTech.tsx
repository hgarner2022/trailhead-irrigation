"use client"

import { FieldApp } from "../../field/FieldApp"
import { NOW, STOPS, TODAY, addPhoto, photo } from "../../field/field-fixture"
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
  return (
    <Frame>
      <FieldApp key={step} stops={STOPS} day={TODAY} now={minutesAt(NOW)} photos={[photo(1)]} addPhoto={addPhoto} start={START[step]} />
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
