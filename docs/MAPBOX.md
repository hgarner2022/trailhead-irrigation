# Mapbox drive times

Road minutes for the scheduler's offers (Find a time, the customer's day step, a drop's check) come from the Mapbox Matrix API. A straight-line estimate
always backs them up. Design: `docs/plans/2026-11-25-scheduler-design.md` section 3. The owner's rule: Mapbox stays free and nobody is billed by surprise.

## The one door

`src/lib/scheduling/server/mapbox.ts` is the only file that names the Mapbox host or reads the token; `mapbox-sweep.test.ts` fails if anything else does.
`loadOfferInputs` (`src/lib/scheduling/server/offers.ts`) asks it, so `schedule.findTime`, `schedule.check`, `schedule.suggest`, `visits.areaDays`,
`schedule.offerDays` and the booking paths all share it.

## What is sent

- Coordinates (longitude, latitude to five places) of the start, the customer's place and at most four booked stops per candidate day, 25 places at most.
- The Mapbox token, in the request, never logged. The profile is `driving`; `annotations=duration`.

## What is never sent or kept

- No name, address text, phone, email or visit id. A place with no point (not geocoded yet) is never sent: its pairs are the estimate.
- Nothing Mapbox returns is stored. The only thing written is the usage counter (`provider_usage`, a count per month). Mapbox's terms on storing results could not be
  confirmed, so we assume no.
- Error reports carry a reason and an HTTP status only: no URL, token or coordinate.

## The allowance and the 80 percent stop

The free Matrix allowance is 100,000 elements a month (confirmed on mapbox.com/pricing, Dec 14 2026); an element is sources times destinations. The constant is
`MAPBOX_MATRIX_FREE_ELEMENTS` in `provider-limits.ts` (one place; a pricing change is a code change). Before every call the elements are reserved in one atomic
statement; the call is skipped when the month's total would pass 80,000 and the estimate answers. The first refusal of a month raises one dismissable Home row
("Mapbox drive times paused for December: the free allowance is nearly used. Estimated times are in use."). The month turns on the Mountain calendar and starts
a new count. A 401 or 403 raises "Mapbox is not answering." once a month. Also: at most 50 requests a minute per instance (Mapbox allows 60), five requests per
matrix call.

A failure never blocks an offer, a drop or a booking: an error, timeout, 401, 403, 429, 5xx, a malformed body or a pair Mapbox cannot route answers the estimate,
and the API's `estimated` flag is true. It is false only when every asked pair came from Mapbox.

## Turning it on and off

- On: set `MAPBOX_TOKEN` (Vercel, server only). It must be a SECRET token (`sk.`...) with no URL restriction, NOT the public map token (`pk.`...), and the account
  should stay card-less (owner's decision) so Mapbox itself also caps the bill.
- Off: unset `MAPBOX_TOKEN`, or set `MAPBOX_ENABLED` to `false` in `provider-limits.ts`. Nothing is called, counted or alerted. Tests and the e2e harness have no token.
- `MAPBOX_TIMEOUT_MS` from the design is not read: the wait is `DRIVE_TIMEOUT_MS` (1500) in `src/lib/scheduling/drive-times.ts`.
