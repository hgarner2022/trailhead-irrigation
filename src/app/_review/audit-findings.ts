// The findings of the audit of Nov 30 2026, by area, as the page "Audit / Nov 30 2026" draws them. The full reports are in docs/audit/2026-11-30/ with file and line for every item.
import type { AuditSection } from "./audit-answers"

export const FINDINGS: AuditSection[] = [
  {
    title: "Data model and the service catalogue",
    intro: "The table is complete. The customer side does not read it. Report: data-model-catalogue.md.",
    items: [
      { head: "The booking form reads code, not Settings", body: "It is built from a fixed list in the code, so a price, description, on or off, or book-or-quote change saved in Settings never reaches it. The data model doc says the opposite." },
      { head: "Season Pass prices and charges ignore Settings", body: "They come from constants in season-pass.ts and drive the checkout, the calculator and the charged lines. /pricing, the service pages, pricing.md, llms.txt and the structured data hand-type $145, $95 and +$10." },
      { head: "Settings and the form read the same row differently", body: "A service flagged both bookable and quote-only shows We quote in Settings and Book a day on the form. The form also ignores the on and off switch and the booking dates." },
      { head: "No service page can open the form with its service chosen", body: "The form has no page of its own and the live /book is the Jobber embed. Needed: a booking route that reads ?service= and ?zones=, one link helper used by every service page, and the blowout link fixed." },
      { head: "Per service", body: "Water efficiency is $145 and bookable. The $145 an hour repair rate is stored nowhere and pricing.md contradicts itself. Visit lengths on the site differ from the stored minutes. Early May covers April 15 to 30. An API visit with no price ignores zones." },
      { head: "Minimal fixes, in order", body: "One catalogue loader that every customer screen and the marketing pages read, one Online column in place of two booleans, pass pricing taken from the rows, a display-order field, the deep-link route, then the docs." },
    ],
  },
  {
    title: "Customer language",
    intro: "25 inconsistencies, 8 of them high. No em dashes, exclamation marks, negation lists or fear framing were found. Report: language-customer.md.",
    items: [
      { head: "Reserved versus set up", body: "The booking form says Your Season Pass is set up and Set up my Season Pass. Checkout and every email say reserved." },
      { head: "Booked versus set", body: "The pill says Booked, emails say set for and has a day. The glossary never picked." },
      { head: "Skip versus Cancel", body: "The pass tab says Skip a visit and skipped. The visit page says Cancel visit and Canceled. Same action." },
      { head: "Pass page versus Trailhead account", body: "Checkout says your pass page in two places. The glossary says your Trailhead account." },
      { head: "We texted you", body: "The web says it even to email-only customers or when texts are paused. The booking form already words it by channel." },
      { head: "The old timing names", body: "Earlier, Recommended, Later and the lines Mid May means the first two weeks of May are still reachable in the preference dialog. Both are retired, and the day mapping is never shown." },
      { head: "Lines nobody decided", body: "We'll text your date in June. Ryan plans his route the day before. Ryan will contact you about it. The confirm line says by text for email-only customers." },
      { head: "Small variants", body: "Book a visit versus Book Online. Update card versus Update your card. Five ways to say call or text Ryan. Money with no thousands separator. The account tab is titled Your Season Pass on every page." },
    ],
  },
  {
    title: "Admin patterns and wording",
    intro: "Fixed since Nov 25 and verified: rows open on click, phone cards on every grid, one status pill, one confirm dialog, no stray colours, a skip link. Still open. Report: ux-patterns-admin.md.",
    items: [
      { head: "Type roles", body: "The admin type roles are used in 28 files. Plain text-sm and text-xs are in 166, 97 of them in shipped screens. 19 hand-typed pixel sizes remain." },
      { head: "Buttons", body: "14 button sizes and 127 hand-typed 44px minimums. Phone targets under 44px are possible wherever the small sizes survive." },
      { head: "A native date field and three native selects still ship", body: "In the Time off dialog, against the rule that the calendar is everywhere." },
      { head: "Two generations", body: "The shipped Job and Customer panels and the new pages differ in crumb, toasts, empty states and the word for taking a payment." },
      { head: "Words for one action", body: "Collect the payment, Record the payment, Collect payment, Collect. Edit, Edit visit, Edit details. Mark not complete versus Not complete. New visit versus Add visit. Optional is marked four ways. 13 phrasings of nothing here." },
      { head: "Also", body: "No error page under admin, no pagination on any grid, three toast components, one icon button with no label, and the New job sheet debt is 12 days overdue." },
    ],
  },
  {
    title: "Zero, loading and error states",
    intro: "From the pattern audit and the delight research. Reports: ux-patterns-admin.md, delight-and-flows.md.",
    items: [
      { head: "Highest priority: no error page", body: "There is no error.tsx anywhere, and only the admin shell has a loading state. Account, pay, booking and checkout have no error state, no skeleton and no no-connection state." },
      { head: "Customer gaps", body: "The booking day step with no open days, and an address outside the six cities, are not drawn as states with a way on." },
      { head: "Admin gaps", body: "A first-run Home, Customers laptop empty, Schedule day with no visits, Job panel with no visits, payments or lines, Settings empty, Reports with no data. About 15 spots are a bare muted line." },
      { head: "What holds up", body: "The customer drawings and the admin text-only empty states match Carbon, NN/g and Vercel guidance. Keep drawings out of admin grids and panels." },
    ],
  },
  {
    title: "The field view",
    intro: "Ryan and the techs on a phone, in the truck. Report: field-app.md.",
    items: [
      { head: "Today", body: "The phone Home leads with New job and a money strip before the first visit. A visit row shows first name and city, with no street, call, text or directions. On my way is under More for managers and absent for techs. A tech cannot see the gate code." },
      { head: "No offline", body: "No service worker and no outbox. The only manifest is the marketing site's. Without signal, Mark complete, payment, notes and photos all fail." },
      { head: "Targets", body: "44px, where glove guidance is 56 to 72px, and 14px text." },
      { head: "The five screens, labels to be decided", body: "My day with a next-stop card and big navigate, call and text. At the visit. Paid, with the amount prefilled and large method chips. A sync queue. My week." },
    ],
  },
  {
    title: "Access control",
    intro: "Five real gaps in our own code. Report: rbac-auth.md.",
    items: [
      { head: "Office admin can change settings and API keys", body: "The admin role holds the admin scope, which gates both. Needs an owner-only scope." },
      { head: "Stale sessions", body: "The role is stored in the sign-in token and never re-read. A deactivated tech or demoted admin keeps access until the cookie expires." },
      { head: "Tech scoping is partial", body: "Only photos limit a tech to their own visits. Needs one filter used by every list and get." },
      { head: "Masking by convention, and no owner MFA", body: "The gate code is hidden in specific handlers, so one missed handler leaks it. There is no MFA for the owner, who can refund and mint keys." },
      { head: "Audit trail", body: "The api_call record has no target record or before and after." },
    ],
  },
  {
    title: "Making it fun, without clutter",
    intro: "Ten small moments, all reusing the existing drawings and motion tokens, none adding words. Report: delight-and-flows.md.",
    items: [
      { head: "Principle", body: "Keep delight for the two or three stressful moments: booked, paid, visit done. Nothing loops, nothing moves unless the customer acted, and every animation is off under reduced motion." },
      { head: "Roadmap order", body: "Error pages and loading skeletons, service deep links, the Booked and Paid moments, press and step motion, Mark complete and end of day for Ryan, the pass card landing, the visit progress line (only after you see it), then the missing zero states." },
    ],
  },
]
