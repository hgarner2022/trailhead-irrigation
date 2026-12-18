import { z } from "zod"
import { Day, Id } from "../shared"

// The booking as a caller states it: what was chosen and who is booking, not the form's screen state. The booking form, the office and (later) an agent send this same shape.

export const BookingProperty = z.object({
  address: z.string().trim().min(3).max(200).describe("The street line, e.g. `480 Briggs St`."),
  zip: z.string().regex(/^\d{5}$/, "Five digits").describe("The ZIP code decides whether Trailhead serves the yard and which town it is in."),
  city: z.string().max(80).optional().describe("The city as typed or suggested; only used to say it disagrees with the ZIP."),
})

export const BookingContact = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.email(),
  phone: z.string().min(7).max(30),
})

export const BookingCard = z.discriminatedUnion("choice", [
  z.object({ choice: z.literal("none").describe("\"Not now\": a one-off may book with no card; none is kept and nothing is charged.") }),
  z.object({ choice: z.literal("saved"), setupSessionId: z.string().min(1).max(200).describe("The finished Stripe setup session the card step made (`bookings.cardSession`); it saves the card and charges nothing.") }),
])

export const bookingCreateInput = z.object({
  clientKey: z.string().min(8).max(64).describe("The booking's own name, made by the caller and kept for the whole booking: the same key as the slot hold, and a repeat call with it answers the booking already made."),
  service: z.string().min(1).max(60).describe("A service key (`services.list`), e.g. `turn-on-8`; the band for the zone count is picked from the same kind."),
  zones: z.number().int().min(1).max(16).optional().describe("The zone count, for a service priced by zone."),
  property: BookingProperty,
  day: Day.optional().describe("The day chosen. Leave `day` and `start` out when no day is open: the booking then lands as a request for the office to answer. A service that is quoted (not booked online) lands as a request whatever is sent."),
  start: z.string().regex(/^\d{2}:\d{2}$/).optional().describe("HH:MM, Mountain: one of the open start times for that day (`schedule.slots`). The time is saved as chosen by the customer."),
  contact: BookingContact,
  reach: z.enum(["text", "email", "both"]).default("both").describe("How the customer wants to be reached about this booking."),
  mustBeHome: z.boolean().optional().describe("Someone needs to be home for the visit."),
  controller: z.string().trim().max(80).optional().describe("The controller brand, when the service asks."),
  note: z.string().trim().max(1000).optional().describe("What the customer wants Ryan to know. Staff read it; the customer's account never shows it."),
  card: BookingCard.default({ choice: "none" }),
  consent: z.object({
    termsAccepted: z.literal(true),
    termsVersion: z.string().max(40).optional(),
    marketingEmail: z.boolean().default(false).describe("Tips and offers by email: the one-off booking's terms line says they come with the booking."),
  }),
})
export type BookingCreateInput = z.infer<typeof bookingCreateInput>

const bookedOutput = z.object({
  id: Id.describe("The job's id."),
  jobId: Id,
  visitId: Id,
  status: z.literal("booked"),
  service: z.object({ key: z.string(), name: z.string() }),
  zones: z.number().int().nullable(),
  day: Day,
  start: z.string().describe("HH:MM, Mountain: the exact time."),
  address: z.object({ line1: z.string(), town: z.string() }),
  price: z.number().nullable().describe("Whole dollars; null when the visit is priced at the visit."),
  card: z.object({ brand: z.string().nullable(), last4: z.string() }).nullable().describe("The card this booking saved; null when none was."),
  reach: z.enum(["text", "email", "both"]),
})
/** A quoted service, or a day that is not open, lands as a request: held outside Customers and Jobs until a person acts. Nothing is sent to the person. */
const requestedOutput = z.object({
  status: z.literal("requested"),
  requestId: Id,
  service: z.object({ key: z.string(), name: z.string() }),
})
export const bookingCreateOutput = z.discriminatedUnion("status", [bookedOutput, requestedOutput])
export type BookingCreateOutput = z.infer<typeof bookingCreateOutput>
export type BookedOutput = z.infer<typeof bookedOutput>

export const bookingCardSessionInput = z.object({
  clientKey: z.string().min(8).max(64),
  contact: z.object({ email: z.email(), firstName: z.string().trim().min(1).max(80), lastName: z.string().trim().max(80).optional() }),
})
export const bookingCardSessionOutput = z.object({ sessionId: z.string(), clientSecret: z.string() })

/** `bookings.cardSaved`: the booking's own finished setup session, read back so the form can name the card it saved before Book is pressed. */
export const bookingCardSavedInput = z.object({ clientKey: z.string().min(8).max(64), setupSessionId: z.string().min(1).max(200) })
export const bookingCardSavedOutput = z.object({ brand: z.string().nullable(), last4: z.string() })
