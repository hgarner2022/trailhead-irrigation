# The Schedule's Unscheduled list and map (Dec 31 2026)

## In plain words

**What pressing the live map does today:** pressing a dashed circle does nothing. Pressing a numbered pin opens that visit. Pointing at a circle rings it and shows no name. Pressing a row in Unscheduled does nothing; only its Schedule button works.

**Mapbox?** The map is not Mapbox. It is a free map called OpenFreeMap (Mapbox only works out driving times). **Keep it.** The trouble was what the screen did, not the map.

**Proposed (Storybook pictures, "Screens / Schedule map flow (Dec 31, proposed)"; the live Schedule is unchanged):**

1. The Unscheduled list beside **one** big view: the calendar, or the map when **Map** is pressed. Never both.
2. Press an Unscheduled visit: its Recommended time shows as a dotted block on that day. Press Map and the same visit and day are on the map.
3. Press **Schedule** to put it there. Nothing is placed or texted before that.
4. The arrows at the top are the only day control. The map has no title, day buttons or toggle of its own.
5. To move a Scheduled visit or give it to someone else: press it, then Edit.

**Your yes is needed** before any of this goes on the live Schedule.

## Jobs to be done

| When | Who | Needs to see | Does |
|---|---|---|---|
| A visit just came in | The office | Its Recommended time, what else is that day, where its house is | Presses it, presses Schedule |
| A sitting for visits weeks out | The office | One city (and Preference) at a time, the day filling up | Filters, then takes them one at a time |
| Plans change | The office | The day, who has what | Presses the visit, Edit, picks the day or person |

Both of the first two happen (the owner, Dec 31). No "Schedule all".

## How to schedule well

- **Two weeks out.** The map shows Unscheduled visits for the next two weeks (and those with no Preference) until the list is filtered. The list keeps all of them, later seasons folded.
- **One new visit:** open it from the list and take the Recommended time unless the day says otherwise.
- **Several:** filter one city, stay on one day, add them one at a time until it is full, then the next day. Tell customers 2 to 3 weeks ahead, on purpose, never as a side effect of moving.
- No source found settles "start from a day" against "start from a city". Lawn route guides give each area its own day ([Aspire](https://www.youraspire.com/blog/landscaping-crew-route-optimization-techniques), [Lawnvex](https://lawnvex.com/guides/lawn-care-service-area-planning)), and one irrigation firm builds its winterization schedule ahead and contacts customers 2 to 3 weeks before ([NALP](https://blog.landscapeprofessionals.org/optimizing-operations-scheduling-irrigation-winterizations/)).

## Is every Unscheduled visit in the list? No

Read in the code and probed with a test, not checked on the live data.

- **In:** every Unscheduled visit of a one-off job and of an active Season Pass, including Not done, card failed and prepaid.
- **Out:** canceled and skipped visits, passes not paid for, and **passes from a past season**. On January 1, 2027 a 2026 pass visit that was never done leaves the list. Nothing else shows it as waiting.

## Why many rows have no Recommended

1. A season that opens more than 31 days away is not looked up (today, every spring turn-on).
2. Only the first 50 rows are looked up at once.
3. Their Preference has no open time.
4. The service has no open day in its dates.

**Jev** chooses among open days for up to 20 rows at a time. A row reads "Recommended" whether Jev or the plain rule chose it, so the screen cannot tell you which. Not checked on live.

## What others do

| Product | Unscheduled and map |
|---|---|
| Jobber | Drag a row from the Unscheduled drawer onto a day; pointing at a row lights its pin; Unscheduled pins show while the drawer is open ([new schedule](https://help.getjobber.com/en/articles/new-schedule/), [day view](https://help.getjobber.com/hc/en-us/articles/36603691932951-Day-View-of-the-Schedule-New-Schedule)). The older map assigns a team member to visits picked on it ([legacy map](https://help.getjobber.com/hc/en-us/articles/115009234307)). |
| Housecall Pro | Drag onto a time, then choose whether to notify; unassigned pins are grey ([schedule page](https://help.housecallpro.com/en/articles/6367496-schedule-page-overview)). |
| ServiceTitan | Assign a technician from the map by lasso or right-click ([dispatch](https://help.servicetitan.com/docs/dispatch-track-your-technicians)). |

None of these pages documents dragging on a map onto a day, so the design does not.

## Which map

| Map | Cost for this use |
|---|---|
| OpenFreeMap (now) | Free, no limits, business use allowed, no uptime promise ([terms](https://openfreemap.org/tos/)) |
| Mapbox | Free to 50,000 loads a month, needs a key and a swap ([pricing](https://www.mapbox.com/pricing)) |
| Google | Free to 10,000 loads a month, needs a rebuild ([pricing](https://developers.google.com/maps/billing-and-pricing/pricing)) |
| MapTiler, Stadia | About $20 to $30 a month for business use ([MapTiler](https://www.maptiler.com/cloud/pricing/), [Stadia](https://stadiamaps.com/pricing/)) |

## A separate thing to decide: Google's terms

Not legal advice. The points the map draws are looked up with Google first (`src/lib/places/google-server.ts`, `placePoint`) and saved on the property for good. Google's [service terms](https://cloud.google.com/maps-platform/terms/maps-service-terms) (15.2, 15.3, read Dec 31 2026) say Places content must not be used with a non-Google map, and its latitude and longitude may be kept 30 days. Not changed here.

## What is built

- `_screens/design/ScheduleMapFlow.tsx` and its stories: the proposal, on sample data, on no route.
- `MapPanel`'s `onSchedule` switch (not passed by the live Schedule): one circle per address with a count and name, and a card with Schedule.
- `UnscheduledPanel`'s `compact` worklist and `onChoose`, used only by the proposal: search and one Filter button.
- **One fix goes live if this is merged:** the map no longer jumps back after being moved.

New words on screen: "Unscheduled, next 2 weeks". Not checked on the live site (it needs a sign-in).
