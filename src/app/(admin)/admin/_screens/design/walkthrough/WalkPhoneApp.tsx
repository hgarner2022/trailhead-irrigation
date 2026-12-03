"use client"

import { useSyncExternalStore } from "react"
import { FieldApp } from "../../field/FieldApp"
import { NOW, RYAN_STOPS, STOPS, TODAY, addPhoto, photo } from "../../field/field-fixture"
import { minutesAt } from "../../field/field-model"
import type { Who } from "./walk-guide"

// On a phone there is one app, the team app (Dec 3 2026, the owner's call, round 3): Home, Schedule, Search, Messages and the round +. The office walk at phone width
// (the 375 px frame of the Desktop / Phone switch, or any story at the phone viewport) opens it as the person who is signed in: Ryan, an admin, or Aaron, a tech, on Home.
// Reports and Settings are desktop only, and the office's own phone bar (My day, Schedule, Customers, Jobs, More) is not drawn here.

const query = "(max-width: 767px)"
const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(query)
  mq.addEventListener("change", onChange)
  return () => mq.removeEventListener("change", onChange)
}

/** True below 768 px: a phone, where the walk is the team app. */
export const usePhoneWidth = (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)

export function PhoneTeamApp({ who }: { who: Who }) {
  const tech = who === "tech"
  return (
    <div data-slot="walkthrough" data-route="phone-team-app" className="mx-auto w-full max-w-xl">
      <FieldApp key={who} role={tech ? "tech" : "admin"} stops={tech ? STOPS : RYAN_STOPS} day={TODAY} now={minutesAt(NOW)} photos={[photo(1)]} addPhoto={addPhoto} start={{ at: "tab", tab: "home" }} />
    </div>
  )
}
