// The generic email for a text with no email twin of its own (on my way, the office's free text). Used while texts are paused:
// the text's own words are the email's one paragraph and its first sentence is the subject, so nothing is dropped.
import { customerDoc, paragraph } from "./layout"
import type { RenderedEmail } from "./types"
import { withoutOpening } from "@/sms/opening"

export interface PlainData {
  origin: string
  firstName: string
  /** the text exactly as it would have gone, "Hello from Trailhead Lawn & Irrigation. ..." and all, without the opt-out line */
  plainBody: string
}

/** CP 9 (inventory section 3): no word about a vendor process, only the fact. */
const WHY = "You are getting this by email instead of a text."

/** The first sentence of a text without its opening, for a subject line (80 characters at most). */
export function subjectOf(body: string): string {
  const words = withoutOpening(body).replace(/\s+/g, " ").trim()
  const first = words.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? words
  const bare = first.replace(/[.!?]+$/, "")
  return (bare.length > 80 ? `${bare.slice(0, 77).trimEnd()}...` : bare) || "A message from Trailhead"
}

export function plainEmail(d: PlainData): RenderedEmail {
  const words = d.plainBody.trim()
  const subject = subjectOf(words)
  const out = customerDoc({ ...d, accountUrl: `${d.origin}/account` }, { preheader: subject, title: subject, parts: [paragraph(words)], why: WHY })
  return { subject, ...out }
}
