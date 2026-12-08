import type { StepKey } from "./routes"

// What the step column says about each step of the customer walkthrough: one plain sentence to you, who you are (Andrea Dalton, a customer), what you
// are looking at and what to tap. Never "she" or "he" (Hannah, Nov 19 2026).

export const STEP_COPY: Record<StepKey, { line: string }> = {
  signin: { line: "You are Andrea Dalton. Enter your email to get a sign-in link." },
  empty: { line: "This is Home for a customer with nothing booked yet. It shows what Ryan offers. Tap Book a visit." },
  book: { line: "You are signed in, so we know your address, yard and card. Pick a service, then a day and time, and confirm." },
  again: { line: "Book again. Type the same street and it says On file." },
  texts: { line: "You just booked. This is the text you get the moment the day is booked. Tap the link in it, or switch to Mail." },
  account: { line: "This is your Trailhead account: your next visit, an invoice to pay and your Season Pass. Tap anything." },
  list: { line: "These are all your visits, coming up and past. Tap one." },
  visits: { line: "This is a visit of yours. Tap Pick another day and time, choose both, then confirm." },
  pay: { line: "Ryan sent you an invoice. It comes by text or email, not in your account. Tap the link, then Pay by card. Then View the receipt." },
  receipts: { line: "You paid. This is the receipt you get: a text, an email and a page. Tap a chip to see another way of paying." },
  buypass: { line: "Buy a Season Pass. Pick Season Pass on the Service step." },
  pass: { line: "This is your Season Pass." },
  details: { line: "These are your details: your phone, your yard notes and how we reach you. Change anything." },
  quote: { line: "Ryan sent you a quote by text. Tap the link, then Approve or Decline." },
  oldlink: { line: "A link from an old text no longer opens. This is what you see." },
}
