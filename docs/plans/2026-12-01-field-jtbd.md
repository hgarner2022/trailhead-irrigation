# The field app: jobs to be done, moment by moment

Date: Dec 1 2026. Status: design, Storybook only. Why this exists: Hannah's verdict on the first field screens ("it doesn't look like Ryan's view", "it looks so shitty, go through the JTBD"). Basis: `docs/plans/2026-12-01-field-app-research.md`, `docs/plans/2026-12-01-app-design-system-research.md` and the screenshot teardown `docs/plans/2026-12-01-field-teardown.md`; "pattern N" below is its numbered list of ten shared patterns. Rules from Hannah, all kept: ONE design system with the office admin (no second scale), brand orange for the one primary, no Arrived (the flow is the job flow's own: Scheduled, Today, Active, Mark done, Collect, Paid), nothing in the app that she has not discussed (`docs/plans/2026-12-01-field-flows.md`), and no copy beyond words that already exist; new words are flagged `NEW` and listed in the PR.

The person: Ryan or a tech, one hand, often in glare, a phone in a pocket between yards. They are not browsing; each moment has one job and one thing to see in two seconds.

## The moments

| Moment | The job ("when I ... I want ... so I can ...") | The struggle | See in 2 seconds | Thumb zone, the ONE action | What hides | Pattern |
|---|---|---|---|---|---|---|
| a. 6:30 am, plan the day | When I wake up I want the order of my day and anything off so I can leave on time | Is it five stops or six, which one is the repair, is anything past its window | "Thursday, November 12. 5 visits, 1 done." and a progress bar; the groups "N ahead today" in time order | Pinned bar: On my way (for the next visit) | Money, requests, the pipeline | 1, 2 |
| b. Driving to the next stop | When I leave a yard I want where I go and what to expect so I can go without thinking | Address, which window the customer was told, the gate code | The next-visit card: window, street (the largest thing), customer and service, Directions | On my way (shows the exact text first, pattern 7) | The other visits stay a quiet list below | 1, 3, 5, 6, 7 |
| c. Arriving | When I am at the curb I want to get in so I can start | Code, latch, dog, must be home, who to call | The gate code row (tap to copy), the access sentence, Call and Text | Mark done is already pinned; nothing else competes | Controller and backflow are a facts list below | 3 |
| d. Doing the work | When I work I want the steps, photos and a place for a note so nothing is forgotten | Gloves, glare, a checklist that is paper in an app | What's included, the checklist (large boxes, one line each), the photo strip with Add photo, Add a note | Mark done | Property facts, history | 4 |
| e. A problem | When it cannot be finished I want to say why and get it back on a day so it is not lost | Where does it go, who tells the customer | "Why" with four reasons (none chosen), then "Pick a new day" or "Later" | Pick a new day (off until a reason is chosen) | Nothing else | 6 |
| f. Leaving | When I finish I want one press that records it so I can drive on | Remembering photos, notes | Mark done (the job flow's own beat one) | Mark done | The checklist's done count | 5 |
| g. Getting paid | When I am done I want the likely way to pay as one press so the customer is not kept waiting | Card on file or check, Venmo, cash, invoice, who pays | The amount, then the card on file as the chosen row, the pinned "Charge $95"; Check, Venmo, Cash, Send an invoice as a flat list | Charge $95 (the pinned bar says exactly what it does) | Pay later, other ways | 5, 8 |
| h. Between stops | When I have a minute I want to book a neighbour or send a quote so I do not forget | Typing on a phone | "+" at the right of the header, a sheet: Book a job, Send a quote, New customer | The sheet's one primary ("Book and text Andrea") | Everything else | 9 |
| i. End of day | When I finish I want to see what is left and unpaid and tomorrow so I can stop | Missed cash, unpaid | "5 of 5 done" and the done rows with their money words ("$95 unpaid"), the Schedule tab for tomorrow | None | | 1, 2 |

## Screen map: one hero per screen

| Screen | Hero | The one action | Words |
|---|---|---|---|
| My day | The next-visit card | On my way | the admin's Today words ("4 ahead today", "1 past its window") |
| Visit (before, working, done) | The street and the way in | On my way, then Mark done | the visit panel's |
| On my way sheet | The exact text | Send text | the job flow's text |
| Collect | The amount | Charge $95 (or the chosen method's own button) | `CollectPayment`'s |
| Not done sheet | The four reasons | Pick a new day, then Move and text the customer | `NotDoneDialog`'s, plus NEW "Pick a new day", "Later", one consequence line |
| Book a job / Send a quote sheets | The customer, then the service | Book and text / Send | the office's New job and quote words |
| Schedule | The week; Ryan's people picker | none | the Schedule's |
| More | The office door: Jobs, Quotes, Invoices (admin: Reports, Settings) | none | the admin rail's |

## What the screens do about the ten patterns

1. One list with one "now": the next-visit card is set apart; the rest is the admin's Today groups.
2. One-line day summary with progress: the header line and a thin bar.
3. Contact and Directions as labelled equals: three outline buttons under the street.
5. Pinned bottom bar: `ActionBar`, one orange primary, over the tab bar.
6. Bottom sheets for the quick jobs: `FieldSheet` (grabber, a short title, one line, rows, one primary, a quiet Cancel, a light veil).
7. The exact words before On my way is sent: shown from the job flow's own text. The minute chips Jobber has are NOT built (they need Hannah's yes).
8. The likely payment as one pinned button, the rest a flat list.
9. One "+" with labelled choices (three, not seven).
4 and 10 are held: a verb row would duplicate the pinned bar, and "Updated 8:14 am" is a new word.

## NEW words kept (flag for Hannah)

"Pick a new day", "Later", the line "It stays on its job as Not done, and the reason is kept.", "5 visits, 1 done." (the context line), "Copy" and "Copied" on the gate code (a plain control label), "Working now". Everything else is an existing admin, job-flow or approved word.
