import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { readOptionalEnv } from "@/lib/env"
import { checkoutEnabled } from "@/lib/flags"
import { MAX_ZONES, MIN_ZONES, passSeasonOn } from "@/lib/season-pass"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { loadBrakeLimits } from "@/lib/settings/server/booking-limits"
import { loadPassVisits } from "@/lib/catalogue/load"
import { db } from "@/db"
import { CheckoutClient } from "./CheckoutClient"
import { beginCheckout, finishCheckout, holdDays, offerDays } from "./actions"

// The Season Pass checkout, served only while SEASON_PASS_CHECKOUT=on. With
// NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY set it is wired to the server actions in
// actions.ts and Stripe's embedded card form; without it, the approved prototype.
// Dynamic so the flag is read on every request.
export const dynamic = "force-dynamic"

export const metadata: Metadata = { title: "Season Pass checkout" }

/** The day in Mountain time, not the server's zone: the season turns over at midnight in Colorado, on the day Settings says (`passSeasonOn`). */
function denverDay(today: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(today)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ zones?: string }> }) {
  if (!checkoutEnabled()) notFound()
  const { zones } = await searchParams
  const parsed = Number(zones)
  const initialZones = Number.isInteger(parsed) && parsed >= MIN_ZONES && parsed <= MAX_ZONES ? parsed : undefined
  const now = new Date()
  // With a publishable key the checkout is wired to the server actions and Stripe's card form; without one it is the prototype.
  const stripeKey = readOptionalEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY")
  // The prices are the service rows Settings edits, the same ones passes.create writes the lines from.
  const passVisits = await loadPassVisits()
  // Which visits are on sale, which season they are for and the months beside each preference are the dates Settings holds.
  const timing = await loadSeasonTiming()
  // How long a tapped time is held is a setting; the screen renews inside it.
  const { holdMinutes } = await loadBrakeLimits(db)
  return (
    <CheckoutClient
      season={passSeasonOn(denverDay(now), timing)}
      today={denverDay(now)}
      timing={timing}
      passVisits={passVisits}
      initialZones={initialZones}
      holdMinutes={holdMinutes}
      {...(stripeKey ? { stripeKey, onBegin: beginCheckout, onFinish: finishCheckout, onOffer: offerDays, onHold: holdDays } : {})}
    />
  )
}
