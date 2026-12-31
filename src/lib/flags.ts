// Feature flags for the app. Each reads process.env when called, never at
// module scope, so a test or a deploy can change it without a rebuild of this file.
// Both go on in production last (wiring plan, decision 16).

/** SEASON_PASS_CHECKOUT=on opens /season-pass/checkout. */
export function checkoutEnabled(): boolean {
  return process.env.SEASON_PASS_CHECKOUT === "on"
}

/** APP_BOOKING=on swaps the Jobber iframe at /book for the app's own form. */
export function bookingEnabled(): boolean {
  return process.env.APP_BOOKING === "on"
}

/**
 * APP_BOOKING_FORM=on opens the new booking form at /booking (the page is not-found otherwise). Off by default, and nothing on the website links to it:
 * the website's Book Online still goes to /book, the Jobber embed. Read per request.
 */
export function bookingFormEnabled(): boolean {
  return process.env.APP_BOOKING_FORM === "on"
}

/**
 * APP_PUBLIC_API=on opens the public endpoint for agents (/api/public/*): the booking form's own calls as a small MCP server and a matching REST subset. Off by default
 * and not-found otherwise; nothing on the website links to it. Its booking calls also need APP_BOOKING_FORM. Read per request.
 */
export function publicApiEnabled(): boolean {
  return process.env.APP_PUBLIC_API === "on"
}

/**
 * APP_BOOKING_LINKS=on points the website's Book Online buttons at the new booking form (/booking) by where the customer started: a service page's
 * button opens that service, the Season Pass page's opens the pass with the zones chosen, every other Book Online opens the list. It counts only
 * while APP_BOOKING_FORM is on too, so a button never leads to a not-found page. Off by default: every button goes where it always has (/book, the
 * Jobber embed, or /contact). Read when a marketing page is built or revalidated (the pages stay static), so a change needs a redeploy.
 * The customer account and the emails follow it too, read per request and per send (src/lib/booking/server/book-links.ts).
 * The links themselves are `bookLink` (src/lib/booking-links.ts).
 */
export function bookingLinksEnabled(): boolean {
  return process.env.APP_BOOKING_LINKS === "on" && bookingFormEnabled()
}

/**
 * APP_JEV=on lets Jev, the scheduling helper, choose the Recommended time among the times our own rules already found open (docs/JEV.md). Off by default, and then nothing
 * asks Jev and no model is called. It also needs a way to sign in to Vercel AI Gateway (`jevAvailable`, src/lib/jev/door.ts). Read per request.
 */
export function jevEnabled(): boolean {
  return jevMode() !== "off"
}

/**
 * Jev's three positions (docs/JEV.md): `on` shows its choice to the office; `shadow` asks it and logs what it would have chosen (`jev_suggestion`) and shows nothing, so the screens are
 * exactly as they are with it off; anything else is `off`.
 */
export function jevMode(): "off" | "shadow" | "on" {
  const value = process.env.APP_JEV
  return value === "on" || value === "shadow" ? value : "off"
}
