"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import type { DayTimeOffer } from "@/lib/booking/day-time"
import { googlePlaces } from "@/lib/places/google"
import { bookingCatalogue } from "@/lib/booking/services"
import type { ServiceDef } from "@/lib/services"
import { CardLoading } from "@/app/(checkout)/season-pass/checkout/_screens/card-loading"
import { StripeCard } from "@/app/(checkout)/season-pass/checkout/_screens/StripeCard"
import { BookingForm } from "./_screens/BookingForm"
import type { BookingProgress, BookRequest, PassBookRequest, RequestSend } from "./_screens/booking-form-types"
import { withPhotos } from "./with-photos"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import type { PickedPhoto } from "@/components/blocks/PhotoPicker"
import { sendBookingPhotos } from "@/lib/photos/upload"
import { LOADING_DAY } from "@/components/blocks/DayCalendar"
import type { OffersFor } from "./_screens/booking-groups"
import { useCompany } from "@/components/blocks/company-context"
import { callAtLine } from "@/lib/settings/company"
import { beginBookingCard, checkEmail, confirmBookingPhoto, createBooking, createPassBooking, createRequest, holdPassSlots, holdSlot, loadOffers, loadPassOffers, lookUpAddress, savedBookingCard } from "./actions"
import type { AccountOnFile } from "@/lib/booking/account-on-file"
import { useKnownFromServer } from "./use-known-from-server"

// The page's client edge: the form as the customer meets it, wired to the booking server actions. The open days come from the server as the service and address are chosen, the tapped time is held when the
// customer leaves the day step (and again on every later step), the card step is Stripe's own form, and Book on the review step makes the booking. A browser keeps one key for the whole booking: the same key
// names the hold, the card step and the booking, and a repeated press of Book answers the booking already made. A Season Pass goes the same way: each visit that is booked on a day now asks the
// server for its own open days, every tapped time is held together, and "Reserve my Season Pass" makes the sale (`bookings.createPass`). "Send to Ryan" makes a request: a service we quote and a Season
// Pass with no open day through `requests.create`, one service with no open day through `bookings.create` with no day.

/** What the calendar shows while a service's open days are still on their way: one day with one time, so the form does not read it as "no day is open". */
const LOADING: DayTimeOffer[] = [{ day: LOADING_DAY, times: [{ start: "12:00" }] }]

/** Seconds before the open days are asked for again when they could not be read: a little over a minute in all, the length of the brake on one address. */
const ASK_AGAIN = [3, 10, 20, 30]

const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)

export interface BookingClientProps {
  /** the service rows as plain data: the entries carry functions, so the browser builds them */
  services: readonly ServiceDef[]
  today: string
  stripeKey?: string
  initialService?: string
  initialZones?: number
  /** the season dates and timing numbers as the server reads them, so the form's plan and the sale's are one */
  timing?: SeasonTiming
  /** the visitor asked for the Season Pass by name (`?service=season-pass`): the pass is chosen already */
  passEntry?: boolean
  /** the private photo store is set up here: Details offers "Add photos" (off, the section is left out) */
  photosOn?: boolean
  /** the signed-in customer's own properties and details (`loadAccountOnFile`); null for any other visitor */
  account?: AccountOnFile | null
}

function LiveCard({ stripeKey, clientKey, sessionRef, email, firstName, lastName, onSaved }: { stripeKey: string; clientKey: string; sessionRef: { current: string | null }; email: string; firstName: string; lastName: string; onSaved: (card: string | null) => void }) {
  const [secret, setSecret] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const company = useCompany()
  useEffect(() => {
    let live = true
    void beginBookingCard({ clientKey, email, firstName, lastName }).then(
      (r) => {
        if (!live) return
        if (!r.ok) return setProblem(r.message)
        setProblem(null)
        sessionRef.current = r.sessionId
        setSecret(r.clientSecret)
      },
      () => {
        if (live) setProblem(`Something went wrong. ${callAtLine(company)}`)
      },
    )
    return () => {
      live = false
    }
  }, [clientKey, sessionRef, email, firstName, lastName, company])
  // Stripe says the card is saved: its brand and last four are read back from this booking's own session, so Review and Booked name the real card
  const saved = useCallback(() => {
    const sessionId = sessionRef.current
    void (sessionId ? savedBookingCard({ clientKey, sessionId }).catch(() => null) : Promise.resolve(null)).then(onSaved)
  }, [clientKey, sessionRef, onSaved])
  if (problem) return <p role="alert" data-slot="card-error" className="type-body font-semibold text-destructive">{problem}</p>
  return secret ? <StripeCard publishableKey={stripeKey} clientSecret={secret} onComplete={saved} /> : <CardLoading />
}

/** The photos picked on Details, sent under the booking's grant: each straight to the private store, then written by `bookings.addPhoto`. */
const sendPhotos = (files: readonly File[], grant: string) => sendBookingPhotos(files, grant, confirmBookingPhoto)

const never = () => () => {}

export function BookingClient({ services, today, stripeKey, initialService, initialZones, timing, passEntry, photosOn = false, account = null }: BookingClientProps) {
  // The whole catalogue as Settings holds it: the form books what is set to Book a day and asks for a quote on what is set to We quote ("Need a quote?"). A pass is paid by a card on file, so it
  // is offered only where the card step can save one.
  const sellsPass = Boolean(stripeKey)
  const catalogue = useMemo(() => bookingCatalogue(services).filter((e) => e.kind !== "pass" || sellsPass), [services, sellsPass])
  // A signed-in customer's town is known from the first render, so the form asks for the open days at once: only the browser may ask, never the server's own render.
  const inBrowser = useSyncExternalStore(never, () => true, () => false)
  const [offers, setOffers] = useState<Record<string, DayTimeOffer[]>>({})
  const asked = useRef(new Set<string>())
  // the open days asked again after a time was taken: the ones on screen stay until the new ones arrive, so the calendar never empties
  const stale = useRef(new Set<string>())
  const clientKey = useRef(newKey())
  const sessionRef = useRef<string | null>(null)
  const { known, onEmail } = useKnownFromServer({ lookUpAddress, checkEmail })

  const offersFor: OffersFor = useCallback(
    (_key, _minutes, town, from, until, ask) => {
      if (!ask || !town) return []
      const id = `${ask.pass ? "pass:" : ""}${ask.serviceKey}|${ask.zones}|${town}|${ask.street ?? ""}|${from ?? ""}|${until ?? ""}`
      if (offers[id] && !stale.current.has(id)) return offers[id]
      if (inBrowser && !asked.current.has(id)) {
        asked.current.add(id)
        // a pass visit's days are the server's own: it decides the window from the season dates Settings holds
        const load = () => (ask.pass ? loadPassOffers({ kind: ask.pass, zones: ask.zones, town, street: ask.street }) : loadOffers({ serviceKey: ask.serviceKey, zones: ask.zones, town, street: ask.street, from, until })).catch(() => null)
        // Days that could not be read are asked for again, never shown as "no day is open": that would turn a booking into a request.
        const read = async (tries = 0): Promise<void> => {
          const list = await load()
          if (list === null && tries < ASK_AGAIN.length) {
            setTimeout(() => void read(tries + 1), ASK_AGAIN[tries]! * 1000)
            return
          }
          stale.current.delete(id)
          setOffers((o) => ({ ...o, [id]: list ?? [] }))
        }
        void read()
      }
      return offers[id] ?? LOADING
    },
    [offers, inBrowser],
  )

  // Leaving the day step with a time holds it; every later step renews the hold, so a slow customer keeps it for as long as the hold may be renewed.
  const held = useRef<string | null>(null)
  const onStep = useCallback(
    (info: BookingProgress) => {
      const { pick, service, town } = info
      const street = info.address || undefined
      if (info.step === "day" || info.step === "done" || !service || !town) return
      if (service.kind === "pass") {
        // every time tapped for the pass's visits is held together, and renewed together
        const slots = Object.entries(info.passPicks).flatMap(([kind, p]) => (p.day && p.start ? [{ kind: kind as "turn-on" | "inspection" | "blowout", day: p.day, start: p.start }] : []))
        if (slots.length) void holdPassSlots({ clientKey: clientKey.current, zones: info.zones, town, street, slots })
        return
      }
      if (!pick?.day || !pick.start) return
      held.current = `${pick.day}|${pick.start}`
      void holdSlot({ clientKey: clientKey.current, serviceKey: service.serviceKeys[0] ?? service.key, zones: service.perZone ? info.zones : undefined, town, street, day: pick.day, start: pick.start })
    },
    [],
  )

  // Book, then the photos (with-photos.ts): nothing is uploaded before the booking exists, so an abandoned booking leaves no photo anywhere.
  const onBook = useCallback((request: BookRequest, photos?: readonly PickedPhoto[]) => withPhotos(photos, (has) => createBooking(request, clientKey.current, sessionRef.current, has), sendPhotos), [])
  const onRequest = useCallback((request: RequestSend, photos?: readonly PickedPhoto[]) => withPhotos(photos, (has) => createRequest(request, clientKey.current, has), sendPhotos), [])
  const onBookPass = useCallback((request: PassBookRequest, photos?: readonly PickedPhoto[]) => withPhotos(photos, (has) => createPassBooking(request, clientKey.current, sessionRef.current, has), sendPhotos), [])

  return (
    <BookingForm
      catalogue={catalogue}
      today={today}
      places={googlePlaces}
      // A repeat customer by the address alone: On file and the yard's facts from the server, the name only once the typed email is the one on file (useKnownFromServer).
      known={known}
      onEmail={onEmail}
      account={account}
      offersFor={offersFor}
      onStep={onStep}
      onBook={onBook}
      onBookPass={onBookPass}
      onRequest={onRequest}
      // a time taken before Book: the open days are asked again, so the day step shows what is open now
      onSlotTaken={() => {
        stale.current = new Set(Object.keys(offers))
        asked.current.clear()
        setOffers((o) => ({ ...o }))
      }}
      timing={timing}
      passEntry={passEntry && sellsPass ? { zones: initialZones } : undefined}
      // a service's own Book Online button: that service is chosen already and the Service step is not asked (the form checks it is one it books today)
      serviceEntry={Boolean(initialService)}
      photosOff={!photosOn}
      initial={{ ...(initialService ? { service: initialService } : {}), ...(initialZones ? { fields: { zones: initialZones } } : {}) }}
      cardSlot={({ email, firstName, lastName, onSaved }) =>
        stripeKey ? <LiveCard stripeKey={stripeKey} clientKey={clientKey.current} sessionRef={sessionRef} email={email} firstName={firstName} lastName={lastName} onSaved={onSaved} /> : <></>
      }
    />
  )
}
