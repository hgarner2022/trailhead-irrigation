# Practice mode ("contact nobody")

One switch that guarantees the system contacts and charges nobody except a short list of your own addresses and numbers. Meant for the practice copy (Preview) and for trying things on live data without risk. It is **off unless `CONTACT_NOBODY` is set**; with it unset nothing in the app behaves differently.

## Settings
| Name | Value |
|---|---|
| `CONTACT_NOBODY` | `on`, `1` or `true` turns it on. Anything else, or unset, is off. |
| `CONTACT_ALLOW` | Comma separated emails and phone numbers that may still be contacted, for example `owner@example.com, (303) 555-0100`. Emails are compared in lower case, phones as `+1` and ten digits, the way the app stores them. |

Both are read at the moment of use (`src/lib/contact-nobody.ts`), so changing them in Vercel needs a redeploy and nothing else.

## What it blocks
The guard is in the three senders, never at a call site:
- **Texts** (Twilio): `sendTextNow` in `src/lib/messaging/twilio.ts`.
- **Emails** (Resend): `sendEmailLogged` and `sendContactFormEmail` in `src/lib/messaging/resend.ts`, which covers sign-in links, receipts, confirmations, invoices, staff emails and the website contact form.
- **Money** (Stripe): the client from `getStripe()` (`src/lib/stripe/client.ts`) refuses `paymentIntents.create/confirm/capture`, `charges.create/capture`, `refunds.create` and `checkout.sessions.create`. With a test key (`sk_test_`) they run, because no real money moves. With a live key they are blocked outright. The card page for a quote's deposit (`quotes.startDeposit`) is a `checkout.sessions.create` like the invoice pay page's, so the same guard stops it.

A recipient on `CONTACT_ALLOW` goes through normally. Anything else never reaches the provider. `src/lib/contact-nobody-sweep.test.ts` fails if a module reaches Twilio, Resend or Stripe any other way.

## What a blocked send looks like
- A text or email in the message log is kept as `skipped` with the error `contact nobody`; screens show it as not sent. A blocked text does not fall back to an email.
- A staff text or email, and a sign-in link, is dropped quietly (the sign-in page still says it was sent).
- A charge (the Charge button, Home's row, the queue) writes no payment row; the office sees "contact nobody" as the refusal. A refund or a checkout/pay link with a live key answers the same refusal.
- Nothing is reported to Sentry and nothing throws to a customer.
- The admin shows one line across the top of every screen: "Practice mode: no texts, emails or charges go out, except to the allowed list." (`PRACTICE_MODE_BANNER`, `src/lib/contact-nobody-words.ts`).

## What it does not block
- Reading from providers: Twilio delivery lookups, Stripe retrieves and webhook signature checks, Stripe webhooks that arrive.
- Other outside calls: Google Places, Vercel Blob, Jobber feeds, Sentry error reports.
- A live Stripe checkout page opened outside the app, or anything done in the Stripe, Twilio or Resend dashboards.

## Turn it on for Preview only (Vercel)
1. Settings, Environment Variables, add `CONTACT_NOBODY` = `on` and select **Preview** only (not Production). Add `CONTACT_ALLOW` the same way with your own email and phone.
2. Give Preview Stripe **test** keys (`STRIPE_SECRET_KEY` `sk_test_...`), so payments can be tried.
3. Redeploy the preview.

## Verify
1. Open the preview's admin: the banner shows.
2. Send a text or email to a customer not on the list (Messages, or Send a text): the message shows as not sent and nothing arrives.
3. Send one to an address on the list: it arrives.
4. With a live key, press Charge on a done visit: it is refused with "contact nobody" and no payment row appears.
5. Take the variable away and redeploy: the banner is gone and sending is as before.
