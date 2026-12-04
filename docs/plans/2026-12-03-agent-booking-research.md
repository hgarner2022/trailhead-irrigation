# Agents booking with Trailhead: research and requirements (Dec 3 2026)

Status: research and requirements only. Nothing here is built. Hannah's direction (Dec 3 2026): "We need to assume that agents will probably be booking online for trailheadirrigation.com at some point. We don't need to build it now, but we should take into account that agents will be doing this in the future, and the future is soon."

## In plain words

A customer will say to ChatGPT, Claude or their phone's assistant: "book my sprinkler blowout in Erie next week." That assistant (an "agent") will do one of two things:

1. **Use the website like a person**: open the booking form, read it, fill it in, press Continue.
2. **Talk to Trailhead's system directly**, with no page at all: ask what is open, then book.

Trailhead should work for both. Today it works for neither end to end: way 1 is untested, and way 2 exists only for staff.

## What we have today (checked in the code, Dec 3 2026)

| Thing | State | Where |
|---|---|---|
| A page that tells AI tools what Trailhead offers | Yes | `public/llms.txt` |
| Prices an AI tool can read | Yes | `public/pricing.md` |
| AI crawlers allowed | Yes, 17 named | `public/robots.txt` |
| Structured business data (services, prices, reviews, FAQ) | Yes | `src/lib/seo.ts` (JSON-LD) |
| A documented interface (OpenAPI) | Yes | `/api/v1/openapi.json`, `/developers` |
| An MCP endpoint (the direct way in for agents) | Yes, but **staff only**: it needs an API key from Settings, so a customer's agent cannot use it | `src/api/mcp.ts`, `/api/mcp` |
| "What days and times are open?" for the public | Partly: `schedule.slots` is open to the anonymous checkout caller | `src/api/v1/schedule` |
| "Book this" for the public | **No**: `bookings.create` is not implemented | `src/api/v1/bookings/handlers.ts:37` |
| A limit on anonymous use | Yes, per address and per email, for the checkout | `src/api/core/public-rate.ts` |
| `llms.txt` says how to book | Only a link to `/book`; the API section tells agents they need a key from Settings (wrong for a customer's agent) | `public/llms.txt` lines 31, 72 to 74 |
| The booking form tested with an agent | No | |

## What outside research says

Source: Ora (ora.ai/research, read Dec 3 2026; a vendor that scores sites for "agent readiness", so treat the framing as theirs and the numbers as their sample). They score four layers, weighted 20 / 30 / 40 / 10:

| Layer | Their question | Their average across ~221,000 sites |
|---|---|---|
| Discovery | Can agents find you and recommend you? | 42% |
| Access | Can they read your data and understand what you offer? | 46% |
| Usability | Can they sign in, use your API and finish the job? | 38% |
| Payments | Can they pay you when the task ends in a sale? | 3% |

Their stated reason sites fail: "Pages are built for eyes. Agents get nested divs, pop-ups and consent walls, so they give up and book with someone else." Their top-scoring sites "ship the fundamentals: clean discovery, an MCP endpoint, structured product data and working sign in."

Share of sites passing each of their checks, and where Trailhead stands:

| Their check | Sites passing | Trailhead |
|---|---|---|
| llms.txt exists / well formatted | 45% / 36% | Have it; format not checked against their rule |
| JSON-LD structured data | 31% | Have it |
| Markdown docs for agents | 28% | `pricing.md` only |
| OAuth 2.0 sign-in | 14% | No (email link sign-in for people; keys for staff) |
| JSON error responses | 13% | Yes, the API answers errors as JSON |
| OpenAPI spec published | 10% | Yes |
| Agent discovery file | 8% | No |
| MCP server | 7% | Staff only |
| WebMCP (the page itself offers tools to an agent in the browser) | 4% | No |
| pricing.md | 2% | Yes |
| Listed in MCP registries | 1% | No |
| Agent payment protocols | under 0.1% | No, and not needed yet |

Not yet done for this doc, and needed before any build: read how booking-first products expose booking to agents (OpenTable, Resy, Calendly, Cal.com, Square Appointments, and Jobber and Housecall Pro's own online booking), and run a real agent through our booking form. Running Ora's free scan on trailheadirrigation.com would give a baseline score; it sends our public domain to them, so it waits for Hannah's yes.

## Requirements (to design against now, build later)

### A. The booking form must be usable by an agent driving a browser
These are the same things that make it accessible to a person using a screen reader, so they are rules for the form from now on, not a later project:

1. Every field has a real `<label>`; every button has a name that says what it does ("Continue", "Book this visit").
2. Every choice is a real control (radio, checkbox, button), never a clickable `div`.
3. The calendar and the time chips are reachable and operable by keyboard, and each day and time has a full text name ("Tuesday, May 5", "10:00 am", "not available").
4. Each step has one heading that says what is being asked; the page title follows the step.
5. Errors are stated in words next to the field and summarised at the top.
6. Nothing needs hover, drag, or a timed action. No puzzle captcha; abuse is limited by rate limits and the confirmation (section D).
7. No pop-up or consent wall stands between the visitor and the form.
8. A deep link can start a booking with what is already known (`/book?service=fall-blowout&zip=80516`), so an agent does not have to click through from the top.
9. The final screen states the booking in plain text (service, address, day, exact time, price) so an agent can read it back to its person.
10. A test in the suite runs the whole booking with only the accessibility tree (names and roles), never CSS selectors: if that test can book, an agent can.

The new booking form already does much of 1, 4, 5 and 9 (see `docs/plans/2026-11-19-booking-form-design.md`); 3, 8 and 10 are the likely gaps and are unverified.

### B. A public way for an agent to ask, and later book, without the page

**Hannah's decision (Dec 3 2026):** "I don't know if we need an MCP for the customer account, but I do want a public one that public information about Trailhead can be queried and asked." So:
- **Yes: a public MCP for public information.** Read-only: services and what each includes, prices (the per-zone rules), the service area (is this address or town served), seasons and what can be booked when, what is not offered, how to book, how to reach Trailhead, rebate summaries, FAQs. Everything it answers comes from the same sources as the site (`src/lib/services.ts`, `season-pass.ts`, `city-data.ts`, `rebate-data.ts`, `llms.txt`, `pricing.md`), so it can never disagree with the pages. No key. No customer data.
- **No MCP for the customer account** (a customer's visits, pass, invoices). Not planned.
- She then said "Maybe we need both." **Recommendation, in three levels, built in this order:**
  1. **Ask** (public information): first, cheapest, no risk. Decided yes.
  2. **Book** (open days and exact times, make a booking, change or cancel it with the code the customer was sent): second. This is the point of being agent-ready: an agent that can only read sends the customer to a competitor it can book with. It needs `bookings.create` and the safety rules in section D. Recommended yes; waits on her yes.
  3. **Account** (my visits, my pass, my invoices, pay): later, and only if customers ask. It needs a safe way for an agent to sign in as the customer, which is the hard and risky part. The booking code in level 2 already covers "move or cancel the visit I just booked" without it.

Hannah's question: "Do we need an MCP where agents can query and ask questions about our page?" Recommendation: **yes, a small public one, separate from the staff one.**

- A public MCP endpoint and matching public API, no key, with only these tools: list services and prices; is this address in the service area; and, if Hannah says yes (booking): what days and exact times are open for this service at this address; book (name, phone or email, address, service, day, time); look up or change a booking with the code the customer was sent.
- It reads the same catalogue, the same open days and the same rules as the form (one source of truth), and it can do nothing else: no customer data, no schedule, no other bookings.
- A booking made this way is the same record as one from the form, marked with its source so the office can see "booked by an agent".
- The staff MCP stays as it is, behind a key.
- Questions about the business ("do you service Longmont?", "what does a blowout cost for 8 zones?") are answered from the same tools plus `llms.txt` and `pricing.md`; no separate chatbot is needed.

### C. Discovery: tell agents how
- `llms.txt` gains a short "How to book" section: the form link, the deep-link pattern, the public endpoint, what a booking needs, and what cannot be booked online.
- The OpenAPI file documents the public calls separately from the staff ones.
- When the public endpoint exists: an agent discovery file, and a listing in the MCP registries.

### D. Safety (agents can book means bots can book)
- Rate limits per network address, per email and per property address (the checkout's limits are the starting point).
- The booking is confirmed to the customer's own phone or email at once; a booking nobody confirms within a set time is released. (The time is a business decision: Hannah's.)
- The office sees the source of every booking and can block an address or a caller.
- No card is taken from an agent in the first version: "pay at the visit" or a pay link sent to the customer. Agent payment protocols are under 0.1% of sites today; revisit later.
- The terms are accepted by the customer in the confirmation, not by the agent on their behalf. (Needs a decision: see questions.)

### E. What the backend needs (adds to `docs/plans/2026-12-03-exact-time-backend-changes.md`)
`bookings.create` built; a stored booked time; a booking code for look-up and change; a `source` value for agent bookings; the public caller limited to the tools in B; the confirm-or-release timer.

## Hannah's decision, Dec 4 2026: an agent can do everything a person can

Her words: "These are really questions for the user, not for me. We should be able to do everything. They should then have their agents. It's up to them and what their agents can do."

What that settles (Claude's reading, to be confirmed in the design):
- The public endpoint and the form offer the same things: ask questions, see open days and exact times, book a visit outright, buy a Season Pass, change or cancel a booking. There is no agent-only limit and no agent-only hold.
- The rules are the form's rules, not special ones: the same catalogue, the same open times, the same card step and terms the form has. Whether a customer lets their agent hand over a card or accept terms is the customer's choice.
- The customer still gets the same confirmation text and email at once, and the office still sees the booking's source.
- Abuse limits (section D: rate limits, blocking a caller) stay, because they protect the schedule and apply to people and agents alike.
- This replaces questions 2 to 5 below and the "no card from an agent in the first version" line in section D. The customer account stays out of the public endpoint (her Dec 3 decision) except what the booking code allows: look up, change or cancel that booking.

Still open: question 1 (Ora's scan).

## Questions for Hannah (one at a time, before any design)

1. May I run Ora's free scan on trailheadirrigation.com to get a baseline score and their list of fixes? (It sends only the public web address.)
2. Should the public MCP also let an agent see open times and book, or only answer questions and point to the booking form? If it books: outright, or a hold the customer confirms by text or email?
3. If it is a hold: how long before an unconfirmed hold is released?
4. Should an agent be able to buy a Season Pass, or only book single visits at first?
5. Can an agent's booking go ahead with no card on file ("pay at the visit" or a pay link)?

## Order of work when the time comes

1. Agent-test the booking form as it is and fix what breaks (section A). Cheap, and it helps people too.
2. `llms.txt` "How to book" (section C, first bullet).
3. Build `bookings.create` (needed for the form anyway).
4. The public endpoint (section B) with the safety rules (section D).
5. Discovery file and registry listings.
