// The customer's channel in a sentence (docs/UX_WRITING.md, "Sent" and "We sent you…": a screen never says "text" to a customer reached by email). One place for the lines that promise
// a message later: the booking form asks the channel (text, email or both, `ContactPreference`); everywhere else the channel is the one the day messages really take, a text to the
// mobile and else an email (`messageChannel` in `src/lib/messaging/queue.ts`). Where the screen cannot know it yet (a step before the contact details) the line says "send".
// Pure: no React, safe for a server module.

import { whoIsComingFirst } from "@/emails/format"

export type ContactChannel = "text" | "email" | "both"

/** "text", "email" or "text and email": the booking form's own words for the choice. */
export const channelWords = (c: ContactChannel) => (c === "text" ? "text" : c === "email" ? "email" : "text and email")

/** The channel the day messages take for a customer: a mobile gets texts, else an email; null when there is neither. */
export const channelOf = (c: { phone?: string | null; email?: string | null }): ContactChannel | null => (c.phone ? "text" : c.email ? "email" : null)

/** A visit with a day and no time yet: "We'll text you the time the day before." by the customer's channel. */
export const timeLaterLine = (c?: ContactChannel | null) => `We'll ${c ? channelWords(c) : "send"} you the time the day before.`

/** A visit with no day yet that Ryan sets: "We'll text you when Ryan has one." by the customer's channel. */
export const dayLaterLine = (c?: ContactChannel | null) => (c ? `We'll ${channelWords(c)} you when Ryan has one.` : "We'll send you the day when Ryan has one.")

/**
 * A visit with no open day to offer: "The Trailhead crew sets the day and we text it to you." by the customer's channel (the owner, Dec 26 2026: the crew, never a typed "Ryan",
 * on screens and in emails). `who` is only for the quote-approved TEXT, which keeps its shipped words until the owner rewords the texts.
 */
export const ryanSetsDayLine = (c?: ContactChannel | null, who: string = whoIsComingFirst({})) => `${who} sets the day and we ${c ? channelWords(c) : "send"} it to you.`

/** Where a receipt goes: "We send your receipt by email." by the customer's channel. */
export const receiptLine = (c: ContactChannel) => `We send your receipt by ${channelWords(c)}.`

/** What was sent, past tense, for a confirmation to staff: "Texted Amy." / "Emailed Amy." / "Texted and emailed Amy."; empty when nothing went. */
export const sentLine = (c: ContactChannel | null, firstName: string) => (c ? `${c === "text" ? "Texted" : c === "email" ? "Emailed" : "Texted and emailed"} ${firstName}.` : "")
