# Scheduling and efficiency: research and plan (for review)

Dec 28 2026. Research only. No code was changed.

## Summary (read this part)

1. Your basic method is right. Leading tools also offer times near other work and let a person decide.
2. One big gap: a new customer's calendar looks only at the town, not the street.
3. So it also never uses real road times (Mapbox) for new customers.
4. Times start on the hour or half hour only. That limits one person to 8 short visits from 9 to 5.
5. We have not checked that Mapbox is really answering on the live site.
6. We cannot yet tell how well a day went. Nothing measures it.
7. Do not expect a huge win. A replay of 2026 found that picking nearby days saved about 3% of driving between stops.
8. That replay is one season, with assumed hours. Busy seasons may gain more. Measure it.
9. First: check the settings and Mapbox. Second: use the street. Third: record and report.
10. Nothing here moves a visit or texts anyone by itself. No "Schedule all".

"Inference:" marks my own conclusion. "Our code" marks a value or fact read from this repository.

## How it works today

| Piece | What it does (our code) |
|---|---|
| Choosing times (`offer.ts`) | Finds open half-hour starts where the visit, and the drive before and after, fit the person's day |
| Ranking (`score.ts`) | 6 points per day of waiting, 1 per added drive minute, a tiny amount for late in the day. Lowest wins "Recommended". Repairs favour soonest (20 per day) |
| Drive cushion (`offer.ts`) | At least 10 minutes. Otherwise drive time plus a quarter, rounded up to 5 |
| Drive time (`drive-times.ts`, `mapbox.ts`) | Mapbox road times when it can. Otherwise a straight line guess |
| Season Pass | Visits wait in Unscheduled. A person schedules each one |

## What other tools do

| Product | What it does | When | Who decides |
|---|---|---|---|
| Jobber booking | Can limit offered times by drive time from the customer's address, or by a fixed gap ([help](https://help.getjobber.com/hc/en-us/articles/13808363916951)) | At booking | Owner sets the rule |
| Jobber routes | Reorders only visits with no set time, by road distance, up to 7 days at once ([help](https://help.getjobber.com/en/articles/route-optimization-new-schedule/)) | When asked | Office |
| Jobber routes, older screen | Office keeps a master order, often grouped by weekday ([help](https://help.getjobber.com/en/articles/how-to-route/)) | Ahead of time | Office |
| Housecall Pro | Reorders one person's day, shows time saved, lets you lock jobs, and asks whether to tell customers ([help](https://help.housecallpro.com/en/articles/14093813-optimize-by-drive-time)) | When asked | Office. Top plan only |
| ServiceTitan bulk routing | Assigns and orders many jobs for one goal. Keeps dates and arrival windows. Nothing changes until Apply ([help](https://help.servicetitan.com/docs/assign-and-optimize-jobs-in-bulk-with-advanced-route-optimization)) | Planning | Office |
| ServiceTitan Dispatch Pro | Suggests or automates who goes where. The vendor reports 6% less drive time in one place and 10% in another ([page](https://www.servicetitan.com/features/pro/dispatch)) | Live | Office chooses how automatic |
| Google Route Optimization, Mapbox Optimization | Engines that plan routes with time windows ([Google](https://developers.google.com/maps/documentation/route-optimization/overview), [Mapbox, still a beta](https://docs.mapbox.com/api/navigation/optimization/)) | On request | Whoever builds on them |

How these tools choose which times a customer sees is already covered in section 4 of the Jev research (branch `jev-research`, `docs/plans/2026-12-27-jev-research-and-architecture.md`).

Inference: route tools mostly help when visits have no promised time. You give every customer an exact time, so the gain has to come at the moment of booking.

## What research and other operators say

| Idea | What was found | How much to trust it |
|---|---|---|
| Fit each new booking into the day where it adds least ("insertion") | A standard method. A well known 1987 test found it gave very good results ([Solomon, summary page](https://ideas.repec.org/a/inm/oropre/v35y1987i2p254-265.html), not read in full) | Good. This is what our score does |
| Offer only certain time slots in certain areas | In a Dutch grocery delivery simulation, this cut delivery cost about 9 to 10% against offering every slot everywhere. Offering no time slot at all cut about 19% ([Agatz and others, 2008](https://repub.eur.nl/pub/12245/ERS-2008-022-LIS.pdf)) | Peer work, but groceries, 2-hour slots, far more orders than you |
| Label the efficient time ("green label") | Steers choice about as well as a price discount. No numbers in what I could open ([Agatz, Fan, Stam](https://repub.eur.nl/pub/133771), [full page](https://scholarlypublications.universiteitleiden.nl/access/item%3A3243915/download)) | Direction only |
| Suggest a day when the crew is already nearby | One blowout company does this and lets the customer pick another ([FAQ](https://tricitiesblowouts.com/faq)) | Practitioner |
| Route blowouts by neighbourhood | Common. One company notes a street is rarely finished in one pass, because people need other dates ([Rainmaster](https://www.rainmasterlawn.com/post/irrigation-system-blowout-faq)) | Practitioner |
| Sell a route, not a time | One company gives no appointments at all ([FAQ](https://idblowouts.com/faqs/)) | Practitioner. Breaks your exact time promise |
| Build the season's list early, keep daily slack | One landscaper schedules all contracted clients ahead, tells them 2 to 3 weeks before, and keeps spare time each day ([NALP](https://blog.landscapeprofessionals.org/optimizing-operations-scheduling-irrigation-winterizations/)) | Trade association article |
| Start-ups by neighbourhood | Advised by a contractor in [NALP](https://blog.landscapeprofessionals.org/maximizing-your-efficiency-during-spring-irrigation-startup-season/) | Trade association article |
| Blowouts per day | One software vendor works an example of about 8 homes in 8 hours: 45 minutes on site, 15 driving ([ContractorPlus](https://contractorplus.app/blog/sprinkler-blowout-pricing)) | Vendor example, not measured |
| Overbooking | I found nothing for home service visits | Inference: do not overbook. You promise exact times |

## What we should leave alone

- The score at booking. It is simple and explainable.
- Exact times, and a person scheduling every Season Pass visit.
- Nothing moving or texting by itself.
- No AI in the customer's booking path.
- Counting the drive out and back for an empty day.

## The gaps

| Finding | Our code today | Gap | Likely gain |
|---|---|---|---|
| Use the customer's address when offering times (Jobber does) | Booking form (`bookingOffers`), Season Pass calendar, checkout (`offerDaysWith`) and the final booking check (`bookings/create.ts`) send the town only. `schedule.slots` has no address field | Two homes in one town count as 0 minutes apart. Mapbox is never asked. Office screens and customer Reschedule do use the address | Unknown. Inference: the most important fix, and also protects against gaps that are too tight |
| Real road times | `mapbox.ts`. Falls back to the guess without saying so to customers | Live success not checked (a rejected key would put a warning on Home). Stops at 5,000 lookups a month until a card is added (Mapbox's free amount is 100,000, per [our notes](../MAPBOX.md)). The counter counts attempts, not successes | Unknown |
| Don't run out of Mapbox | Each search can use up to 47 lookups (our code). Nothing is remembered between searches | Inference: the 5,000 could run out in a busy month, mostly from Unscheduled suggestions (up to 50 visits) | Avoids silently falling back |
| Packing the day | Starts every 30 minutes (`GRID_MINUTES`) | From 9 to 5, one person: at most 8 visits of 30 minutes, or 5 of 60. A 15 minute step would allow 11 and 6 (my calculation from our rule; no other drive) | Real only in full weeks, and only if work and driving fit |
| Know where each person starts | Settings, People, Start point. Empty means the centre of Erie | I could not see whether they are filled in | Small to medium |
| Right visit lengths and daily limits | Settings. Starting values: blowout 30 minutes, turn-on 60 to 120, repair 60 | I could not see the live values. Wrong lengths spoil every other number | Unknown, possibly large |
| Cost of getting home | A visit added at the end of a day counts only the drive to it, not the longer drive home (`personSlots`) | Inference: slightly favours far visits at the ends of a day | Small. Fix only if the report shows it |
| Order of a day | `order-day.ts` orders only visits with no time, starting from the busiest town, not the person's start | No screen to ask for a suggested order | Small, since most visits have exact times |
| Grouping a town into days | The score leans toward same town. Unscheduled can group by town | No "Erie days" | Grocery study above suggests up to about 10%, in a very different business |
| Measuring | Nothing | See below | Lets every later choice rest on facts |

## What to measure

| Measure | Plain meaning | Can we compute it today? |
|---|---|---|
| Visits per person per day | How full a day is | Yes |
| Drive minutes per visit | Planned driving divided by visits | Yes, as an estimate, from addresses and times |
| Share of the day on site | Visit lengths against working hours | Planned yes. Actual no: we record "On my way", not arrival |
| Same town share | Days that stayed in one town | Yes |
| How far ahead a day fills | Booking date against visit date | Yes |
| Rules overridden | Office booked despite a warning | Yes, recorded when a visit is moved |
| Was "Recommended" taken | Did the customer or office follow it | No. We do not record what was recommended |
| Real road times used | Share of searches Mapbox answered | No |

For comparison, ServiceTitan calls 60 to 80% of the day on paid work strong, and 3 to 5 jobs a day usual ([blog](https://www.servicetitan.com/blog/field-service-metrics)). That is mostly longer work than a blowout.

## Reading customer notes

- I found no proof that Jobber, Housecall Pro or ServiceTitan turn a customer's free text into a scheduling rule. Their AI mostly books calls and suggests who to send.
- Inference: it can help with notes like "after 3" or "gate is locked Mondays".
- Inference: what goes wrong is "next week" read from the wrong date, "not Friday" read as "Friday", and old notes treated as current.
- So: the assistant suggests a fact, shows the customer's own words beside it, and a person presses Accept. It never changes a visit.
- This matches the Jev research (branch `jev-research`).

## The plan

Sizes are rough working days and do not count your review. "Screen" means you would see a Storybook picture first.

| Step | What is built | What you would see | Size | Screen |
|---|---|---|---|---|
| 1 | Check the basics. Look for "Drive times are estimates." in New job with an existing customer. Check start points, visit lengths and daily limits. Count homes with no map point | A short list of what to fix | Half a day | No |
| 2 | Offer and check times from the customer's street, not the town. Look it up on the server, store nothing before booking. Straight line first; add Mapbox with remembered answers so the allowance lasts. Count successes and failures | Same booking screens. Recommended falls on days that are truly close by | 2 to 3 days | No |
| 3 | Record what was recommended and what was taken | Nothing yet | 1 day | No |
| 4 | An efficiency page for the office: the measures above, by week | A new report | 2 to 3 days | Yes |
| 5 | Starts every 15 minutes, only after step 2 and only if step 4 shows full days losing room. **Built Dec 28 2026** for fall blowouts, a setting (`settings.startEvery`), ahead of step 4. The saved Most per day for blowouts still caps the day (10 gives 10 of the 11 that fit 9 to 5) | Times like 9:45 | 1 day | No new screen, but see decision 1 |
| 6 | For the rush: in Unscheduled, show which day is already in a town, and offer it on the row. Suggest only | "Erie already on Tuesday" | 2 days | Yes |
| 7 | "Check tomorrow": flags tight gaps and backtracking and suggests an order. Changes nothing | A note on tomorrow | 2 to 3 days | Yes |
| 8 | Suggest facts from customer notes, a person accepts | A suggestion with Accept | 3 to 4 days | Yes |

Choices I made for you:

- Keep the score numbers (6, 1, 0.01, 20) until step 4 has one season of real days.
- Keep the 10 minute cushion.
- No overbooking.
- No outside route engine. You have few visits and exact times.
- Step 2 goes before step 5. Tighter starts on town-only guesses could promise times that cannot be met.

## Decisions for you

| # | Question | My recommendation |
|---|---|---|
| 1 | May customers see times like 9:45, if it fits more visits? | Yes, but only in blowout season, and only if the report shows full days |
| 2 | How long may "Recommended" push a customer later to save driving? Today one day of waiting equals 6 minutes of driving, so a day 3 days later wins if it saves more than 18 minutes | Keep it. It is only a suggestion and every open time stays available |
| 3 | In the rush, may customers be shown fewer times, only on their town's days? | Not yet. Start with "Recommended" and the office hint in step 6 |
| 4 | Will you add a card to the Mapbox account, so the monthly stop rises from 5,000 to 80,000 lookups (still under the free 100,000)? | Yes, before spring |
| 5 | May an assistant read customer notes and suggest facts for a person to accept? | Yes, after steps 1 to 4 |

## Could not find or not verified

- Whether Mapbox answers on the live site.
- Your live visit lengths, daily limits and start points.
- Numbers for how much a "Recommended" label changes choices.
- An independent study of town or zone days for small service firms. The percentages I saw were vendor marketing.
- A measured blowouts per day figure.
- How often AI misreads scheduling notes.
- Irrigation Association or Lawn & Landscape guidance on routing.
- OptimoRoute, Route4Me, Routific, Workiz, FieldPulse and Service Fusion: I saw search summaries only and opened none of their pages, so they are not compared here.
- The 2026 replay is in `docs/plans/2026-11-18-scheduling-engine-design.md`, section 9. It used assumed working hours, straight line distance and one season.

## Decisions taken (Hannah, Dec 28 2026)

1. **Times like 9:45: yes**, only in blowout season and only if the efficiency report shows full days losing room.
2. **How hard Recommended steers: keep it** (one day of waiting equals 6 minutes of driving) until a season of real days is measured.
3. **Fewer times by town in the rush ("town days"): not built.** The question was not clear as asked ("I don't know what town days are"), and the recommendation was already "not yet". Explained to her in plain words the same day (in the rush, a customer in Erie would be offered only the days we already work in Erie), and she agreed with the recommendation: not built, customers keep seeing every open time with the best one marked Recommended. Raise it again only with a picture and only if the report shows the rush needs it.
4. **A card on the Mapbox account: yes**, before spring. Hers to add; then `MAPBOX_MATRIX_STOP_ELEMENTS` goes to 80,000.
5. **An assistant suggests facts from customer notes, a person accepts: yes**, after steps 1 to 4.

She chose to start with steps 1 to 3.

## Step 1, the live check (Dec 28 2026, read in the live admin, nothing changed)

| What | Found | To do |
|---|---|---|
| Real road times (Mapbox) | Answering. New job for an Erie customer listed times with "+3 min driving" and no "Drive times are estimates." line (`FindATime` draws that line only when the answer is an estimate). Home has no Mapbox warning row. One search only | The card on the Mapbox account before spring (decision 4) |
| Ryan's start point | Empty, so every empty day is costed from the centre of Erie | The owner fills it in Settings, People |
| Ryan's week | Monday to Friday, 9:00 am to 5:00 pm. Most per day: 8 turn-ons, 5 inspections, 10 blowouts, 4 repairs | See the next row |
| Blowouts per day | 30 minutes each. With the 10 minute least gap and starts only on the half hour, two blowouts in a row start an hour apart, so one person fits 8 from 9 to 5 and the saved limit of 10 is never reached (our rule: `gap`, `GRID_MINUTES`). Starts every 15 minutes would fit 11, every 10 minutes 12 | This makes decision 1 (times like 9:45) worth more than the table above says: it is the difference between 8 and 11 blowouts a day, before any driving |
| Visit lengths | Repair 2 hr and Water efficiency 1 hr 30 min (the owner decided 60 minutes for both on Dec 26; the live rows were never changed). Blowout 30 min, turn-on 1 to 2 hr, inspection 1 hr 30 min | The owner sets the two lengths in Settings, Services |
| Blowout dates | Nov 1 to Nov 30 on live (the seed is Oct 1 to Nov 15) | The owner's, already on her list |
| Homes with no map point | Not readable from the admin | Counted when step 2 is built |
