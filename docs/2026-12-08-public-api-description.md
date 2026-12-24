# Public booking endpoint for agents: description text (NOT PUBLISHED)

Ready to publish when `APP_PUBLIC_API=on` and `APP_BOOKING_FORM=on` are turned on. Nothing here is linked from the website, the sitemap, `llms.txt`, `pricing.md` or `robots.txt` yet. When it is published, the `llms.txt` section below goes under "How to book", and the live OpenAPI document is `/api/public/openapi.json`.

## For `llms.txt`

```
## Book through an agent

Trailhead Lawn & Irrigation takes bookings from agents acting for a customer, with the same rules as the online booking form. No key is needed.

- MCP server (streamable HTTP): https://www.trailheadirrigation.com/api/public/mcp
- OpenAPI 3.1: https://www.trailheadirrigation.com/api/public/openapi.json
- The same tools over plain HTTP: GET or POST https://www.trailheadirrigation.com/api/public/v1/<tool>

Tools:
- public.services: the services, their prices as the form words them, visit lengths and what a visit includes
- public.checkAddress: whether a ZIP code is in the six towns we serve (Erie, Longmont, Louisville, Lafayette, Firestone, Broomfield)
- schedule.slots: open days and exact start times for a service in a town
- schedule.hold: hold a start time for 10 minutes while the customer confirms
- bookings.create: book a day and exact time (a quoted service, or a day with nothing open, becomes a request the office answers)
- public.bookingStatus: where a booking stands, from its clientKey and the customer's email

Send the same clientKey (8 to 64 characters, made by you) to schedule.hold and bookings.create; repeating a booking with the same clientKey returns the booking already made. The customer gets the same confirmation email and text the form sends, at once. A booking needs the customer's name, email, phone and address, and their acceptance of the terms.

Limits (the same for people and agents): 20 tool calls a minute per address and 10 per email, 60 requests a minute per address in all, 4 held times per caller and 30 in all, 3 bookings an hour per email and per address, request bodies up to 16 KB. A refused call answers code `rate_limited` with `retry_after_seconds`.

Not offered here: changing or cancelling a booking (the customer does that from the link in their confirmation text or in their account), the Season Pass, and saving a card (those need the customer in a browser).
```

## Notes for whoever publishes it

- The minutes and the limits above are the seed of `settings.bookingLimits`. If any was changed there, write the saved numbers (the OpenAPI document states them) before publishing.
- A booking made with an email that differs from the one on file at a known address cannot be read back through `public.bookingStatus`; the office sees it.
- The endpoint never confirms whether an address or an email belongs to a customer.
- The server-side flag checks are in `src/api/public/serve.ts`; both flags are read per request.
