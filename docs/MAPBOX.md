# Mapbox drive times

Road minutes for the scheduler's offers (Find a time, the customer's day step, a drop's check) come from the Mapbox Matrix API. A straight-line estimate
always backs them up. Design: `docs/plans/2026-11-25-scheduler-design.md` section 3. The owner's rule: Mapbox stays free and nobody is billed by surprise.

## The map on screen

From Dec 31 2026 the map people look at (`DayMap`: Home, the Schedule, the team app) is Mapbox's too (`mapbox-gl`, style `light-v11`), drawn with the PUBLIC token `NEXT_PUBLIC_MAPBOX_TOKEN`
(`loadMapLibrary` in `src/components/blocks/day-map-style.ts`). It is read when the app is built. With no token (tests, the e2e harness, a laptop without one), or when Mapbox refuses it, the map is OpenFreeMap through
MapLibre, as before. The token is URL-restricted to trailheadirrigation.com, so localhost and Vercel previews show OpenFreeMap. Mapbox gives 50,000 map loads a month free (mapbox.com/pricing); this is a separate allowance from the drive times below and our stop does not count it.

The rest of this file is about drive times.

## The one door

`src/lib/scheduling/server/mapbox.ts` is the only file that names the Mapbox host or reads the token; `mapbox-sweep.test.ts` fails if anything else does.
`loadOfferInputs` (`src/lib/scheduling/server/offers.ts`) asks it, so `schedule.findTime`, `schedule.check`, `schedule.suggest`, `visits.areaDays`,
`schedule.offerDays` and the booking paths all share it.

## What is sent

- Coordinates (longitude, latitude to five places) of each person's start point (Settings, People, Start point; the centre of Erie for anyone without one, so usually one or two distinct places), the customer's place and at most four booked stops per candidate day, 25 places at most, the start points counted inside the 25.
- The Mapbox token, in the request, never logged. The profile is `driving`; `annotations=duration`.

## What is never sent or kept

- No name, address text, phone, email or visit id. A place with no point (not geocoded yet) is never sent: its pairs are the estimate.
- Nothing Mapbox returns is stored. The only thing written is the usage counter (`provider_usage`, a count per month). Mapbox's terms on storing results could not be
  confirmed, so we assume no.
- Error reports carry a reason and an HTTP status only: no URL, token or coordinate.

## The allowance and the stop

The standard free Matrix allowance is 100,000 elements a month (mapbox.com/pricing, confirmed Dec 14 2026; an element is sources times destinations):
`MAPBOX_MATRIX_FREE_ELEMENTS` in `provider-limits.ts`. **The owner added a card on Dec 30 2026**, so our stop is
`MAPBOX_MATRIX_STOP_ELEMENTS = 80_000`, 80 percent of the free tier. With a card Mapbox bills past its free allowance, so this stop is what keeps the month free.
The counter, the Home row and the tests read that one constant. A month's counter row keeps the stop it was made with, so a new stop counts from the next new row.

Before every call the elements are reserved in one atomic statement; the call is skipped when the month's total would pass the stop and the estimate answers. The
first refusal of a month raises one dismissable Home row ("Mapbox drive times paused for December: the free allowance is nearly used. Estimated times are in use.").
The month turns on the Mountain calendar and starts a new count. A 401 or 403 raises "Mapbox is not answering." once a month. At most 50 requests a minute per
instance (Mapbox allows 60), five requests per matrix call.

## Elements per search

The offer rule reads only three kinds of pair: the customer to a stop and a stop to the customer, and each person's start point to the customer. A search asks
Mapbox for exactly those in two thin requests (the customer to each stop; each stop and each distinct start point to the customer): 2N+S elements for N stops and
S distinct start points, not N squared. Everyone without a start point shares the Erie fallback, so S is 1 until a start is set, and the elements are 7, 17 and 47
for 5, 10 and 25 places as before; with two different start points each search costs one element more (the start points are inside the 25 places, so a search
is never more than 47 elements, 2 x (24 - S) + S, and the caps and the stop below are unchanged). A start point to a stop is never asked (the estimate answers it). A stop to the next stop is always the straight-line estimate, so the Find a time line "Drive times are estimates." shows only when no
asked pair came from Mapbox (`roadTimes` false). `added` minutes are clamped at 0 because the mix can read slightly off.

A failure never blocks an offer, a drop or a booking: an error, timeout, 401, 403, 429, 5xx, a malformed body or a pair Mapbox cannot route answers the estimate.

## New bookings (Dec 28 2026)

A new booking is now asked with the point of the customer's street (`streetPoint`), so its offers, holds and Book ask Mapbox like the office paths do (before, a new
customer had no point and cost nothing). Nothing Mapbox returns is cached, so each step asks again. One offer read is 2N+S elements (N booked stops with a point,
S start points; at most 47). A single booking reads about five times (the day step, a hold on each of three later steps, Book): about 105 elements with ten stops in the
window, 235 at most. A Season Pass with two visits on a day reads about twelve times: about 250, 564 at most. Against the 80,000 stop that is roughly 340 to 760 single
bookings a month before the estimate takes over (which blocks nothing).

## The log

Every call writes one line to the server log (Vercel logs, search "mapbox matrix"): requests, elements, `answered OK` or `failed: <reason>`, and the time taken.
Counts only: no URL, token, coordinate or name.

## Turning it on and off

- On: set `MAPBOX_TOKEN` (Vercel, server only). It must be a SECRET token (`sk.`...) with no URL restriction, NOT the public map token (`pk.`...), and the account
  has a card (Dec 30 2026), so our monthly stop is the cap on the bill.
- Off: unset `MAPBOX_TOKEN`, or set `MAPBOX_ENABLED` to `false` in `provider-limits.ts`. Nothing is called, counted or alerted. Tests and the e2e harness have no token.
- `MAPBOX_TIMEOUT_MS` from the design is not read: the wait is `DRIVE_TIMEOUT_MS` (1500) in `src/lib/scheduling/drive-times.ts`.
