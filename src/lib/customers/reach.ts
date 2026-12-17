// How a customer is reached, as the office's screens say it. The stored answer is `customer.contact_by` (the booking form's "How should we reach
// you?", or the office on the customer's page); a customer who was never asked has none and is reached as before: by text to a mobile, else by email.
// Pure. The rule the messages themselves go by is `messageChannel` (src/lib/messaging/queue.ts); these two only say it on a screen.

export type ContactBy = "text" | "email" | "both"

interface Reached {
  phone?: string | null
  email?: string | null
  contactBy?: ContactBy | null
}

/** The channel a confirmation names for this customer ("texted" or "emailed"): email when they asked for email and have one, else text to a mobile, else email. */
export function reachChannel(c: Reached): "text" | "email" {
  if (c.contactBy === "email" && c.email) return "email"
  return c.phone ? "text" : "email"
}

/** What the Contact by select shows: the stored answer, else what happens today (both when there is a mobile and an email, else the one there is). */
export function contactByOf(c: Reached): ContactBy {
  if (c.contactBy) return c.contactBy
  if (c.phone && c.email) return "both"
  return c.phone ? "text" : "email"
}
