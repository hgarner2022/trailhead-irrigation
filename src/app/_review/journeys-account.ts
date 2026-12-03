import type { Journey } from "./review-steps"

// Journeys 4 to 9 of "The customer's journeys" (Start here, and Journeys / Customer journeys): the account, a visit's life, paying, a quote, the Preference request, and what the customer
// sees when something is empty or breaks. Notes mark what the customer journeys audit found on that screen (docs/audit/2026-11-30/customer-journeys.md), Fixed or Open.

export const ACCOUNT_JOURNEYS: Journey[] = [
  {
    title: "4. Signs in and sees Home",
    doing: "Signs in from the email link. Home changes with what the customer has.",
    steps: [
      { id: "customer-walkthrough-clickable--sign-in-screen", label: "Sign in", look: "Enter an email. A sign-in link is sent." },
      { id: "screens-account-home-nothing-booked--new-customer-phone", label: "Home: nothing booked", look: "Offers the services in season, then the Season Pass." },
      { id: "screens-account--home-asking-phone", label: "Home: a visit is coming", look: "The next visit and the Season Pass card." },
      { id: "screens-account-home-nothing-booked--unpaid-invoice-phone", label: "Home: an invoice is waiting", look: "The invoice and Pay now come first." },
      { id: "screens-account--home-inside-cutoff-phone", label: "Home: visit is tomorrow", look: "Text Ryan and Call Ryan replace Pick another day." },
      { id: "screens-account-season-pass-purchase--home-april-phone", label: "Home: just bought a pass", look: "The pass card and its visits." },
    ],
  },
  {
    title: "5. A visit's life",
    doing: "One visit from the day being set to the receipt: pick another day, cancel, the day before, on my way, done, photos.",
    steps: [
      { id: "messages-booking-and-visits--day-set", label: "The texts and emails", look: "Day set, moved, day before, on my way, canceled.", note: { state: "Fixed", text: "Scheduled about two weeks before, a customer could get Day set and Two weeks out within days of each other; Two weeks out is now left out when Day set or Day moved went out less than seven days before it. Day before is unchanged." } },
      { id: "screens-account--visit-booked-phone", label: "The visit page", look: "Pick another day, Cancel visit, Add to calendar.", note: { state: "Fixed", text: "We'll text you the time the day before was said to email-only customers too; every line that promises a later message now names the customer's channel (text, email, or send where the screen cannot know it yet)." } },
      { id: "blocks-reschedulesheet--open-phone", label: "Pick another day and time", look: "A calendar and its times. The soonest day is chosen; no time is." },
      { id: "customer-walkthrough-clickable--walkthrough", label: "Click through it", look: "Home, a visit, Pick another day, Cancel." },
      { id: "screens-account--visit-canceled-phone", label: "A canceled visit", look: "Says canceled, with a line to text Ryan to add it back.", note: { state: "Fixed", text: "The Season Pass tab had its own Cancel a visit with other words and no reason box; each visit's line now opens this same sheet. The office's Cancel a visit in Change the pass has the same words and a Reason box, with no 24-hour cut-off for staff." } },
      { id: "screens-account--visit-window-told-phone", label: "After the day-before text", look: "The time, who is coming, Text Ryan." },
      { id: "screens-account--visit-invoice-out-phone", label: "A visit with an invoice", look: "The invoice on top, with Pay now.", note: { state: "Fixed", text: "The invoice is said once, in its banner; the Money item no longer repeats it." } },
      { id: "screens-account--receipt-with-report-phone", label: "The receipt", look: "The amount, what we did, and photos.", note: { state: "Fixed", text: "Line prices print with a thousands separator ($1,200)." } },
    ],
  },
  {
    title: "6. Pays an invoice",
    doing: "From the invoice text or email to the pay page, Stripe's card page, Paid and the receipt.",
    steps: [
      { id: "customer-walkthrough-clickable--walkthrough", label: "Paying", look: "Step 9, Pay an invoice: opens on the invoice text (or email) with its one pay link, then the pay page with what we did, Stripe's card page drawn, the processing moment and Paid. The Prototype only box under the step text switches to a card on file for a one-tap pay. Step 10 is the receipt." },
      { id: "screens-pay-how-an-invoice-is-paid--stripe-card-phone", label: "Stripe's card page", look: "Card number, expiry and CVC drawn in Stripe's look, the unticked box Save my payment method for future use, and the Pay button; nothing is entered or charged." },
      { id: "screens-pay-how-an-invoice-is-paid--saved-card-phone", label: "Paying with the card on file", look: "Pay with Visa ending 4242 is one tap, and Use a different card opens the card page." },
      { id: "screens-pay-how-an-invoice-is-paid--paid-phone", label: "Paid", look: "Thank you, your payment went through, with the receipt and the way into the account.", note: { state: "Fixed", text: "The line said by email though receipts also go by text; it says Your receipt is on its way, and it is in your Trailhead account." } },
      { id: "screens-pay--phone-paid", label: "The pay link opened again", look: "Paid with its day, and View the receipt.", note: { state: "Fixed", text: "View the receipt went to the visits list from the thank-you page and to Stripe's receipt from here; every View the receipt now opens our receipt page, with the card receipt inside it." } },
      { id: "messages-billing--invoice", label: "Billing", look: "The invoice puts the amount and the due day in one block above the Pay button; the receipt comes for card, check, Venmo and cash, each with what we did, and the refund is a prototype.", note: { state: "Fixed", text: "The live invoice email's preheader no longer says job." } },
    ],
  },
]
