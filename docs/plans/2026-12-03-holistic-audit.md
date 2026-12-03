# Holistic audit of the three prototypes, Dec 3 2026

Written by Claude (Fable) from the evidence in `docs/review/2026-12-03-audit/` (812 screens, 198 contact sheets, the cross-check tables in its README). Storybook build: `origin/review-prototypes` at c4fb1c1b.

The three prototypes:
- **A, the office admin** (`admin-walkthrough-clickable`), desktop and phone width
- **B, the customer side** (`customer-walkthrough-clickable`): booking, account, Season Pass
- **C, the team phone app** (`admin-tech-view-app`): Ryan and the tech

## What I looked at, and what I did not

- Read in full: every cross-check table; every screen of C at 375 for both roles; about half of A on desktop and half of A on phone; about a third of B on phone.
- Sampled only: B on desktop, C at 320 and 1440.
- The contact sheets show the top of each screen. The lower part of long pages was checked by text, not by eye.
- Not pressed by the capture: New job, New quote and Cmd+K in A; the request to quote to job flows.

## The short version

B (customer) is in the best shape: no time ranges, money matches the price list, the walk reads as one story.

A (office) and C (team app) each look fine on their own screen, and stop making sense when you compare them. They are three different sample worlds: different dates, different staff, different customers, different numbers. That is the main reason things keep feeling wrong.

## 1. The sample world is not one world (fix first)

| # | What is wrong | Where |
|---|---|---|
| 1.1 | Three different "todays": the office is Wed Nov 18 2026, the team app is Thu Nov 12 2026, the customer side is Apr 14 2027. The office Reports page says Nov 12 while the office Home says Nov 18. | A Home, A Reports, C Home |
| 1.2 | Different staff. The office has Ryan Garner and Hannah Garner, with Hannah doing visits. The team app has Ryan Garner and Aaron Lee. The office is signed in as "Hannah" while walking as Ryan. | A Home, A Schedule, A Settings › People, C Home |
| 1.3 | Different customers. The team app's day is Bryan Foster, Christopher Hayes, Amy Dawson and others who do not exist in the office. But the team app's Search › Jobs and Quotes lists show the office's customers. | C Home vs C Search › Jobs |
| 1.4 | Andrea Dalton lives at 847 Main St in the team app's Messages and at 480 Briggs St everywhere else. | C Messages |
| 1.5 | Andrea's history disagrees. Office (Nov 2026): Season Pass 2026 finished, Season Pass 2027 sold (TH-2027-0008), an unscheduled repair, an invoice due Dec 2. Customer side (Apr 2027): no pass yet, a paid Nov 3 repair, pass number TH-2027-0001. | A customer page vs B |
| 1.6 | The office Reports page does not match the office lists. Reports: 0 invoices past due, 16 quotes waiting for $33,100, 25 unscheduled jobs, 11 passes. Lists: 4 past due for $559, 2 quotes for $2,060, 3 unscheduled. | A Reports vs A Invoices, Quotes, Schedule |
| 1.7 | Inside the team app, a customer's page ignores today's visit. Christopher Hayes: "Next visit None, Unpaid $0" while his blowout today is "$95 unpaid". Christopher Bishop's job is "Season Pass 2026" and his page says "Season Pass None". | C Search › customer |
| 1.8 | Hal Reed has Andrea's phone number, (970) 555-0123. | A invoice INV-2026-0003 |

## 2. The exact-time rule is still broken in the office

| # | What is wrong | Where |
|---|---|---|
| 2.1 | Visits that have a day show "Any time": the Schedule list, the calendar's "Any time" lane, Andrea's "Mon, May 3, Any time". 23 office screens. | A Schedule, A customer and job pages |
| 2.2 | A customer text in the office message log still reads "Ryan is coming Thu, Nov 19. We'll text you the time the day before." | A customer page, Messages block |
| 2.3 | Visit lengths in the office do not come from the price list. The same repair is one hour in one row and two hours in the next. The Schedule dialog's title says "1 h" and every slot it offers is two hours. The Unscheduled list says "Repair · 2 h". | A Home, A Schedule, Schedule the job |
| 2.4 | The price list says a repair visit holds 2 hours, and the repair's own description says "Up to an hour of work is in the visit". One of the two is wrong. **Hannah's call.** | `src/lib/services.ts`, C visit page |

## 3. Two different phone apps

The office at phone width has its own bar: My day, Schedule, Customers, Jobs, More. Its "My day" opens the team app, which has the other bar: Home, Schedule, Search, Messages. It lands on Schedule under the title "Ryan, your own visits" with an "Open the office" button.

So a person on a phone meets two apps with two sets of tabs. The decided design is the team app (Home, Schedule, Search, Messages, the round +). **Recommendation: on a phone there is only the team app; the phone-width office goes away.** Reports and Settings are desktop only, as already decided. **Hannah's call.**

## 4. Money and dates that do not add up

| # | What is wrong | Where |
|---|---|---|
| 4.1 | Dale Whitaker's Season Pass is $210. The cheapest possible pass is $240. | A Jobs |
| 4.2 | Reese Holloway's fall blowout is $124. The price list cannot produce $124. | A Jobs, A Invoices |
| 4.3 | Season Pass 2026: both visits read "Paid, card" and the Total tile reads "$260, Not billed yet". | A job page |
| 4.4 | A spring turn-on invoice line carries the blowout's description ("Compressed air through every zone before the first hard freeze"). | A invoice INV-2026-0003 |
| 4.5 | The same invoice is due Apr 3, and its reminder email says "was due Nov 17". | A invoice INV-2026-0003 |
| 4.6 | "Mon, May 3" on the 2026 pass. May 3 2026 was a Sunday. | A Season Pass 2026 |
| 4.7 | "Fri, Oct 14" in the message preview is not a Friday in 2026 or 2027. | A Settings › Messages |
| 4.8 | "N days ago" is off by one or more: "Nov 9, 8 days ago" on Nov 18 in the office, and the same line in the team app whose today is Nov 12. A job "Added Nov 18" on Nov 12. | A Quotes, C Search › Quotes, Jobs |
| 4.9 | A spring turn-on sent in March, before the season opens on April 15. | A Invoices, Hal Reed |

## 5. Words

| # | What is wrong | Where |
|---|---|---|
| 5.1 | "Done" and "Complete" for the same thing, often on one screen: the Home tile "Done $0" over "0 complete today"; a Jobs row "Complete" beside "1 of 1 done"; the button "Mark done" produces the pill "Complete". The customer side says "Done". **Hannah's call: one word.** | A, C |
| 5.2 | One visit, four state words: "Ahead" on the Home card, "Today" on its own page, "Scheduled" on the office Home, "Active" after On my way. | A Home, C Home, C visit page |
| 5.3 | The sheet is titled "Book a job" and the button that opens it says "New job". | C |
| 5.4 | "Truck 2" is still in the Settings change log. "crew" is used in three office lines; everywhere else it is a person's name. | A Settings, Schedule the job |
| 5.5 | The office Home's coloured edge means the area (legend: "Erie and Firestone", "Longmont", ...). On the phone the colour means the person. Area groups were retired. | A Home |
| 5.6 | The step title "Day" on the step that now picks a day and a time. Waiting on Hannah's words. | B booking, B checkout |

## 6. Behaviour

| # | What is wrong | Where |
|---|---|---|
| 6.1 | The back link on a visit page always says "Schedule", even when it was opened from Home or from Activity. | C |
| 6.2 | The office Home map still draws route lines, with two pins both numbered 1 on top of each other. The phone map was changed to numbered pins with times. | A Home, A Schedule › Map |
| 6.3 | The office's sample today has Ryan double-booked at 9:00 and 9:30, so the first thing on the Schedule is two red warnings. | A Schedule |
| 6.4 | Activity lists one payment twice: "Fall blowout marked done, paid by Venmo" and, a minute later, "$95 paid by Venmo". | C Activity |
| 6.5 | A job's More menu has both "Delete job" and "Cancel job". | A job page |
| 6.6 | An empty Send a message box counts "11 of 160". | A, C |
| 6.7 | Ryan's email and phone are blank in Settings › People. | A |
| 6.8 | The tech sees Edit on the Property card, the card on file and the Unpaid figure on a customer. Office rules say a tech does not edit a property. **Hannah's call on what a tech sees.** | C tech |
| 6.9 | The tech's Messages rows show a name; Ryan's rows show a name and a street. | C Messages |
| 6.10 | Map pins on the team app Home are not tappable (the cards under them are). | C Home |
| 6.11 | Customer side: "Email me a link" with an empty box does nothing and says nothing. "Print", "Card", "Update your card" and "Try again" do nothing. | B |
| 6.12 | To verify by hand: the team app map is off-centre on first load in both roles; the office calendar's blocks look washed out in every capture. Both may be a capture taken mid-animation. | C Home, A Schedule |

## 7. Fit and touch (measured)

| Group | Screens | Buttons under 44 px | Text cut off | Controls with no name | Spills past the edge |
|---|---|---|---|---|---|
| A phone | 45 | 208 | 27 | 8 | 212 elements on 44 screens |
| B phone | 158 | 256 | 16 | 0 | 98 elements on 19 screens |
| C Ryan 375 | 35 | 25 | 9 | 29 | 47 elements on 20 screens |
| C tech 375 | 34 | 24 | 11 | 40 | 52 elements on 21 screens |
| C at 320 | 69 | 95 | 20 | 69 | 105 elements |

The worst-20 lists per measure are in the evidence README, section 8. The A phone numbers matter only if the phone-width office stays (section 3).

## Order of work

1. **One world.** One today for the office and the team app, the same staff (Ryan Garner, Aaron Lee, Hannah in the office), the same customers and visits on both, Reports computed from the same lists, Andrea's office history matching her customer story.
2. **Exact time in the office** (2.1 to 2.3) and the money and date errors (section 4).
3. **Behaviour** (section 6) and the words that need no decision (5.2 to 5.5).
4. **Fit and touch** on the customer side and the team app.

Waiting on Hannah: the repair's length (2.4), one phone app (section 3), Done or Complete (5.1), what a tech sees (6.8), the day step's title (5.6).
