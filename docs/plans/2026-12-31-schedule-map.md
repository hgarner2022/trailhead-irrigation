# The Schedule's map (Dec 31 2026)

## In plain words

**What pressing the map does today:** pressing a dashed circle does nothing. Pressing a numbered pin (a scheduled visit) opens that visit. Pointing at a circle with a mouse rings it orange and shades its row in the list, but shows no name. On a phone there is nothing to point with.

**Is it Mapbox, and should it be?** The map you see is **not Mapbox**. It is a free map called OpenFreeMap. Mapbox is only used behind the scenes to work out driving times. **Recommendation: keep OpenFreeMap.** The problem is what is drawn on the map, not the map.

**Proposed (pictures in Storybook, Blocks / Scheduler / MapPanel, the "Proposed" stories; nothing on the live screen changes):**

- One circle per address, with a number when several visits wait there.
- The customer's name beside it.
- A press opens a small card: name, address, each waiting visit with its Schedule button.
- Real visits are never hidden under waiting circles.

**Your yes is needed for:** turning that on for the live Schedule.

## What happens today (read in the code, reproduced in Storybook)

The live page needs a sign-in, so this was reproduced with the same components, which are level with `main`.

| Thing | Today |
|---|---|
| Press a dashed circle | Nothing. The circles have no press action, although the Dec 26 design and a code comment say it opens the Schedule box. |
| Point at a circle | Orange ring; the row in the list is shaded. No name. |
| Several visits at one address | Circles stacked exactly; one is visible (10 visits read as 4). |
| Waiting circles near a scheduled visit | Drawn on top, hiding the visit. |
| Move or zoom the map, then point at anything | The map jumps back to where it started. |
| Screen reader | The circles are hidden from it. |
| Day with no visits | Only circles, no words. Day chips seem to do nothing. |
| Press a numbered pin | Opens the visit's card. |

## What others do

| Product | Schedule map |
|---|---|
| Jobber | Pins in the person's colour; unscheduled visits appear while the unscheduled drawer is open; the older map let you assign from a pin's card ([new schedule](https://help.getjobber.com/en/articles/new-schedule/), [legacy map](https://help.getjobber.com/hc/en-us/articles/115009234307)). |
| Housecall Pro | Unassigned pins are grey; hover shows a preview; nearby pins form a cluster ([schedule page](https://help.housecallpro.com/en/articles/6367496-schedule-page-overview)). |
| ServiceTitan | Numbered pins in the technician's colour; unassigned have their own icons; assign from the map by right-click ([Map 2.0](https://help.servicetitan.com/docs/dispatch-efficiently-with-map-20.md)). |

None of these help pages says how two jobs at exactly one address are drawn; the count on one circle is our choice.

## Which map

| Map | Cost for this use | Note |
|---|---|---|
| OpenFreeMap (now) | Free, no limits ([site](https://openfreemap.org/)) | Business use allowed; no uptime promise ([terms](https://openfreemap.org/tos/)). |
| Mapbox | Free to 50,000 loads a month ([pricing](https://www.mapbox.com/pricing)) | Needs a key and a swap. |
| Google | Free to 10,000 loads a month ([pricing](https://developers.google.com/maps/billing-and-pricing/pricing)) | Its own map software, so a rebuild. |
| MapTiler, Stadia | Business use needs a paid plan, about $20 to $30 a month ([MapTiler](https://www.maptiler.com/cloud/pricing/), [Stadia](https://stadiamaps.com/pricing/)) | |

**Keep OpenFreeMap.** It already works, it is free and quiet. If it ever goes down the pins still draw on a plain background and the list works without it. Its style shows street names but no house numbers; adding them is possible and was not tried.

## A separate thing to decide: Google's terms

Not legal advice. The points the map draws are looked up with Google first (`src/lib/places/google-server.ts`, `placePoint`) and saved on the property for good. Google's [service terms](https://cloud.google.com/maps-platform/terms/maps-service-terms) (15.2, 15.3, read Dec 31 2026) say Places content must not be used with a non-Google map, and its latitude and longitude may be kept 30 days. Changing to another non-Google map does not fix it. Options: look points up with a non-Google service whose terms allow saving them, or move to Google's map. Not changed here.

## What was built

Behind `MapPanel`'s `onSchedule`, which the live Schedule does not pass: `day-map-places.ts`, `day-map-waiting.ts`, `MapPlaceCard.tsx`. The words are ones the app already uses (Unscheduled, Schedule, Preference, No visits yet.).

**One fix is not behind the switch** and goes live if this is merged: the map no longer jumps back after being moved.

To turn it on after a yes: pass `onSchedule={scheduleJob}` to `MapPanel` in `ScheduleProtoPanels.tsx`.
