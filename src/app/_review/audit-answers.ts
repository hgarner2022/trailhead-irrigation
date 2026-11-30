// The audit of Nov 30 2026, as the page "Audit / Nov 30 2026" draws it (AuditGuide.tsx). Six specialist reports sit beside it in docs/audit/2026-11-30/; this file is the short version.
// Every line here comes from those reports. Nothing here is customer copy.

export interface AuditItem {
  head: string
  body: string
}

export interface AuditSection {
  title: string
  intro?: string
  items: AuditItem[]
}

export const YOUR_QUESTIONS: AuditSection = {
  title: "Your questions, answered",
  items: [
    {
      head: "Should a service page open the booking form with its service already chosen?",
      body: "Yes. One form and one link shape, /booking?service=<key>. The service is chosen and its card is open, but the service step is still shown, so the customer can change their mind and the step counter never changes. The Season Pass link also carries the zone count. The form already accepts a starting service; nothing passes one yet, because the booking form has no page of its own (the live /book is still the Jobber embed) and every service page links a bare /book. The blowout page's ?service=winterization matches nothing.",
    },
    {
      head: "Do we need RBAC, and should it go into Clerk?",
      body: "Not Clerk now. Our roles, scopes, signed visit links and API keys are already custom, and a vendor would only replace sign-in and sessions. The real gaps are in our own code: the office admin can change settings and keys, a deactivated tech keeps access until the cookie expires, techs are limited to their own visits only for photos, there is no MFA for the owner, and the audit trail has no record id. Keep Auth.js for now, fix those five, and if a vendor is wanted later, Better Auth keeps the data in our database. Clerk would cost about $25 a month at our size.",
    },
    {
      head: "Does the field (truck) view need an app?",
      body: "Not yet. Build a phone field mode inside the existing app and make it installable: My day with a next-stop card, At the visit, Paid, a sync queue, My week. Jobber, Housecall Pro and ServiceTitan all use one short job page with call, text, directions and On my way at the top. Estimated 3 to 5 weeks. A real Expo app only if we need Tap to Pay, background location or more than about 5 techs. Today the phone Home leads with office content, a tech cannot press On my way, and with no signal the admin is a blank page.",
    },
    {
      head: "Does every service store name, description, included zones, price, price per extra zone, on or off, and book or quote?",
      body: "Yes, all of it is in the service table and editable in Settings. The problem is that no customer screen reads the table. The booking form, the Season Pass checkout and its charges, /pricing, the service pages, pricing.md, llms.txt and the structured data all read code constants or hand-typed numbers, so a price saved in Settings never reaches them. The one field missing is display order. Water efficiency is Book a day at $145 in the code and the table, not a quote.",
    },
    {
      head: "Is the language and the pattern use consistent?",
      body: "The look is consistent and the words are not yet. The pattern audit found one status pill, one confirm dialog, one empty state and one form row in use across the admin, but type sizes, button sizes and about 15 empty states are still hand-made. The language audit found 25 inconsistencies, 8 of them high: set up versus reserved, booked versus set, skip versus cancel, your pass page versus your Trailhead account, and We texted you said to email-only customers.",
    },
    {
      head: "Where are the zero states?",
      body: "They are built and are now in Start here, Part 5, with a link for each. The audit adds the gaps: no error page and no loading skeleton anywhere in the customer routes, no admin first-run state, no booking day step with no open days, and about 15 admin spots that are a bare line with no designed state.",
    },
  ],
}

export const DECISIONS: AuditSection = {
  title: "What I need you to decide",
  intro: "Each has a recommendation. Nothing below has been changed yet.",
  items: [
    { head: "1. Water efficiency and installation: book a day, or request a quote?", body: "Today both are bookable (water efficiency $145, installation as a design visit). You said water efficiency is often a quote. Recommendation: set water efficiency to We quote in Settings, give it its own service type, and say so on its page." },
    { head: "2. The Season Pass: sell it in the booking form or in its own checkout?", body: "It is sold by two separate flows today. Recommendation: one flow. Open the booking form with the pass chosen, and retire the second." },
    { head: "3. May a tech see the gate code and access note on their own visit, and press On my way?", body: "Today they can do neither, and the gate is the one thing a tech needs at the gate. Recommendation: yes to both, on their own visits only." },
    { head: "4. Three word choices", body: "A visit that has a day: Booked or Set. Pass visit: Skip or Cancel. A bought pass: Reserved or Set up. Recommendation: Booked, Cancel, Reserved, because those are already on most screens." },
    { head: "5. Panels or pages for the Job and Customer records?", body: "Your Nov 25 answer was pages. The shipped Job and Customer panels still exist beside the new pages. Recommendation: move them to pages and keep only the visit peek as a panel." },
    { head: "6. Auth: keep Auth.js and fix the gaps, or move to Clerk?", body: "Recommendation: keep it and fix the five gaps. Revisit if staff grow past about 10 or a mobile app ships." },
    { head: "7. Field mode: installable web app now, native later?", body: "Recommendation: yes. It needs your answer to question 3 first." },
    { head: "8. May the office admin change settings and API keys?", body: "You said no, but the code allows it. Recommendation: an owner-only permission for settings, keys and roles." },
  ],
}
