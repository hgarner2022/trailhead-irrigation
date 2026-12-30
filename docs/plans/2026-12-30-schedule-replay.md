# Schedule replay: last season through the app (Dec 30 2026)

Nothing was changed in Jobber or in the live database. No text, email or charge was sent. No customer details are in this file.

## Fix first: the address search on the live site is not working

- Typing an address on the live site gets no suggestions. Google refuses the request (error 403). The live logs show it five times today, four of them my own tests. A note from Dec 28 shows the same sign, so it is not new.
- Customers can still type the address by hand.
- The cause is one of three things in Google Cloud. I cannot see which from here.
  1. The billing account is not linked to the project the key is in (you believe the account already has a card): https://console.cloud.google.com/billing/linkedaccount
  2. "Places API (New)" is off: https://console.cloud.google.com/apis/library/places.googleapis.com
  3. The key's limits do not allow the website: https://console.cloud.google.com/apis/credentials. The server calls Google as `https://www.trailheadirrigation.com` (or whatever `APP_URL` is in Vercel).

## What I did

- Put 453 visits from April to December 2026 into a throwaway database on this computer, on the real Schedule screen (http://localhost:4710, practice mode on).
- Asked the app, booking by booking, what it would have offered. Compared that with what really happened.

## How sure the numbers are

- **All driving times are estimates** from straight-line distance. They are not road times.
- **The type of each visit is partly guessed.** Jobber does not say which service a visit was. Turn-on and inspection counts are the shakiest.
- 250 of 291 streets were found on the map. The rest sit at the middle of their town.
- 38 visits outside the six towns were left out.

## What works

| | Really happened | App, customer takes Recommended | App, same day as really happened |
|---|---|---|---|
| Driving, whole season (estimate) | 117 hours | 109 hours | 117 hours |
| Days a person worked | 169 | 157 | 160 |
| Two visits at once | 32 | 1 | 5 |
| Not enough time to drive between | 70 | 4 | 2 |
| Outside 9 to 5 | 55 | 6 | 6 |

- The app keeps the calendar clean: almost no double booking or impossible gaps.
- The scheduling tests pass (297 of 297).
- The October blowout rush fits.

## What is wrong or weak

1. **The app barely saves driving once the day is picked.** Same day as really happened: the same 117 hours. The 7% saving only happens if the customer takes the day the app suggests. In the replay every customer did, which will not happen in real life.
2. **About 1 in 6 of the days you really used would not have been offered** (82 to 83% were open). About 3 in 10 of the exact times would not have been. Main reasons: that time was not offered, weekends, visits running past 5 pm, and dates outside a service's season.
3. **Saturdays:** last year had 33 weekend visits. The app offers none as set up in this test (Monday to Friday, 9 to 5).
4. **It fills mornings.** About half of the suggestions are 9:00 or 10:30. Last year the middle start time was about 1 to 2 pm.
5. **Days still mix towns** about as often as before (79 of 157 days, against 84 of 169).

## What to change

1. Fix the address search (above).
2. In Settings, People: set the days and hours you really work. If you work Saturdays or later than 5, add them. In the test, Monday to Saturday 9 to 6 opened about 9 in 10 of your real days.
3. In Settings, Services: check the dates for turn-on, inspection and blowout. Last year had inspections in June and August and some blowouts before Sep 28 (from guessed types).
4. Jev: see below.

## Jev (TypeSafe's Jev, through Vercel)

**Jev is about the same as our rule. It is not better.** (Numbers and how: `docs/JEV.md`, "Tried on real bookings".)

- 437 real bookings: Jev picked our rule's time 434 times. Of the other 3, one drove less and two drove more.
- Over the season that is about the same driving (111.8 hours against 111.6, estimates).
- 100 visits waiting for a day: it changed none.
- It never picked a time that was not open. Every pick passed the rule check.
- Down, slow, no credits or a strange answer: the app keeps our own time and shows nothing.
- It answers in under a quarter of a second.
- All testing cost about 20 cents of the $10.

Jev could help with something our rule cannot do, such as reading booking notes. That is not built.

## Turning things on

| | Card | Where | Settings in Vercel | Cost |
|---|---|---|---|---|
| Google Maps (address search) | You believe it is on the account. Check it is linked | https://console.cloud.google.com/billing/linkedaccount | `GOOGLE_PLACES_KEY` is already set | Probably $0. 10,000 free of each lookup a month, then $2.83 and $5.00 per 1,000 |
| Mapbox (road drive times) | Added | Nothing to do | `MAPBOX_TOKEN` is already set | 100,000 free a month, then $2 per 1,000. The app stops itself at 80,000 |
| Jev through Vercel | Done, $10 added | Nothing to do | `APP_JEV` (`on` or `shadow`). No key | Under 1 cent for 100 questions. The app stops at $5 a month |

Prices read from Google's, Mapbox's and Vercel's pages on Dec 30 2026. I did not check today that Mapbox is answering on the live site.
