"use client"

import { FieldApp } from "../../field/FieldApp"
import { FINISHED, LATE_NOW, NOTHING_TODAY, NOW, PAST_WINDOW, RYAN_STOPS, STOPS, TODAY, addPhoto, photo } from "../../field/field-fixture"
import { minutesAt } from "../../field/field-model"
import { CustomerPage } from "../CustomerPage"
import { JobPageVisit } from "../JobPageVisit"
import { RecordNotFound } from "../RecordStates"
import { customerPageOf } from "../customer-fixtures"
import { Button } from "@/components/ui/button"
import type { TechKey, Who } from "./walk-guide"

// Tech Two's side of the admin walkthrough (Dec 1 2026): the field view on a phone, clickable, and the two record pages a tech may open. A step of the guide
// starts the field view on that screen; the field view is clickable from there. Reuses the field app and the tech's record pages as they are.

// the first visit still to do, so At the visit has Mark done and Paid? has an amount
const OPEN = (STOPS.find((s) => !s.done) ?? STOPS[0]!).id
const START = { day: { at: "day" }, visit: { at: "visit", id: OPEN }, paid: { at: "paid", id: OPEN }, week: { at: "week" }, talk: { at: "tab", tab: "messages" }, more: { at: "office", route: { screen: "customers" } } } as const

export function TechView({ step, who = "tech", onOffice }: { step: TechKey; who?: Who; onOffice?: () => void }) {
  if (step === "job") return <Frame wide><JobPageVisit start="today" /></Frame>
  if (step === "customer") return <Frame wide><CustomerPage customer={{ ...customerPageOf("pass-holder"), lastVisit: "Oct 14" }} tech /></Frame>
  if (step === "notTheirs") return <Frame wide><RecordNotFound section="jobs" /></Frame>
  // Ryan in the field: his own visits, the same screens as a tech's, and one press back to the office (outside the field screens, which keep their own frame)
  const mine = who === "ryanField"
  const stops = mine ? RYAN_STOPS : step === "pastWindow" ? PAST_WINDOW : step === "nothingToday" ? NOTHING_TODAY : step === "allDone" || step === "nothingAhead" ? FINISHED : STOPS
  const open = (stops.find((s) => !s.done) ?? stops[0]!).id
  const begin = { ...START, visit: { at: "visit", id: open }, paid: { at: "paid", id: open } } as const
  return (
    <Frame>
      <div data-slot="walk-field" className="flex min-h-dvh flex-col [&_[data-slot=field-shell]]:min-h-[calc(100dvh-3.5rem)] [&_[data-slot=field-shell]]:flex-1">
      {mine && (
        <div data-slot="walk-office-bar" className="flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-4">
          <span className="type-admin-meta text-muted-foreground">Ryan, your own visits</span>
          <Button type="button" size="touch-sm" variant="outline" onClick={onOffice}>Open the office</Button>
        </div>
      )}
      <FieldApp key={`${who}-${step}`} role={mine ? "admin" : "tech"} stops={stops} day={TODAY} now={minutesAt(step === "pastWindow" ? LATE_NOW : NOW)} photos={[photo(1)]} addPhoto={addPhoto} start={step === "nothingAhead" ? { at: "week" } : step in begin ? begin[step as keyof typeof begin] : undefined} />
      </div>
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
