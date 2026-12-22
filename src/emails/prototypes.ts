// PROTOTYPE message: the one that does not exist in the app yet (the tips email), built on the one live frame (src/emails/layout.ts) so it looks exactly like the
// live emails. Nothing sends it and `render.ts` does not list it; whoever wires it adds a line to `EMAIL_TEMPLATES`, a queue site and a kind (inventory section 7,
// step 4). The refund receipt was wired Dec 17 2026 and lives in account-messages.ts (`refundEmail`, kind `refund`).
import { BOOK_LINKS_OFF, bookLink } from "@/lib/booking-links"
import { button, customerDoc, paragraph } from "./layout"
import type { RenderedEmail } from "./types"

export interface TipsData {
  origin: string
  firstName: string
  accountUrl: string
  unsubscribeUrl: string
  /** the path of Book Online, as on `Base` */
  bookPath?: string
}

/** The tips email: the layout of a marketing message. The tip itself is Ryan's to write, so the words here are marked placeholders, never real advice. */
export function tipsEmail(d: TipsData): RenderedEmail {
  const out = customerDoc(d, {
    preheader: "[Preheader: one line that adds to the subject]",
    title: "[Tip headline goes here]",
    lead: "[One or two sentences from Ryan go here.]",
    parts: [paragraph("[The tip, in Ryan's words, goes here.]"), button(`${d.origin}${d.bookPath ?? bookLink(BOOK_LINKS_OFF)}`, "Book Online")],
    why: "You are getting this because you chose marketing emails.",
    unsubscribeUrl: d.unsubscribeUrl,
  })
  return { subject: "[Subject: the tip, in a few words]", ...out }
}
