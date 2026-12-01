import type { Journey } from "./review-steps"

// Journeys 1 to 3 of "The customer's journeys" (Start here, and Journeys / Customer journeys): booking a visit, booking again, buying a Season Pass. The steps are in the order the customer meets
// them; a note marks what the customer journeys audit found on that screen (docs/audit/2026-11-30/customer-journeys.md), Fixed or Open.

export const BOOKING_JOURNEYS: Journey[] = [
  {
    title: "1. A new customer books a visit",
    doing: "From the address to Booked for a one-off visit, with the quote path, an address we don't serve and a calendar with no open day.",
    steps: [
      { id: "customer-walkthrough-clickable--walkthrough", label: "Email offers switch", look: "Details has one switch for tips and offers by email." },
      { id: "customer-booking-form--address-phone", label: "The booking form's first step", look: "One address box with type-ahead and nothing else: no Type it instead link. The form is six steps, and every heading is a plain name (Address, Service, Day, Contact, Card, Review)." },
      { id: "customer-booking-form--address-typed-phone", label: "When the search finds nothing", look: "We can't find it. Enter it here. Street, City and a required ZIP appear only now. The ZIP decides whether we serve the yard, and a city that is not the town of its ZIP is a quiet line under the city. Ryan still has to confirm the list of ZIP codes." },
      { id: "customer-booking-form--address-outside-area-phone", label: "An address we don't serve", look: "It says so under the address with the six cities and Ryan's number, and Continue stays off. The cities are listed only here." },
      { id: "customer-booking-form--services-phone", label: "The service cards", look: "Only the cards: a real photo, the name, one line of what it is, the price and length, and a chevron. Nothing about zones, prices or access on this step. The Season Pass is first, in navy; Need a quote is a quiet row." },
      { id: "customer-booking-form--service-repair-open-phone", label: "A card opens in place", look: "The whole header is the button. Open, it shows only what is included, as a list, and the card has a navy border, a light tint and a check that draws in once. Continue is on." },
      { id: "customer-booking-form--details-repair-phone", label: "Details", look: "A step of its own, one quiet section per question: the price, whether we can reach the controller and shut-off without you, then the note (optional, said in its label) and the photos, plain on the form." },
      { id: "customer-booking-form--service-turned-off-phone", label: "Settings turns a service off", look: "Flip Sprinkler repair to Off in the strip at the top and its card disappears; We quote moves it to Need a quote." },
      { id: "customer-booking-form--day-phone", label: "The day is a calendar", look: "A quiet dot on every open day; the soonest is chosen already, with an orange dot and the word Soonest. The chosen day's times are under the calendar and none is chosen. Pick a day or a time and it settles in with one short scale; nothing pulses. No sentence about where Ryan is." },
      { id: "customer-booking-form--day-no-open-day-phone", label: "Booking, no open day", look: "Already there: the line that the days are full and we will call, a box for when would suit, and the phone number.", note: { state: "Fixed", text: "This path asked for a card, and the day step, Review and Done each promised a different way of getting back; it asks for no card (six steps) and all three say the day step's one sentence." } },
      { id: "customer-booking-form--contact-filled-phone", label: "Contact: terms and the reach choice", look: "No terms checkbox: one line over the buttons says By continuing, you agree to the booking terms and the Trailhead terms of service, and pressing Continue is the agreement. The booking is the opt-in for tips and offers by email, so there is no box for it. How we reach you is explained once, in a tooltip on the info icon." },
      { id: "customer-booking-form--card-phone", label: "The card step", look: "Stripe's card form, drawn, and one line that the card is charged after the visit. A one-off has Not now. Every booking has this step, a repair too." },
      { id: "customer-booking-form--confirm-phone", label: "Review, the only place with Change links", look: "Each answer has one Change link; there is no summary with Change links over the other steps. A Change returns to Review when you continue. The card reads Visa ending 4242 or No card.", note: { state: "Fixed", text: "The rows are now in the order the steps asked them: address, service, details, day, contact, card." } },
      { id: "customer-booking-form--booked-phone", label: "Booked", look: "The visit with its day and time, Add to calendar and the way into the account.", note: { state: "Fixed", text: "After a card was saved it said You pay by card, check, Venmo or cash; it now says the card is charged, and the other line shows only with no card." } },
      { id: "customer-booking-form--quote-path-services-phone", label: "Need a quote?", look: "What we do not book online, as its own list; this path has no day, no card and no review.", note: { state: "Fixed", text: "Back from here used to leave the form a quote (Step 0 of 4, no Back); it is a booking again." } },
      { id: "customer-booking-form--quote-path-done-phone", label: "The request's thank-you", look: "Thanks. We've got your request. It states no call-back time." },
    ],
  },
  {
    title: "2. A returning customer books",
    doing: "The same form for an address we already have, with the same email, another email, and a new address.",
    steps: [
      { id: "customer-booking-form--contact-address-on-file-phone", label: "An address we already have", look: "No sign-in and no code. Contact asks as normal and nothing about the customer shows, because anyone who knows an address could type it. Only the zone count and the controller fill in, on the service step." },
      { id: "customer-a-customer-we-know--same-email-address-phone", label: "A customer we know: same email (the fast path)", look: "Open Customer / A customer we know and walk the same-email stories in order. The address carries an On file mark and nothing about who; Details has the zones and the access answer already filled in, each marked On file; on Contact, once the email typed is the one on file, only the first and last name fill in (the phone stays empty, nothing else is filled); the card on file is offered; Review marks the address On file. The office sees a booking linked to the existing customer and property." },
      { id: "customer-a-customer-we-know--same-email-details-phone", label: "The yard is already filled in", look: "Zones and whether anyone must be home start from what we hold, each with On file. The gate code and access notes are never shown back. One tap on Continue." },
      { id: "customer-booking-form--card-on-file-phone", label: "The card on file", look: "Same email as the one on file: Use the card on file, Visa ending 4242, and Use a different card. Continue goes on with it.", note: { state: "Open", text: "Use the card on file is both the caption over the card and the toggle's label." } },
      { id: "customer-a-customer-we-know--different-email-card-phone", label: "A different email at a known address", look: "The same On file address and the same yard facts, but nothing fills in on Contact and the card on file is not offered: the card step asks for a card as for a new customer. The office sees the booking at the same property with Email differs from the one on file (Admin, Requests)." },
      { id: "customer-booking-form--card-other-email-phone", label: "The address is on file, another email", look: "The card on file is not offered; the step asks for a card as for a new customer. The visit still books as the same property, and the office sees Email differs from the one on file." },
      { id: "customer-booking-form--confirm-on-file-phone", label: "On file or New", look: "Review's address row says On file for a property we have and New for any other. The card reads Visa ending 4242 only when the card on file was used." },
      { id: "customer-a-customer-we-know--new-address-review-phone", label: "A new address", look: "No mark, nothing filled in, Review says New. The office sees a new customer and a new property." },
      { id: "admin-requests--new-address-on-file", label: "The office is told", look: "A request from an address on file under another email: Customer match says Same address, and Email differs from the one on file." },
    ],
  },
  {
    title: "3. Buys a Season Pass",
    doing: "Buys the pass in the booking form or on the website, then sees it in their account.",
    steps: [
      { id: "customer-booking-form--details-turn-on-phone", label: "Offer to add a Season Pass", look: "Pick the zones. A small card offers the Season Pass." },
      { id: "customer-booking-form-season-pass--april-services-phone", label: "Pick the Season Pass", look: "The pass opens and lists the visits it includes." },
      { id: "customer-booking-form-season-pass--april-details-phone", label: "Zones and price", look: "What each visit costs and the season total. Nothing is charged yet." },
      { id: "customer-booking-form-season-pass--april-day-phone", label: "Pick the turn-on day", look: "The spring turn-on is booked on a day you pick. We send the time the day before." },
      { id: "customer-booking-form-season-pass--april-preference-phone", label: "Pick a time of season for the fall blowout", look: "Early, recommended or late. We pick the exact day later." },
      { id: "customer-booking-form-season-pass--july-details-phone", label: "Buying in July", look: "Only the fall blowout is offered, since spring has passed.", note: { state: "Fixed", text: "The booking form added next spring's turn-on mid-season and showed no total, an exact time and no July add-on; it now holds the checkout's visits (one rule for both), a day without a time, the total and the add-on." } },
      { id: "customer-booking-form-season-pass--july-preference-phone", label: "July: pick a time of season", look: "Early, recommended or late, for the blowout only." },
      { id: "customer-booking-form-season-pass--april-contact-phone", label: "Contact details", look: "No checkboxes. Pressing Continue agrees to the terms." },
      { id: "customer-booking-form-season-pass--april-card-phone", label: "The card", look: "Required for a pass. It is charged after each visit." },
      { id: "customer-booking-form-season-pass--april-confirm-phone", label: "Review", look: "Each visit, its price and the season total. Button: Reserve my Season Pass." },
      { id: "customer-booking-form-season-pass--april-booked-phone", label: "Done", look: "The pass card, then the list of visits.", note: { state: "Fixed", text: "The sentence about scheduling is said once under the list, not under each visit." } },
      { id: "screens-checkout--mid-season", label: "The website checkout, in July", look: "Same pass, bought on the website instead.", note: { state: "Fixed", text: "It sold the visits still ahead while the booking form added next spring's turn-on; both now read one rule (passKindsOn), with the same total, a day without a time and the July add-on." } },
      { id: "screens-checkout--contact-terms-line", label: "The website checkout's contact step", look: "Same as the booking form: no checkboxes." },
      { id: "customer-walkthrough-clickable--season-pass-page-screen", label: "The website's Season Pass page", look: "The page that sells the pass. Its button is still a stand-in." },
      { id: "screens-passpage--asking-laptop", label: "The account's Season Pass tab", look: "The pass card, then one line per visit." },
      { id: "screens-account-season-pass-purchase--pass-page-april-phone", label: "After buying in April", look: "The turn-on has a day. The blowout shows the time of season picked." },
      { id: "screens-passpage--no-pass-phone", label: "A customer with no pass", look: "One page that offers the pass." },
      { id: "customer-walkthrough-clickable--walkthrough", label: "The pass, Details and the email switch", look: "Steps 12 and 13: the Season Pass page and Details, where one switch, Tips and offers by email, is on because the booking gave it and turns off to withdraw it (recorded in Consent). There are no marketing texts." },
    ],
  },
]
