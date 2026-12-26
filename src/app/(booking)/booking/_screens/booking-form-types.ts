import type { SeasonPassSettings } from "@/lib/admin/types"
import type { ContactChannel } from "@/components/blocks/ContactPreference"
import type { PickedPhoto } from "@/components/blocks/PhotoPicker"
import type { DayTimePick } from "@/lib/booking/day-time"
import type { ServiceEntry } from "@/lib/booking/services"
import type { TimingPreference } from "@/lib/admin/types"
import type { GivenConsent } from "@/lib/consent/given"
import type { KnownProperty } from "@/lib/booking/known-address"
import type { AccountOnFile } from "@/lib/booking/account-on-file"
import type { SignedIn } from "@/lib/booking/signed-in"
import type { PlanKind } from "@/lib/booking/pass-visits"
import type { PlaceProvider, PlaceSuggestion } from "@/lib/places"
import type { CheckoutState } from "@/app/(checkout)/season-pass/checkout/_screens/checkout-state"
import type { CardChoice, Extras, FormStep } from "./booking-form-model"
import type { ReactNode } from "react"
import type { OffersFor } from "./booking-groups"
import type { SeasonTiming } from "@/lib/settings/season-windows"
import type { PurchaseDetails } from "@/lib/analytics"

// The booking form's public shapes: what it tells its host when a day is booked (`Booked`), what it reports on every step (`BookingProgress`) and the props a story or the walkthrough gives it.

/** One visit of a Season Pass as bought: a visit that is open now has its exact day and time, any other has the timing preference the customer chose. */
export interface BookedPassVisit {
  kind: PlanKind
  day: string | null
  start: string | null
  preference: TimingPreference | null
}

/** What a Season Pass bought in the form holds, told once when it is reserved: the walkthrough shows it on Home, in Your visits and on the Season Pass tab afterwards. */
export interface BookedPassSummary {
  season: number
  zones: number
  street: string
  town: string
  firstName: string
  email: string
  phone: string
  channel: ContactChannel
  /** "Visa ending 4242" or "No card" */
  card: string
  visits: BookedPassVisit[]
}

export interface Booked {
  service: string
  /** the zone count the booking was priced at, when the service has zones */
  zones?: number
  day: string
  start: string
  street: string
  town: string
  firstName: string
  email: string
  phone: string
  channel: ContactChannel
  photos: number
  /** a one-off booking is the opt-in for tips and offers by email (Hannah, Nov 25 2026: "we get this by booking"); false for a Season Pass, whose terms line has no marketing (Nov 30 2026); recorded in `consent` */
  marketing: boolean
  /** "Visa ending 4242" or "No card" */
  card: string
  /** the address is a property Trailhead already holds: the booking links to that customer and property */
  onFile: boolean
  /** the address is on file but the email typed is not the one on file: it still books, as the same property, and the office is told ("Email differs from the one on file") */
  emailDiffers: boolean
  /** what pressing Continue on the contact step gave, recorded then and appended to the customer's consent history, in the one shape the checkout records too (`givenConsent`): agreement to the terms (version and time), tips and offers by email given by a one-off booking and never by a Season Pass, marketing texts never. Source "booking" (shown as "booking form"). */
  consent: GivenConsent
}

/** What a request for a quote holds when "Send to Ryan" is pressed: the person's own words, photos and address (docs/plans/2026-11-20-requests-and-quotes-research.md, 4.3). It becomes a request in the admin, held outside Customers until Ryan accepts it. */
export interface Requested {
  serviceKey: string
  serviceName: string
  firstName: string
  lastName: string
  phone: string
  email: string
  channel: ContactChannel
  street: string
  town: string
  /** "Tell Ryan about it" */
  words: string
  photos: PickedPhoto[]
}

/** What the live form hands its host when Book is pressed on the review step: the answers as plain values, not screen state; the host turns them into the `bookings.create` call. */
export interface BookRequest {
  serviceKey: string
  zones: number | undefined
  street: string
  zip: string
  city: string
  /** the day and exact start picked; both left out when no day was open, and the booking then lands as a request for the office (`bookings.create`) */
  day?: string
  start?: string
  firstName: string
  lastName: string
  email: string
  phone: string
  channel: ContactChannel
  /** someone needs to be home */
  mustBeHome: boolean
  controller: string
  /** the note for the crew */
  note: string
  /** the card choice the customer made: saved on the card step, or "Not now" */
  card: "saved" | "skipped" | "file" | null
  consent: GivenConsent
}

/**
 * What the live form hands its host when "Reserve my Season Pass" is pressed: the yard, the add-on, and each visit as the customer left it (`BookedPassVisit`: the day and exact time picked for a
 * visit that is open now, the timing preference for any other), with next spring's turn-on preference when the pass asked it (`renewal`). The host turns it into the `bookings.createPass` call;
 * the server decides again which visits the pass holds.
 */
export interface PassBookRequest {
  zones: number
  inspection: boolean
  street: string
  zip: string
  city: string
  visits: BookedPassVisit[]
  renewal: { kind: PlanKind; preference: TimingPreference }[]
  firstName: string
  lastName: string
  email: string
  phone: string
  channel: ContactChannel
  mustBeHome: boolean
  controller: string
  note: string
  card: "saved" | "skipped" | "file" | null
}

/**
 * What the live form hands its host when "Send to Ryan" is pressed on a request the host cannot send as a booking: a service we quote (sent from the contact step) or a Season Pass with no open day
 * (sent from the review step). The host makes it one request (`requests.create`): no customer, no job, nothing on the schedule.
 */
export interface RequestSend {
  /** the backend service key (a service we quote); absent for a Season Pass, which is named instead */
  serviceKey?: string
  serviceName: string
  street: string
  zip: string
  city: string
  firstName: string
  lastName: string
  email: string
  phone: string
  channel: ContactChannel
  /** what the customer wrote: the Details note, and for no open day what would suit them */
  words: string
}

/** The host's answer: booked, or the sentence to show on the review step. */
export type BookResult =
  | {
      ok: true
      /** the server's answer to a booking with photos: the short-lived upload grant for the visit (or request) it made; the host sends the photos with it */
      photoGrant?: string
      /** the host's answer to the form: how many of the picked photos were kept, for "You added 2 photos." (all of them when left out) */
      photos?: number
      /** the card the booking kept on the customer, "Visa ending 4242"; null when it kept none (Not now, or the card on file stays) */
      card?: string | null
      /** each visit booked on a day and a time: its kind, who is coming as the messages may say it (null until the day-before message is sent, so never at booking) and its calendar links */
      visits?: BookedVisitFacts[]
      /** a Season Pass: what `season_pass_purchase` carries (the pass number, zones, the season total, the inspection), measured once from the Booked screen */
      purchase?: PurchaseDetails
    }
  | {
      ok: false
      message: string
      /** the time was taken by someone else between the pick and Book: the form goes back to the day step with fresh offers and this sentence */
      problem?: "slot-taken"
    }

/** A visit the booking made, as the Booked screen shows it. */
export interface BookedVisitFacts {
  kind: string
  who: string | null
  calendar: { googleHref: string; icsHref: string }
}

export interface BookingProgress {
  step: FormStep
  steps: FormStep[]
  quote: boolean
  service: ServiceEntry | null
  address: string
  town: string | null
  zones: number
  firstName: string
  email: string
  pick: DayTimePick | undefined
  /** a Season Pass: the day and time held for each visit that is booked on a day now, by visit kind; empty for any other service */
  passPicks: Record<string, DayTimePick>
}

export interface BookingFormProps {
  /** the booking catalogue Settings holds: every service with its Online value (Book a day, We quote, Off); the form derives both of its lists from it. The backend's rows by default. */
  catalogue?: readonly ServiceEntry[]
  today?: string
  /** Settings › Services › Season Pass timing (`settings.seasonPass`): the pass's exact-day rule and the turn-on's recommended span; absent reads the defaults. The season windows come from the catalogue's own bookable dates. */
  seasonPass?: Partial<SeasonPassSettings> | null
  /** open on a step with earlier answers filled in; stories use it */
  initial?: { step?: FormStep; service?: string; quote?: boolean; fields?: Partial<CheckoutState>; picks?: Record<string, DayTimePick>; prefs?: Record<string, TimingPreference>; upsellFrom?: string; other?: boolean; termsAt?: string; when?: string; channel?: ContactChannel; photos?: PickedPhoto[]; extras?: Partial<Extras>; card?: CardChoice; attempted?: boolean; leaving?: boolean }
  /** the open days for a visit, from `from` (the first day it may be offered: tomorrow, or the day its window opens) to `until` (the day its window closes); the fixture days by default, `[]` for a full calendar */
  offersFor?: OffersFor
  /** the property Trailhead already holds for a picked address, found by its normalized street and ZIP; the stand-in knows one, the live form asks the server. Nothing personal comes back from it. */
  known?: (place: PlaceSuggestion) => KnownProperty | null
  /** a signed-in customer (`signedInFrom`): the form starts at Service and never asks for what the account holds; null or absent is the public form */
  signedIn?: SignedIn | null
  /** the live form: the visitor is a signed-in customer (`loadAccountOnFile`): the Address step offers their properties, the first chosen, and the contact step starts with their own details; null for anyone else */
  account?: AccountOnFile | null
  /** the customer came from the website's Season Pass button (the calculator or the page): the pass is chosen already, so the Service step is skipped, and the zones are the calculator's (`?zones=`) when given */
  passEntry?: { zones?: number }
  /** the customer came from one service's own Book Online button (`/booking?service=spring-turn-on`): `initial.service` is chosen already, so the Service step is skipped (Hannah, Dec 26 2026), for a service we quote too (the request names it on Details); a service the form does not offer today still opens the list */
  serviceEntry?: boolean
  /** Storybook only: prototype helpers (the note that the card form is drawn, "Add 2 sample photos"). Off in the customer screen. */
  prototype?: boolean
  places?: PlaceProvider
  /** told once when a day is booked */
  onBooked?: (booked: Booked) => void
  /** told once when a Season Pass is reserved, with each visit's day and time or preference */
  onPassBooked?: (pass: BookedPassSummary) => void
  /** told once when a request for a quote is sent: the walkthrough passes it on to Requests in the admin */
  onRequested?: (request: Requested) => void
  /** the account link on the last screen */
  onOpenAccount?: () => void
  /** told on every step change with where the form is; the clickable flow story reads it */
  onStep?: (info: BookingProgress) => void
  /** the live form: makes the booking when Book is pressed on the review step, and answers whether it went through; a refusal stays on the review step with its sentence. Absent in Storybook, where nothing is saved. */
  onBook?: (request: BookRequest, photos?: readonly PickedPhoto[]) => Promise<BookResult>
  /** the live form: sends a request ("Send to Ryan") the booking call cannot carry, a service we quote or a Season Pass with no open day; a refusal stays on the step with its sentence. Absent with `onBook`, the form offers no request. */
  onRequest?: (request: RequestSend, photos?: readonly PickedPhoto[]) => Promise<BookResult>
  /** the live form: buys the Season Pass when "Reserve my Season Pass" is pressed on the review step; a refusal stays there with its sentence. Absent, a pass has no write (the stories save nothing). */
  onBookPass?: (request: PassBookRequest, photos?: readonly PickedPhoto[]) => Promise<BookResult>
  /** the live form: the season dates and timing numbers as the server reads them (`loadSeasonTiming`), so the form and the sale hold one rule; absent, the form reads them from the catalogue and `seasonPass` */
  timing?: SeasonTiming
  /** the live form: Stripe's card form for the card step, given what the host needs to make the session; absent in Storybook, where the card form is drawn */
  cardSlot?: (a: { email: string; firstName: string; lastName: string; onSaved: (card?: string | null) => void }) => ReactNode
  /** the live form: the time picked was taken before Book; the host forgets the open days it has, so the day step asks again */
  onSlotTaken?: () => void
  /** no "Add photos" on the form: the live form while the photo store is not set up (the photos are sent after the booking is made, through the grant it answers) */
  photosOff?: boolean
  /** the live form: told the email as it is typed, so the host can ask the server whether it is the one on file for a known address (`bookings.knownEmail`) and answer through `known` */
  onEmail?: (email: string) => void
}

