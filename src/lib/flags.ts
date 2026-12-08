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
