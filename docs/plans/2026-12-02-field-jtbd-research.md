# The field app: jobs to be done, from what field people say

Date: Dec 2 2026. Status: research only, nothing designed or built. Why: Hannah's verdict on the field navigation ("what even is this, My day, Schedule? What do they NEED?"). The Dec 1 docs were built from vendor help pages. This one is built from what techs and owner-operators wrote themselves, and it says plainly where that evidence is thin.

## Summary

Two people use the phone. A TECH answers only for his own stops. RYAN answers for everyone's day and also works his own stops.

**Top 10 jobs, ranked by how often times how much it hurts today**

1. Both: finish a stop (done, paid, a note or photo) in one or two presses and drive on.
2. Both: know the next stop: where, how to get in, what to expect.
3. Both: keep working with no signal and never lose what was entered.
4. Ryan: the phone rings mid-job; find that customer and their history in seconds.
5. Ryan: book or move a visit from the truck, seeing which days have room.
6. Both: tell the customer "on my way" and trust that it went.
7. Ryan: see what needs him (new requests, unanswered texts, a tech's problem, a failed payment) in ONE list he clears two or three times a day.
8. Both: find out at once when the day changed (a stop added, moved, canceled).
9. Ryan: send a simple quote from the truck in under five minutes.
10. Both: at the door, see the yard's facts and what was done last time.

**Recommended navigation (structure B below)**

- ONE place for work, called **Schedule**. It opens on today, the next stop on top. A day strip goes to tomorrow or any day, and a Today button snaps back. "My day" and "Schedule" as two places is the mistake: reviewers describe one schedule that should open on today, and they distrust apps where two lists show the same jobs.
- A second place, **Inbox**: everything that needs an answer. For the tech it holds only changes to his day and notes from Ryan. For Ryan it is "what needs me".
- Ryan only: **Search** (a customer by name, street or phone) and **More** (Customers, Jobs, Quotes, Invoices, the link to the desk admin). "+" in the header: New job, New quote, New customer.
- Tech: two places (Schedule, Inbox). Ryan: four (Schedule, Inbox, Search, More). Same skeleton, same screens for a stop.
- Home is the Schedule for both. Ryan's has a person switch (Me, each tech, Everyone) with one line per person ("Tech Two: 9 of 22 done, 1 past its window"). His "needs me" list is NOT his home, because owner-operators say they batch office work between jobs; it is a badge on Inbox.

**Not on the phone:** settings, the price list, message templates, reports and exports, time edits and payroll, building a season's route, long multi-option proposals.

**Evidence quality:** good on pain (1,694 app reviews read and counted), fair on context (one academic field study, two vendor surveys), weak on irrigation and on small teams (the trade forums could not be opened). The navigation is my inference from those jobs. Ten questions for Ryan and a tech are at the end; they decide the points marked "inference".

---

## 1. What was read, and what could not be

Labels used below: **[source]** one named source says it; **[several]** several independent sources agree; **[inference]** my reasoning, no direct source.

| Source | What it is | Read? | Weight |
|---|---|---|---|
| App Store reviews: Jobber, Housecall Pro, ServiceTitan Mobile, ServiceTitan Field, Workiz, FieldPulse, Service Fusion | 1,694 unique reviews pulled from Apple's public review feed (most helpful and most recent, 5 pages each), keyword-counted, then read by theme | Yes | Strong for pain. Skewed: about 214 reviewers write as owners, only about 19 say they are a tech or employee. ServiceTitan reviews are mostly techs at large HVAC and plumbing shops |
| Johnston and Pickrell, "Designing for Technicians Working in the Field: 8 Usability Heuristics for Mobile Application Design", OzCHI 2016 ([PDF](https://opus.lib.uts.edu.au/bitstream/10453/106060/4/ozchi2016-short-library-version.pdf)) | Researchers rode with 8 field technicians between jobs, about 25 hours of interviews and observation | Yes, in full | Strong method, small sample, not irrigation, Australian |
| ServiceTrade 2026 Technician Insights Survey ([summary](https://servicetrade.com/?p=75220)) | 800+ technicians, vendor-run, method not published on the page | Summary only | Medium. Commercial trades, vendor framing |
| Salesforce survey of 350 mobile workers ([post](https://www.salesforce.com/blog/mobile-worker-research/)) | Vendor survey | Yes | Low to medium |
| Jobber community thread, "How do solo contractors manage estimates, communication and jobsite work all at once?" ([thread](https://community.getjobber.com/discussions/entrepreneurship-forum/how-do-solo-contractors-manage-estimates-communication-and-jobsite-work-all-at-o/13467)) | Owner-operators answering each other | Two replies read (12 exist, the rest need a sign-in) | Medium: real voices, but on a vendor's forum |
| Window cleaning forum, "Any entire days workflow" ([thread](https://community.windowcleaner.com/t/any-entire-days-workflow/52629)) | Owner-operators describing a whole day | Yes | Medium: another trade, same shape of business |
| NN/g, "Basic Patterns for Mobile Navigation" ([article](https://www.nngroup.com/articles/mobile-navigation-patterns/)) | Published UX guidance | Yes | Strong for the pattern choice |
| LawnSite irrigation threads on blowouts per day | Trade forum | **No.** The site asks automated readers to pay (HTTP 402). Only a search engine's summary of the threads was seen | Weak: numbers only, flagged where used |
| Reddit (r/Irrigation, r/sprinklers, r/lawncare, r/sweatystartup, r/HVAC, r/Plumbing) | | **No.** Blocked for this tool and the browser pane | None. This is the biggest hole |
| Capterra, G2, TrustRadius | | **No** (403) | None |
| Irrigation trade press on a tech's day; Irrigation Association service-call training | | Nothing usable found | None |

App review feeds (anyone can open them): `https://itunes.apple.com/us/rss/customerreviews/page=1/id=<id>/sortby=mostrecent/json` with ids Jobber 1014146758, Housecall Pro 692833651, ServiceTitan Mobile 1037989976, ServiceTitan Field 1629928933, Workiz 1469769810, FieldPulse 1575955293, Service Fusion 1042544405.

**On quoting.** Reviewers' words are theirs, so evidence below is paraphrased closely and each line names the app, the stars and the date so the review can be found in the feed. One line is quoted word for word because no paraphrase carries it: a Jobber reviewer (1 star, Aug 6 2026) on extra steps: "trying to send updates to customers in 100 degree Florida heat with gloves on".

### What reviewers talk about (keyword counts over the 1,694 reviews)

A crude count (a review matches if it uses the words), but it shows where the heat is.

| Theme | Reviews | Of those, 1 to 3 stars |
|---|---|---|
| Slow, crashes, freezes, logs me out | 378 | 339 |
| Payment and invoice at the job | 297 | 170 |
| Schedule, calendar, day or week view | 223 | 92 |
| Estimates and quotes | 198 | 105 |
| "Have to use the desktop / computer / office" | 174 | 101 |
| Photos | 165 | 125 |
| Too many clicks, taps, steps, typing | 164 | 120 |
| Texting or calling the customer, on my way, notifications | 111 | 81 |
| Maps, directions, route | 102 | 58 |
| Notes and history | 89 | 57 |
| Timer, clock in | 60 | 40 |
| Search, finding a customer | 55 | 29 |
| Offline, no signal | 51 | 41 |

Reading: speed and reliability outrank every feature. Schedule is the most-praised thing (131 of 223 mentions are 4 or 5 stars): it is the reason people open the app. Photos, extra steps, notifications and offline are almost all complaints.

## 2. The day, by kind of day

| Day | Shape | Source |
|---|---|---|
| Fall blowouts | 12 to 30 short stops for one person with a tow-behind compressor; one poster's best day was 32 with a helper; a good route is the difference | LawnSite threads as summarised by a search engine, posts 10 to 20 years old **[source, weak]**. Ryan's real number is question 1 |
| Spring turn-ons | Fewer, longer stops (Trailhead's own catalogue: 60 to 120 minutes by zone count); each can turn into a repair | Trailhead's service list; the repair turn is **[inference]** |
| Repair calls | 3 to 6 stops; diagnose, price it at the door, fix or come back with parts | **[inference]** from the job postings found (estimate on site, record parts used); no tech's account found |
| Installs | One site all day or several days; the phone is for photos, a question, a change order | **[inference]** |

What changes between a 25-stop day and a 4-stop day: on the long day the same three presses (next stop, on my way, done and paid) happen 25 times, so each extra press costs 25. On the short day the stop itself is deep (history, a quote, parts, a return visit) and the list is trivial.

## 3. The jobs

Frequency: **H** many times an hour on a route day, **D** a few times a day, **W** weekly or less. Pain is how badly today's apps do it, from the reviews.

### 3.1 The tech (his own stops only)

| # | When ... I want to ... so I can ... | Freq | Where he is | Evidence | Pain today |
|---|---|---|---|---|---|
| T1 | When I finish a stop, I want to mark it done, take the payment and add a note or photo in one or two presses, so I can drive on | H | In the yard or at the door, hands wet or gloved | ServiceTitan Field 2 stars Feb 24 2026: closing a job went from 2 clicks to 6. ServiceTitan Field 1 star Oct 3 2026: simple tasks take too many taps. Service Fusion 2 stars Mar 31 2022: waiting on photo uploads adds an hour a day. Housecall Pro 2 stars Sep 23 2024: photos never upload the first time. UTS study: techs type short notes on the phone and write the real report later at a desk because of the small keyboard **[several]** | Very high |
| T2 | When I leave a yard, I want the next stop's street, the way in and what the job is, so I can go without opening anything | H | In the cab, about to drive | Housecall Pro 3 stars Jun 18 2018: has to open every entry to see the address. Housecall Pro 3 stars Jul 24 2026: a wrong address is found only after driving there. Jobber 3 stars: the map link sent crews to wrong places. UTS: how to get into a site was named by techs as important practical information **[several]** | Medium to high |
| T3 | When I have no bars (a basement shutoff, a rural road), I want the app to keep my day and save what I enter, so I do not redo it | D, and H on a bad-signal route | Basement, mechanical room, edge of town | Housecall Pro 1 star: with no connection none of your information opens. Housecall Pro 3 stars Jul 8 2026: do not make my jobs vanish when signal drops. Jobber 2 stars Jul 7 2026: no offline caching. Service Fusion 2 stars Aug 24 2021: needs offline notes that sync later. UTS heuristic 6: drivers lost over an hour of entries that were not saved on the device **[several]** | Very high |
| T4 | When I head to a stop, I want to tell the customer I am coming with one press and know it went, so nobody is surprised | H | In the cab | Jobber forum (travisshepherd): a pre-saved on-my-way press before putting the truck in drive. Housecall Pro 1 star Nov 12 2020: customers never got the on-my-way text and the app kept no record of the press. Jobber 1 star Aug 6 2026: the gloves line above **[several]** | Medium |
| T5 | When my day changes, I want to be told and see it in my list at once, so I do not miss or double a stop | D | Anywhere | ServiceTrade: 44% of techs name poor scheduling or last-minute changes, 45% miscommunication with the office. Housecall Pro 2 stars Jan 10 2020: a notice of a new job arrives but the schedule does not show it. Housecall Pro 2 stars Sep 23 2024: notices go to the tablet, the phone is the one in the pocket **[several]** | High |
| T6 | When I am at the door, I want what was done here before and the yard's facts (controller, backflow, shutoff, zones, dog), so I do not hunt or ask | H on turn-ons and repairs, lower on blowouts | At the door, in the yard | UTS heuristic 4: give techs the history of the site, other techs' visits included. ServiceTrade: 32% name missing work-order information. Housecall Pro 2 stars May 25 2019: needs history to know what was done and who did it. Housecall Pro 1 star May 30 2024: past work orders cannot be searched. Jobber 5 stars: crews no longer waste time in houses looking for things **[several]** | High |
| T7 | When I start the day, I want the whole shape of it (how many, where, anything odd), so I can load the truck and pace myself | D (morning) | Kitchen, yard, cab | Housecall Pro 3 stars Jun 18 2018; Jobber 5 stars (several ways to view your day). Thin: mostly **[inference]** | Low |
| T8 | When I want to plan my week, I want tomorrow and the days after, so I know what is coming | D to W | Evening, lunch | Housecall Pro 5 stars Aug 1 2025: techs need the month view admins have. Housecall Pro 3 stars Aug 31 2026: techs had no week view. Housecall Pro 1 star Sep 26 2026: can see only the next job, the calendar is broken. Housecall Pro 5 stars Dec 3 2023: wants Today on the week view to jump to the current day. Housecall Pro 2 stars Jun 18 2021: the calendar has no Today button **[several, one app]** | Medium |
| T9 | When something cannot be finished (a part, no access, a bigger problem), I want to say so with a photo so the office picks it up, so it is not lost | D | In the yard | UTS: jobs get deferred to another visit when information is missing; techs skip detail when they do not know what a note is for (heuristic 7). ServiceTitan Mobile 1 star Dec 12 2022: cannot move to the next job while waiting on a landlord **[source]** | Medium |
| T10 | When I have a question, I want to reach Ryan fast, so I am not stuck in a yard | D | In the yard | ServiceTrade 45% miscommunication. Housecall Pro 4 stars Apr 18 2022 (an employee): mostly uses his personal number. For a two-person team this is probably a phone call **[inference]** | Unknown: question 8 |

Not found in the evidence for a tech: wanting customers, invoices, reports or a pipeline on his phone. A Jobber forum request asks for the opposite: each tech should see only his own jobs.

### 3.2 Ryan in the truck (everyone's day, and his own stops)

Ryan has every tech job above for his own stops. These are the ones only he has.

| # | When ... I want to ... so I can ... | Freq | Where he is | Evidence | Pain today |
|---|---|---|---|---|---|
| R1 | When a customer calls or texts while I am on a job, I want their record (who, where, what we did, what they owe) in seconds, so I can answer like I know them | D, hourly in season | In a yard, phone in one hand | Housecall Pro 5 stars Apr 2 2026: names looking a customer up fast when they call among the first daily uses. FieldPulse 1 star Feb 28 2025: cannot find a client by address, phone or neighborhood, only by full name. Housecall Pro 3 stars Nov 4 2026: customer search is the most frustrating part. Housecall Pro 1 star Jan 24 2020: client details and history are hard to reach quickly. Window cleaning forum (Denver13): out working with his helper while taking calls, scheduling and replying to texts **[several]** | High |
| R2 | When that caller wants a day, I want to see which days have room and book it, so I do not call back tonight | D | Same | Jobber 2 stars Aug 8 2022: the main use of the app is taking calls on the go and scheduling, and you must tap each date to see openings. Jobber 3 stars Jan 31 2026: wants to see where there is space to book. Housecall Pro 1 star May 27 2026: after making a job, scheduling it takes five more steps through other screens. Salesforce: an appointment takes 17 minutes to make, 15 to change **[several]** | High |
| R3 | When messages, requests and accepted quotes pile up while I work, I want one list of what needs me, so I can clear it between jobs and miss nothing | D (2 or 3 sittings) | Cab, lunch | Jobber forum (travisshepherd): two or three set windows a day for replies; answering with equipment running ruins the work. Window cleaning forum (Denver13): refreshes email and Facebook messages all day; (Infinity): voicemail tells callers to text, replies within a day. Jobber 5 stars Sep 13 2026 (owner-operator): a client accepted an estimate while he was slammed and he could not get back to them. Housecall Pro 1 star May 19 2026: messages show only on the desktop, no phone notice **[several]** | High |
| R4 | When I am at a yard and they ask "how much", I want to send a simple quote from saved prices in a few presses, so the job is won before I leave | D in repair season | At the door, in the cab | Jobber forum (travisshepherd): templates, numbers in, sent from the truck in under five minutes; an hour of quote paperwork at night puts you behind. Jobber 3 stars Jun 21 2025: quoting in the field must be a few clicks; long quotes are faster on a computer. ServiceTitan Field 2 stars Jan 13 2026: too many clicks to make an estimate **[several]** | High |
| R5 | When the day goes wrong (rain, a long repair, a sick tech), I want to move a stop, hand it to someone else or push the day, so customers are told and nothing is dropped | D to W | Cab | Jobber 4 stars Apr 14 2023: wants to move a whole day to another day at once. Jobber 4 stars: change routes or job details without tracking down crews. Housecall Pro 3 stars Jan 5 2024: wants cancel, reschedule and reassign straight from the schedule **[several]** | Medium to high |
| R6 | When I am between my own stops, I want to see where each person is in their day (done, behind, stuck), so I know if I must step in | D | Cab | Jobber 5 stars Mar 3 2021: runs and tracks employees from another city. Housecall Pro 3 stars Jul 13 2021: wants all techs shown at the top of the day again. Housecall Pro 3 stars Jun 12 2021 (owner): invented a fake tech so canceled calls show at a glance. No small-team owner describes this in his own words: the need is **[inference]** from Hannah's brief plus these three | Unknown: question 5 |
| R7 | When a tech hits a problem on his stop, I want to see that stop (the photo, the note, the customer) and decide, so the tech keeps moving | D to W | Anywhere | ServiceTrade 45% miscommunication with the office; UTS: techs phone the office for what the app lacks **[source]**; the screen is **[inference]** | Unknown |
| R8 | When the day ends, I want what was done and what is unpaid today, so no cash or check is forgotten | D | Cab, driveway | Jobber 5 stars: paid on the spot is what he came for. Housecall Pro 3 stars Nov 4 2026: wants payments received and balances visible without exporting **[source]** | Medium |

### 3.3 Ryan at night

| # | When ... I want to ... so I can ... | Freq | Evidence | Phone or desk |
|---|---|---|---|---|
| N1 | When I sit down after dinner, I want tomorrow for each person (order, anything unassigned, anything unconfirmed), so the morning starts clean | D | Thin: owners praise working the weekly schedule on the phone (Housecall Pro 5 stars Dec 3 2023) **[source]** | Phone is enough to look; building a route is desk **[inference]** |
| N2 | When the day's leftovers wait (quotes that need thought, invoices, replies), I want to clear them fast, so I get my evening | D | Housecall Pro 3 stars Jul 26 2019: the app is handy in the field but you still spend an hour or two at the computer each day. Housecall Pro 4 stars Sep 15 2019: wants out of the office for family time but some functions still need the desktop. Housecall Pro 5 stars Sep 22 2018 (one-man crew): the late-night paperwork goes away. Salesforce: over 80% work overtime monthly on admin **[several]** | Both. The pain is being forced to the desk for small things |
| N3 | When the month turns, I want the numbers (revenue, unpaid, what sold), so I can decide | W | Housecall Pro 5 stars May 23 2020 praises seeing sales on the go **[source]** | Desk; a glance on the phone |

Two camps show up among owners **[several]**: some run everything from the phone and say so (Housecall Pro 5 stars: does all of it on the phone; Jobber 5 stars: a phone is all they need in the field), and some say the phone app is thin for an owner (Jobber 4 stars Jan 29 2021: the app is built for techs, not managers; Housecall Pro 3 stars Jan 18 2019: the app loses much of what an owner has on a PC). Nobody in the evidence asks for fewer owner features on the phone. They ask that the daily ones be fast.

## 4. Top jobs, ranked

Score = frequency (3 many times an hour, 2 daily, 1 weekly) times pain (3 very high, 2 high or medium, 1 low). Ties broken by how many sources agree. The scores are my judgment over the evidence above **[inference]**.

| Rank | Job | Who | Freq | Pain | Score |
|---|---|---|---|---|---|
| 1 | Finish a stop in one or two presses (T1) | Both | 3 | 3 | 9 |
| 2 | Next stop: where, how in, what (T2) | Both | 3 | 2 | 6 |
| 3 | Works with no signal, loses nothing (T3) | Both | 2 to 3 | 3 | 6 to 9 |
| 4 | Phone rings: find the customer in seconds (R1) | Ryan | 2 | 3 | 6 |
| 5 | Book or move from the truck, seeing open days (R2, R5) | Ryan | 2 | 3 | 6 |
| 6 | On my way, and know it went (T4) | Both | 3 | 2 | 6 |
| 7 | One list of what needs me (R3) | Ryan | 2 | 2 to 3 | 4 to 6 |
| 8 | Told at once when my day changes (T5) | Both | 2 | 2 | 4 |
| 9 | A quick quote from the truck (R4) | Ryan | 2 | 2 | 4 |
| 10 | Yard facts and last visit at the door (T6) | Both | 2 to 3 | 2 | 4 to 6 |
| 11 | Tomorrow and the week (T8, N1) | Both | 2 | 1 to 2 | 2 to 4 |
| 12 | Is the team on track (R6) | Ryan | 2 | unknown | ? |
| 13 | Flag a problem for later (T9, R7) | Both | 2 | unknown | ? |
| 14 | What is unpaid today (R8) | Ryan | 2 | 1 to 2 | 2 to 4 |

Jobs 1, 2, 3, 6, 8 and 10 are not navigation at all. They are the stop screen and the plumbing under it. Navigation only has to make sure the stop is zero presses away, and that jobs 4, 5, 7 and 9 are one press away for Ryan.

## 5. What the phone does not need

Nobody says "keep this off my phone". What they say is that some work is faster at a desk, and the UTS study watched techs choose the desk for anything long. So this list is **[inference]** from "faster on a computer" and from which jobs nobody mentions doing in the field.

| Leave at the desk | Why |
|---|---|
| Settings: people, hours, services, prices, billing, message templates | Done rarely, wide forms. No reviewer asks for them in the field |
| Reports, exports, the month's numbers beyond a glance | Asked for as "visible", not "on site" (Housecall Pro 3 stars Nov 4 2026) |
| Building a season's route, bulk moves across weeks | Calendar reviewers want to SEE the week on the phone and change a stop; nobody describes laying out a season on it |
| Long, multi-option proposals | Jobber 3 stars Jun 21 2025: long quotes are faster on the computer. The phone needs the short quote only |
| Time edits, payroll | Housecall Pro 3 stars Jan 14 2026 wants admin time fixes on mobile, the only such ask found; low for a two-person team |
| Editing old notes for spelling, tidying records | UTS: techs do write-ups later on a full keyboard |

Also leave out for the tech: customers list, jobs, quotes, invoices, money totals, other people's days (unless Ryan says techs cover for each other: question 6).

## 6. The navigation, derived from the jobs

### What the jobs force

1. **The home screen is the work.** The top-ranked jobs all happen on the next stop. NN/g: a tab bar suits an app with few places; a hub home suits a task app where the user does one thing per session. A tech's session is one thing: the next stop.
2. **Today and other days are one place.** Evidence for one place **[several, mostly one app]**: reviewers ask for a Today button on the week view and a month view for techs; they describe "the schedule" as one thing and complain when it shows only the next job; and they distrust two lists of the same jobs (Housecall Pro 2 stars Sep 23 2024: the tab of open work and the tab of upcoming work disagree about the next job; ServiceTitan Field 1 star Apr 8 2026: today's items missing from the today list). Evidence for two places: none from users. The argument for two is a designer's: today is an action list, the calendar is for looking. That is a difference in how one day is drawn, not a second place. Today can be the action list, and any other day can be a plain list, in the same place.
3. **What needs Ryan is a separate place with a badge, not his home.** Owner-operators say they batch replies into two or three sittings and that answering mid-job ruins the job. A home screen of alerts would put office work in front of the next stop 25 times a day.
4. **Search is a first-class place for Ryan, not for the tech.** The call from a customer is his second most frequent job and the reviews show search failing him.
5. **Words.** In the reviews the words are "schedule" (by far), "my day", "next job", "jobs", "calls", "route". Lawn people say "stops" and "route". Nobody says "My day" as a place name next to "Schedule". Trailhead's own word is "visit", and the admin's Home is already titled "Today". So: the place is Schedule, its title on the current day reads Today, and a row is a visit. Whether Ryan and a tech say "stops" is question 2.

### Three structures compared

| | A: Today / Schedule / Messages / More | B: Schedule (opens on Today) / Inbox, plus Search and More for Ryan | C: Today only; everything else behind search and "+" |
|---|---|---|---|
| Places | 4 for everyone | Tech 2, Ryan 4 | 1 |
| 20-stop blowout day | Fine on Today. But the same visits live in two tabs; "which tab is tomorrow's first stop in?" | Best: next stop is home; tomorrow is one swipe on the same screen | Best for the tech's presses; tomorrow is hidden behind a control |
| 4-stop repair day | Same as B once in the stop | Same; history and quote are in the stop | Same in the stop; booking the return visit needs the calendar, which C buries |
| Ryan's day | Messages is a place, but requests, accepted quotes and tech problems have no home; customer lookup is under More | Inbox holds all that needs him; Search is one press when the phone rings; "+" books | Worst: no badge place for what needs him, no way to glance at the team; search does everything, so every job starts with typing |
| Tech's view | Two of four tabs are nearly empty for him | Two places, both his | Simplest |
| Risk | The exact confusion Hannah named | Inbox must stay small for a tech or it is noise | Ryan ends up back at the desk, the "hour or two at the computer" owners complain about |

### Recommendation: B, one skeleton, two fittings

**Shared by both**

- **Schedule** is home. On the current day: the next visit as the top card (street largest, the way in, On my way), the rest in route order, done ones at the bottom with their money word. A day strip under the title goes to any day; a Today button comes back. Other days are plain lists. A stop opens the same visit screen for both.
- **Inbox** has a badge. Push notices open the thing itself and are also listed here.
- Offline: the day's visits are kept on the phone; done, notes, photos and payments queue and send later, and say so.

**The tech**

- Places: Schedule, Inbox. Nothing else in the bar. His name at the top right opens his hours and Sign out.
- Home: his own visits for today.
- Inbox: only changes to his day ("Added: 480 Briggs St, 2:30"), notes from Ryan, and his own flagged problems with their answers.
- Search: none in the bar. If he can reach a customer at all, it is through a visit.
- Create: no "+". He adds a note, a photo, a "could not finish" reason on a visit.
- Money: only on the visit (Collect).

**Ryan**

- Places: Schedule, Inbox, Search, More. "+" in the header on every screen.
- Home: the same Schedule, opening on HIS visits, with a switch at the top: Me, each person, Everyone. Under it one quiet line per other person: "Tech Two: 9 of 22 done, 1 past its window". A press on the line shows that person's day in the same list. This is the team view, and it is the only thing on his home a tech does not have.
- Inbox is "what needs me", one list, oldest first: customer texts and calls to return, new requests, accepted quotes, a tech's flagged visit, a failed card, a visit past its window. Each row opens its record. Empty reads as the admin's own "Nothing needs you."
- Search: customers by name, street or phone; a result shows the next visit, the last visit, what is unpaid, and Call, Text, New job.
- "+": New job (shows which days have room), New quote (from saved services), New customer.
- Money: on the visit; a day total at the foot of Schedule ("$1,140 done, $190 unpaid"); everything else under More, then Invoices.
- More: Customers, Jobs, Quotes, Invoices, and "Open the admin" for the desk things in section 5.

**Why B**

- It puts the six highest-ranked jobs zero presses from launch for both people.
- It answers the one-place evidence for today and other days.
- It gives Ryan his three own jobs (the caller, the booking, what needs me) one press each without putting them in front of his next stop.
- It lets a tech's app be two places, which matches what techs ask for: their own work and nothing else.
- Same skeleton means one design system and one set of screens.

**Where the recommendation rests on inference, not evidence**

- That Ryan wants his own visits first and the team second (rather than Everyone first). Question 4.
- That a two-person team needs an in-app Inbox for the tech at all, rather than a phone call. Question 8.
- That "Schedule" and "Inbox" are their words. Questions 2 and 9.
- The team line's content (done count, past its window). Question 5.

## 7. Thirty minutes with Ryan and a tech: ten questions

Ask each for the last real time, not for opinions.

1. Walk me through yesterday from the first time you touched your phone to the last. (Then: a peak blowout day last October: how many stops, how long each, what you touched the phone for at each.)
2. What do you call the things on your list: stops, jobs, calls, visits? What do you call the list?
3. Show me the last time you looked at a day other than today on your phone. What were you trying to find out?
4. (Ryan) When you open the app in the truck, what do you want to see first: your next stop, or how everyone's day is going? When did you last need to know where the other truck was, and how did you find out?
5. (Ryan) Tell me about the last time a tech's day went wrong. How did you hear, what did you need to see, what did you do?
6. (Tech) When did you last need something about a visit that was not yours, or a customer you were not at? What for?
7. (Both) The last time a customer called or texted you in the middle of a job: what did they want, what did you look up, where?
8. (Both) How do you two reach each other during the day now, and about what? What gets lost?
9. (Ryan) Where do the things you must not forget live today (a text to return, a quote to send, a check to pick up)? Show me.
10. (Both) What do you still write on paper, type into your phone's notes, or photograph for later? And what do you only ever do at the kitchen table or the desk, and would you want any of it on the phone?

Also watch, do not ask: one hand or two, gloves on or off when they press, where the phone sits while driving, and how many bars in the first basement.
