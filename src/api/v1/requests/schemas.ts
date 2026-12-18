import { z } from "zod"
import { Id, Iso } from "../shared"

export const REQUEST_SOURCES = ["booking-quote", "contact-form"] as const
export const ARCHIVE_REASONS = ["spam", "question-answered", "not-a-fit", "duplicate", "no-answer"] as const
export const ArchiveReason = z.enum(ARCHIVE_REASONS).describe("Why it was archived: spam, question-answered, not-a-fit, duplicate or no-answer.")

/** What a request is made from. The same shape is sent by the website's contact form, the booking form's quote path and an agent. */
export const requestCreateInput = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().max(80).optional(),
  phone: z.string().trim().min(7).max(30).optional(),
  email: z.email().optional(),
  contact: z.enum(["text", "email", "both"]).default("both").describe("How the person asked to be reached."),
  street: z.string().trim().max(200).optional().describe("The address as typed."),
  town: z.string().trim().max(80).optional(),
  zip: z.string().regex(/^\d{5}$/, "Five digits").optional(),
  serviceKey: z.string().min(1).max(60).optional().describe("A catalogue service (`services.list`); its name is kept on the request."),
  serviceName: z.string().trim().max(120).optional().describe("The service as the person named it, when it is not one of the catalogue's."),
  words: z.string().trim().max(2000).optional().describe("What they wrote, kept exactly."),
  source: z.enum(REQUEST_SOURCES),
  clientKey: z.string().min(8).max(64).optional().describe("The booking form's own key for the booking it came from: a repeat call with it answers the request already made (the same key space as `bookings.create`)."),
})
export type RequestCreateInput = z.infer<typeof requestCreateInput>

export const RequestOut = z.object({
  id: Id,
  firstName: z.string(),
  lastName: z.string().nullable(),
  phone: z.string().nullable().describe("Only for a key or person that may write."),
  email: z.string().nullable().describe("Only for a key or person that may write."),
  contact: z.enum(["text", "email", "both"]),
  street: z.string().nullable(),
  town: z.string().nullable(),
  zip: z.string().nullable(),
  serviceKey: z.string().nullable(),
  serviceName: z.string().nullable(),
  words: z.string().nullable(),
  source: z.enum(REQUEST_SOURCES),
  receivedAt: Iso,
  state: z.enum(["new", "seen", "archived"]).describe("Read from the facts: archived wins, then seen."),
  archiveReason: ArchiveReason.nullable(),
  becameQuoteId: Id.nullable(),
  becameJobId: Id.nullable(),
  customerId: Id.nullable().describe("The customer made when a quote was started from it."),
})
export type RequestOutType = z.infer<typeof RequestOut>

/** What a caller who may not read a request gets back from creating one: nothing of what is stored. */
export const requestCreated = z.object({ id: Id, received: z.literal(true) })
