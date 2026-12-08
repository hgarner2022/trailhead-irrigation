"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { googlePlaces } from "@/lib/places/google"
import { bookableOf, bookingCatalogue } from "@/lib/booking/services"
import type { ServiceDef } from "@/lib/services"
import { StripeCard } from "@/app/(checkout)/season-pass/checkout/_screens/StripeCard"
import { BookingForm } from "./_screens/BookingForm"
import type { BookingProgress, BookRequest } from "./_screens/booking-form-types"
import type { OffersFor } from "./_screens/booking-groups"
import { beginBookingCard, createBooking, holdSlot, loadOffers } from "./actions"

// The page's client edge: the form as the customer meets it, wired to the booking server actions. The open days come from the server as the service and address are chosen, the tapped time is held when the
// customer leaves the day step (and again on every later step), the card step is Stripe's own form, and Book on the review step makes the booking. A browser keeps one key for the whole booking: the same key
// names the hold, the card step and the booking, and a repeated press of Book answers the booking already made.

/** What the calendar shows while a service's open days are still on their way: one day with one time, so the form does not read it as "no day is open". */
const LOADING: DayTimeOffer[] = [{ day: "9999-12-31", times: [{ start: "12:00" }] }]

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

export interface BookingClientProps {
  /** the service rows as plain data: the entries carry functions, so the browser builds them */
  services: readonly ServiceDef[]
  today: string
  stripeKey?: string
  initialService?: string
  initialZones?: number
}

function LiveCard({ stripeKey, clientKey, sessionRef, email, firstName, lastName, onSaved }: { stripeKey: string; clientKey: string; sessionRef: { current: string | null }; email: string; firstName: string; lastName: string; onSaved: () => void }) {
  const [secret, setSecret] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    void beginBookingCard({ clientKey, email, firstName, lastName }).then((r) => {
      if (!live || !r.ok) return
      sessionRef.current = r.sessionId
      setSecret(r.clientSecret)
    })
    return () => {
      live = false
    }
  }, [clientKey, sessionRef, email, firstName, lastName])
  return secret ? <StripeCard publishableKey={stripeKey} clientSecret={secret} onComplete={onSaved} /> : <></>
}

export function BookingClient({ services, today, stripeKey, initialService, initialZones }: BookingClientProps) {
  // What this form books today: the services set to Book a day, one visit each (the Season Pass has its own checkout; requests come with Stage 2 step 3).
  const catalogue = useMemo(() => bookableOf(bookingCatalogue(services)).filter((e) => e.kind === "day"), [services])
  const [offers, setOffers] = useState<Record<string, DayTimeOffer[]>>({})
  const asked = useRef(new Set<string>())
  const clientKey = useRef(newKey())
  const sessionRef = useRef<string | null>(null)

  const offersFor: OffersFor = useCallback(
    (_key, _minutes, town, from, until, ask) => {
      if (!ask || !town) return []
      const id = `${ask.serviceKey}|${ask.zones}|${town}|${from ?? ""}|${until ?? ""}`
      if (offers[id]) return offers[id]
      if (!asked.current.has(id)) {
        asked.current.add(id)
        void loadOffers({ serviceKey: ask.serviceKey, zones: ask.zones, town, from, until })
          .catch(() => [] as DayTimeOffer[])
          .then((list) => setOffers((o) => ({ ...o, [id]: list })))
      }
      return LOADING
    },
    [offers],
  )

  // Leaving the day step with a time holds it; every later step renews the hold, so a slow customer keeps it for as long as the hold may be renewed.
  const held = useRef<string | null>(null)
  const onStep = useCallback(
    (info: BookingProgress) => {
      const { pick, service, town } = info
      if (info.step === "day" || info.step === "done" || !pick?.day || !pick.start || !service || !town) return
      held.current = `${pick.day}|${pick.start}`
      void holdSlot({ clientKey: clientKey.current, serviceKey: service.serviceKeys[0] ?? service.key, zones: service.perZone ? info.zones : undefined, town, day: pick.day, start: pick.start })
    },
    [],
  )

  const onBook = useCallback((request: BookRequest) => createBooking(request, clientKey.current, sessionRef.current), [])

  return (
    <BookingForm
      catalogue={catalogue}
      today={today}
      places={googlePlaces}
      // Nothing personal is recognised for an address alone until the server can answer without telling a stranger who lives there.
      known={() => null}
      offersFor={offersFor}
      onStep={onStep}
      onBook={onBook}
      photosOff
      initial={{ ...(initialService ? { service: initialService } : {}), ...(initialZones ? { fields: { zones: initialZones } } : {}) }}
      cardSlot={({ email, firstName, lastName, onSaved }) =>
        stripeKey ? <LiveCard stripeKey={stripeKey} clientKey={clientKey.current} sessionRef={sessionRef} email={email} firstName={firstName} lastName={lastName} onSaved={onSaved} /> : <></>
      }
    />
  )
}
