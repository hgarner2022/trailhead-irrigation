import type { Journey } from "./review-steps"

// Journeys 4 to 9 of "The customer's journeys" (Start here, and Journeys / Customer journeys): the account, a visit's life, paying, a quote, the Preference request, and what the customer
// sees when something is empty or breaks. Notes mark what the customer journeys audit found on that screen (docs/audit/2026-11-30/customer-journeys.md), Fixed or Open.

export const ACCOUNT_JOURNEYS: Journey[] = [
  {
    title: "4. First login, and every Home state",
    doing: "Signing in from the link, then Home with nothing booked (advertising the services in season), a visit ahead, a timing asked, an invoice, a new pass, a canceled pass and inside 24 hours.",
    steps: [
      { id: "customer-walkthrough-clickable--sign-in-screen", label: "Sign in", look: "The live sign-in card in the phone; the four buttons over it draw the form, the link sent, an email we do not have and a link that was not sent." },
      { id: "screens-account-home-nothing-booked--nothing-on-offer-phone", label: "Customer Home, nothing on offer", look: "The trail drawing, the line Nothing booked right now and one Book Online button; it shows only when every service is off, because Home otherwise advertises (the next six screens)." },
      { id: "screens-account-home-nothing-booked--new-customer-phone", label: "A new customer in April", look: "Spring turn-on and Sprinkler repair as two whole-card links, Book Online under them, then the Season Pass card with an outline button." },
      { id: "screens-account-home-nothing-booked--new-customer-laptop", label: "The same on a laptop", look: "The two offers side by side over Book Online, and the Season Pass card at the page's width under them." },
      { id: "screens-account-home-nothing-booked--returning-one-off-phone", label: "A returning one-off customer in October", look: "The fall blowout in its season, then repair, then the Season Pass." },
      { id: "screens-account-home-nothing-booked--pass-holder-all-done-laptop", label: "A Season Pass holder, both visits done", look: "Repair alone beside the pass card: no blowout, no Season Pass sale and no reserve-next-season card, because the pass renews by itself." },
      { id: "screens-account-home-nothing-booked--off-season-phone", label: "Off season, January", look: "Repair alone, then the Season Pass." },
      { id: "screens-account-home-nothing-booked--unpaid-invoice-phone", label: "With an unpaid invoice", look: "The invoice and Pay now come first; the offers follow, and Book Online is still the only filled button." },
      { id: "screens-account--home-asking-phone", label: "Home: what is next", look: "The invoice if one is waiting, a quiet banner while we ask for a timing, the next visit and the Season Pass card; no list of visits, no season line, nothing sold." },
      { id: "screens-account--home-past-due-laptop", label: "Home with an invoice past due", look: "The invoice sits first, above everything else on Home.", note: { state: "Fixed", text: "Pay now was outline and Book Online the only filled button; while an invoice waits Pay now is the one filled button, on the offers and on the next visit alike." } },
      { id: "screens-account-season-pass-purchase--home-april-phone", label: "Home right after buying a pass", look: "The pass card and the visits the pass just set up." },
      { id: "screens-account--home-pass-canceled-phone", label: "Home with a canceled pass", look: "What Home says once the pass is canceled.", note: { state: "Open", text: "The story passes no pass, so the canceled sentence never shows (Home is being rebuilt)." } },
      { id: "screens-account--home-inside-cutoff-phone", label: "Home inside 24 hours", look: "The next visit with Text Ryan and Call Ryan in place of Pick another day and Cancel." },
      { id: "screens-account--visit-paid-phone", label: "The account's navigation", look: "A visit keeps the Visits tab lit and has no second Visits link above its title; Home, Visits and Details repeat no tab as a link or a heading." },
      { id: "customer-walkthrough-clickable--card-saved-screen", label: "Card saved", look: "The page Stripe returns the customer to after the card is updated." },
    ],
  },
  {
    title: "5. A visit's life",
    doing: "One visit from the day being set to the receipt: pick another day, cancel, the day before, on my way, done, photos.",
    steps: [
      { id: "messages-booking-and-visits--day-set", label: "Booking and visits", look: "The day set, moved, two weeks out, day before, on my way and the two cancels: the text in a phone bubble, then the live email beside the proposed one.", note: { state: "Fixed", text: "Scheduled about two weeks before, a customer could get Day set and Two weeks out within days of each other; Two weeks out is now left out when Day set or Day moved went out less than seven days before it. Day before is unchanged." } },
      { id: "screens-account--visit-booked-phone", label: "The visit page", look: "Pick another day at the top, Cancel visit, Add to calendar and the last day it can change online.", note: { state: "Fixed", text: "We'll text you the time the day before was said to email-only customers too; every line that promises a later message now names the customer's channel (text, email, or send where the screen cannot know it yet)." } },
      { id: "blocks-reschedulesheet--timed-open-phone", label: "Pick another day", look: "The same calendar: the soonest day is chosen and marked, your own day is marked Your day, and the sheet scrolls inside with its title and button in view." },
      { id: "customer-walkthrough-clickable--walkthrough", label: "The account, reschedule and cancel", look: "Steps 3 and 4: Home, a visit, Pick another day on the calendar (your own day is marked Your day), Cancel and the canceled page." },
      { id: "screens-account--visit-canceled-phone", label: "A canceled visit", look: "Canceled with its day, a line to text Ryan to add it back, and Book Online.", note: { state: "Fixed", text: "The Season Pass tab had its own Cancel a visit with other words and no reason box; each visit's line now opens this same sheet. The office's Cancel a visit in Change the pass has the same words and a Reason box, with no 24-hour cut-off for staff." } },
      { id: "screens-account--visit-window-told-phone", label: "After the day-before text", look: "The time and who is coming, with Text Ryan." },
      { id: "screens-account--visit-invoice-out-phone", label: "A visit with an invoice out", look: "The invoice banner on top of the visit, with Pay now.", note: { state: "Fixed", text: "The invoice is said once, in its banner; the Money item no longer repeats it." } },
      { id: "screens-account--receipt-with-report-phone", label: "The receipt carries what we did", look: "Under the amount, only the items that were checked, each with a check mark, and the photos Ryan shared; an unchecked item is not there, not even as Not done.", note: { state: "Fixed", text: "Line prices print with a thousands separator ($1,200)." } },
    ],
  },
  {
    title: "6. Pays an invoice",
    doing: "From the invoice text or email to the pay page, Stripe's card page, Paid and the receipt.",
    steps: [
      { id: "customer-walkthrough-clickable--walkthrough", label: "Paying", look: "Step 5: opens on the invoice text (or email) with its one pay link, then the pay page with what we did, Stripe's card page drawn, the processing moment and Paid. The Prototype only box under the step text switches to a card on file for a one-tap pay. Step 6 is the receipt." },
      { id: "screens-pay-how-an-invoice-is-paid--stripe-card-phone", label: "Stripe's card page", look: "Card number, expiry and CVC drawn in Stripe's look, the unticked box Save my payment method for future use, and the Pay button; nothing is entered or charged." },
      { id: "screens-pay-how-an-invoice-is-paid--saved-card-phone", label: "Paying with the card on file", look: "Pay with Visa ending 4242 is one tap, and Use a different card opens the card page." },
      { id: "screens-pay-how-an-invoice-is-paid--paid-phone", label: "Paid", look: "Thank you, your payment went through, with the receipt and the way into the account.", note: { state: "Fixed", text: "The line said by email though receipts also go by text; it says Your receipt is on its way, and it is in your Trailhead account." } },
      { id: "screens-pay--phone-paid", label: "The pay link opened again", look: "Paid with its day, and View the receipt.", note: { state: "Fixed", text: "View the receipt went to the visits list from the thank-you page and to Stripe's receipt from here; every View the receipt now opens our receipt page, with the card receipt inside it." } },
      { id: "messages-billing--invoice", label: "Billing", look: "The invoice puts the amount and the due day in one block above the Pay button; the receipt comes for card, check, Venmo and cash, each with what we did, and the refund is a prototype.", note: { state: "Fixed", text: "The live invoice email's preheader no longer says job." } },
    ],
  },
]
