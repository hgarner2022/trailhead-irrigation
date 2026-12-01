import type { Journey } from "./review-steps"

// Journeys 7 to 9 of "The customer's journeys" (Start here, and Journeys / Customer journeys): a quote, the Preference request with the messages in order, and the empty and error states.
// Notes mark what the customer journeys audit found on that screen (docs/audit/2026-11-30/customer-journeys.md), Fixed or Open.

export const MORE_JOURNEYS: Journey[] = [
  {
    title: "7. Approves or declines a quote",
    doing: "From the quote's text or email to Approve, with or without a deposit, or Decline.",
    steps: [
      { id: "messages-requests-and-quotes--quote", label: "The five customer messages", look: "Request received, Your quote, Quote reminder, Quote approved and Quote declined, all prototypes in the proposed layout.", note: { state: "Fixed", text: "The quote texts start lowercase after Trailhead:, as every other text." } },
      { id: "customer-walkthrough-clickable--walkthrough", label: "The customer's quote", look: "Step 14, A quote: open the link in the text, Approve with and without a deposit, or Decline." },
      { id: "customer-quote--open-deposit", label: "The quote page", look: "The deposit line shows only when one is set; Approve and Decline sit beside Text Ryan and Call Ryan." },
      { id: "customer-quote--card-page", label: "Stripe's card page", look: "A drawn placeholder with Stripe's own unticked save box; no card field is real." },
      { id: "customer-quote--approved-deposit", label: "Approved with a deposit", look: "Approved, the receipt line for the deposit, and View the receipt.", note: { state: "Fixed", text: "View the receipt for a deposit went to the visits list; it opens the deposit's receipt page." } },
      { id: "customer-quote--approved-no-deposit", label: "Approved with no deposit", look: "One tap approves it; Add your card is optional and the sentence about a saved card is a marked placeholder.", note: { state: "Fixed", text: "Nothing said what happens next after Approve; Approved is followed by Ryan sets the day and we email it to you (by the customer's channel), and the approved text and email say the same." } },
      { id: "customer-quote--declined-phone", label: "Declined", look: "The quote marked declined, with Text Ryan and Call Ryan." },
    ],
  },
  {
    title: "8. The Preference request, and the messages in order",
    doing: "We ask when a pass visit with no day should be; then the texts and emails arrive in the order the customer gets them.",
    steps: [
      { id: "messages-season-pass--preference-request", label: "The Preference request", look: "A prototype: the text and the email ask when you would like the visit, with the three choices and one sentence about scheduling, and a link to that visit's page.", note: { state: "Fixed", text: "Nothing said what happens with no answer; the text, the email, the banner and its dialog now say it once, in Hannah's words: We'll still set a time for you, and you can change it later. The scheduler uses Our recommended." } },
      { id: "screens-account--visit-asking-phone", label: "The page a Preference request opens", look: "The same quiet banner sits above a visit that has no day yet; Pick when opens the three choices.", note: { state: "Fixed", text: "The sentence about scheduling is said once, in the banner; When still shows the default as if chosen (Open)." } },
      { id: "screens-account--details-preferences-phone", label: "Details, Preferences", look: "For each visit, Early season, Our recommended (selected) or Late season with its month, and one Save; kept for every season." },
      { id: "customer-walkthrough-clickable--walkthrough", label: "The texts and emails", look: "Step 5 of the walkthrough shows every text and email in the order a customer meets them; only the first text ends with Reply STOP to opt out." },
      { id: "messages-overview--table", label: "Every message in one table", look: "Every message in the order of the customer's journey, with when each is sent, text or email, transactional or marketing, and a link to each." },
    ],
  },
  {
    title: "9. Errors and empty states",
    doing: "What the customer sees when there is nothing yet, when a link is old, when a change is refused and when a page breaks.",
    steps: [
      { id: "screens-account--visits-empty-phone", label: "Customer Visits, none at all", look: "The signpost drawing, a line about where visits will appear and one filled Book a visit button." },
      { id: "screens-account--visits-nothing-ahead-phone", label: "Customer Visits, only past visits", look: "Coming up is one quiet row with the trail drawing and an outline Book a visit button, with the past visits under it." },
      { id: "screens-account--visit-no-photos-phone", label: "A visit with no photos", look: "A small photo drawing beside the line, with Add photo under it." },
      { id: "blocks-visitpage--no-day-phone", label: "A visit with no day yet", look: "Not scheduled yet, Cancel visit, and nothing that asks the customer to pick a day.", note: { state: "Fixed", text: "It used to say To pick another day, text Ryan with a filled Text Ryan." } },
      { id: "screens-passpage--no-pass-laptop", label: "Season Pass tab, never held one", look: "The pass artwork and one button; this one deliberately has no extra drawing." },
      { id: "screens-account-not-found--phone", label: "A visit link that cannot be opened", look: "The compass drawing, the way on, and Text Ryan and Call Ryan.", note: { state: "Fixed", text: "One filled button, the way on; Text Ryan and Call Ryan are outline." } },
      { id: "screens-pay-not-found--phone", label: "An old or wrong invoice link", look: "The compass drawing, a line saying the link is old or wrong, and the way on.", note: { state: "Fixed", text: "One filled button, Sign in; Text Ryan and Call Ryan are outline." } },
      { id: "blocks-reschedulesheet--refused-phone", label: "Pick another day, refused", look: "The server's own sentence in the sheet, and the sheet stays open.", note: { state: "Fixed", text: "A refusal no longer ends with Try again, or text Ryan after a sentence that already names Ryan." } },
      { id: "blocks-reschedulesheet--no-open-days-phone", label: "Pick another day, nothing open", look: "One line and Text Ryan.", note: { state: "Open", text: "The line says window, which means the two-hour window to a customer, and repeats Text Ryan above the button." } },
      { id: "blocks-customererror--phone", label: "Something went wrong, phone", look: "The compass drawing, the title Something went wrong, Try again, Text Ryan and Call Ryan. No other words." },
      { id: "blocks-customererror--laptop", label: "Something went wrong, laptop", look: "The same error screen at laptop width." },
      { id: "blocks-customerloading--account-home-phone", label: "Account Home while loading", look: "Grey shapes in the layout of Home: the next visit, the pass card, three visits. No words." },
      { id: "blocks-customerloading--account-visits-phone", label: "Visits while loading", look: "Coming up and Past as grey rows." },
      { id: "blocks-customerloading--account-pass-phone", label: "Season Pass while loading", look: "The pass card shape, its facts and two visit rows." },
      { id: "blocks-customerloading--account-details-phone", label: "Details while loading", look: "Four grey fields and a button." },
      { id: "blocks-customerloading--pay-phone", label: "Pay page while loading", look: "The pay card with grey lines, total and button." },
      { id: "blocks-customerloading--checkout-phone", label: "Season Pass checkout while loading", look: "The step count, the question, three options and Continue as grey shapes." },
      { id: "customer-booking-form--address-outside-area-phone", label: "Booking, an address outside the six towns", look: "Already there: the line saying we do not serve that town yet, the six cities and Ryan's phone number. Check whether a Text Ryan button should join the number." },
      { id: "blocks-trailicon--frame-strip", label: "The five drawings and how they animate", look: "Trail and sun, signpost, compass, photo and receipt, each shown as a strip of frames so you can see the one-second animation." },
    ],
  },
]
