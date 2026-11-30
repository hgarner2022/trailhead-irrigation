# Field app with Tap to Pay: plan

Date: Nov 30 2026. Status: plan only, nothing built. Baseline: `docs/audit/2026-11-30/field-app.md`.
Owner's decisions going in: we need Tap to Pay; techs may see the gate code and press On my way; security is not a priority yet.
Every fact below is from a page listed under "Sources read". Where no source says it, the line is marked **(inference)**.

## 1. Tap to Pay today: what it takes

| Topic | What the sources say |
|---|---|
| US availability | iPhone and Android both list the US as generally available (Stripe iOS and Android pages). |
| iPhone | iPhone XS or later on an iOS version from the last year; beta iOS never works; PIN entry needs iOS 16.4+. iPads are not supported (Stripe support). |
| Android | Android 13+, NFC, Google Play services, security patch under 12 months old, not rooted, **Developer options off**, a stable internet connection. No emulators. |
| Apple entitlement | Requested **from Apple, not Stripe**, at developer.apple.com/contact/request/tap-to-pay-on-iphone. Needs an **organization-level** Apple Developer account and the **Account Holder** signed in. Apple grants a development entitlement first; "TestFlight beta testing and App Store submissions require an entitlement that allows distribution", asked for by replying to the first email. |
| Apple account | Organization enrollment is $99 a year and needs a D-U-N-S number for the legal entity (up to 5 business days from D&B, then up to 2 for Apple), a working website on the company domain, and a work email on that domain. Trailhead Lawn & Irrigation LLC qualifies as an LLC. |
| Apple terms | On first connect, someone signs in with an Apple ID for the business and accepts Apple's terms, once per Stripe account. After that, other phones skip this step. Apple wants only an admin to see the terms; Stripe also offers acceptance online through Onboarding Links. |
| Stripe setup | Install the Terminal SDK. Add a server endpoint that returns a ConnectionToken secret. Create one **Location**. Tap to Pay readers are not registered ahead of time; each connects with a `locationId`. Location permission is mandatory: "payments are disabled until location access is restored." |
| Review rules | Apple requires the "How to Tap" education screen (ProximityReaderDiscovery, iOS 18+, with a fallback for older iOS) before review. The button is labelled "Tap to Pay on iPhone" (or "Tap to Pay"). Prepare the reader at app start and on every return to the foreground. Show the final amount, then a clear success or decline, and offer another way to pay on failure. |
| Fees (US standard) | In person: 2.7% + 5¢, plus **10¢ per Tap to Pay authorization**. Online card (our card on file and the pay link): 2.9% + 30¢. Checkout and Payment Links add no fee. |
| Test mode | Every SDK has a simulated reader with test card numbers. A physical Stripe test card works only in a sandbox; amounts ending .00 approve and .01, .05 and .55 decline. Sandbox does not accept Apple Pay or Google Pay. Test payments send no receipts automatically. |
| What the customer sees | iPhone shows Apple's tap screen, which apps cannot customize (Stripe support), with the amount on it. PIN appears when the card asks for it. On Android the SDK draws a full-screen tap prompt that can be restyled. |
| Receipts | Put the customer's email in `receipt_email` on the PaymentIntent and Stripe emails a network-compliant receipt on capture. A custom receipt must carry the application name and AID. |
| Tips | Tap to Pay has no on-reader tipping. We need no tips. |
| Offline | Android has no offline mode. iPhone offline is a **private preview** in the US (email terminal-offline-mode-preview@stripe.com). Stripe's support article still says "Offline mode isn't supported." Plan for **no offline taps**. |
| Saving the card | Set `setup_future_usage` with the customer. The payment then returns a reusable `generated_card` once the customer consents. Later charges on it are card-not-present at online pricing. Wallet taps may not produce one. |

**What the fees mean (inference, arithmetic on the published rates):**

| Visit | Card on file / pay link (2.9% + 30¢) | Tap to Pay (2.7% + 15¢) |
|---|---|---|
| $95 blowout | $3.06 | $2.72 |
| $145 turn-on | $4.51 | $4.07 |

Tap is about 35 to 45¢ cheaper per visit. Cost is not the reason to build it. The reasons are taking a card from a one-off customer at the visit, skipping the invoice cycle, and having the customer present for the tap.

**A no-code option exists today.** The **Stripe Terminal app** (App Store and Google Play) does Tap to Pay on a supported phone. You sign in with the Stripe account, pick a location, type an amount and tap. The payment shows up as a PaymentIntent in the Dashboard. It needs signal and cannot save the card. Our app does not know about these payments, so the office records them by hand (§7).

## 2. How to build it: recommendation

| | Expo + React Native | Swift / SwiftUI | Thin native shell around our web views |
|---|---|---|---|
| Tap to Pay SDK | `@stripe/stripe-terminal-react-native`, first-party, with an Expo config plugin | Terminal iOS SDK, first-party | No Stripe SDK for WebView shells. A native bridge would be custom work **(inference)** |
| Language | TypeScript: reuses our zod schemas, money words, `today-model` **(inference)** | Swift: new language, no sharing | Reuses web screens, but offline and native payments fight the WebView **(inference)** |
| Android later | Same code | Rewrite in Kotlin | Partly |
| Over-the-air fixes | EAS Update for JS, styling and copy; native changes need a new build | None | Web changes ship instantly |
| Build | **Dev build only**: "This package can't be used in the Expo Go app". `npx expo run:ios` locally or `eas build` | Xcode | Xcode |

**Choose Expo + React Native.** One engineer with an AI pair works in the same TypeScript as the web app and the API. Stripe documents it with a config plugin. EAS Update lets us fix a wrong word without a TestFlight round. Android costs little when we need it. Swift is the better pure-iOS tool, but it doubles the languages for a two-person crew. A WebView shell saves little, because Tap to Pay, the outbox and the camera all need native code anyway **(inference)**.

**Requirements to note:** the Terminal RN SDK needs React Native 0.83+ with the New Architecture and iOS 16+ as the deployment target. Android needs Kotlin Gradle Plugin 2.2.0 (Expo SDK 58 already ships it). The plugin options `appDelegate` and `tapToPayCheck` must be filled in, because `npx expo install` writes an entry that crashes.

**Builds and distribution.** EAS Free gives 15 iOS builds in a low-priority queue, where "peak-time waits can exceed 90 minutes". Starter is $19 a month. Local builds on Hannah's Mac cost nothing. TestFlight internal testing allows up to 100 testers, who must be **App Store Connect users** on our team. Builds last **90 days**, so we need a fresh build at least every quarter. Internal builds can't go to external testers or the store. Whether internal TestFlight needs Beta App Review isn't on the page; experience says it doesn't **(inference)**. Plan to stay on TestFlight internal and never ship to the public store. The distribution entitlement is still required for TestFlight.

## 3. A tap in our payment model

Our model today: `charge` is the payment record, written only through `recordPaymentRow` and keyed uniquely on (visit, attempt) and on the payment intent. `payments.chargeCard` (scope `collect`) checks the visit is done, priced, unpaid, not part-paid, has no open invoice and no charge in flight (`assertNoCardChargeInFlight`). The webhook queue completes a pending row by `stripePaymentIntentId` on `payment_intent.succeeded` and writes `payment.succeeded` once. `organizationOfEvent` already finds the organization from a charge row's payment intent.

**The sequence:**

1. Tech presses Mark done (`visits.markClosed`), then **Tap to Pay on iPhone** on "How is this paid?".
2. App calls new **`payments.startTap`** `{ visitId }` (scope `collect`, Idempotency-Key = `tap:<visitId>:<attempt>`). The handler runs **the same refusals as chargeCard**: not done, no price, already paid ("This visit is already paid"), part-paid, invoice out, charge in flight. It creates a PaymentIntent with `amount` taken from `visitBalance`, `allowed_payment_method_types: ["card_present"]`, `capture_method: "automatic"`, `customer` (created if the customer has none), `receipt_email` when we hold one, and metadata `{ visitId, jobId, customerId, organizationId }`. Stripe gets the same key as its own idempotency key **(inference: standard practice)**. Then `recordPaymentRow` writes a **pending** row (`method: "tap"`, `stripePaymentIntentId`). The handler returns the client secret.
3. App: `retrievePaymentIntent(secret)`, then `processPaymentIntent`. The customer taps, PIN if asked.
4. On a decline (`requires_payment_method`), **reuse the same PaymentIntent**; Stripe warns that a new one risks double authorization. On a timeout with no PaymentIntent returned, retry the same one.
5. Webhook `payment_intent.succeeded` (the existing branch) turns the row to succeeded and writes the event. The receipt goes out Stripe's way through `receipt_email`, or ours queued as `chargeCard` queues it. **Pick one in the requirements step.**
6. App polls `visits.get` (or a new `payments.get`) until the money word reads "Paid, card". It shows **Paid** and opens the next stop. If the webhook is late, the app shows "Paid" from the SDK result marked "confirming". Then `payments.confirmTap` `{ paymentIntentId }` retrieves the PaymentIntent from Stripe and completes the row the same way the webhook does. Both paths are idempotent because each only moves a pending row.
7. Abandoned: `payments.cancelTap` cancels the PaymentIntent and marks the row failed. The cron drain cancels any tap row still pending after 30 minutes **(inference)**.

**New handlers:** `terminal.connectionToken` (collect; returns the secret, never cached, per Stripe), `payments.startTap`, `payments.confirmTap`, `payments.cancelTap`. **Data model:** `charge.method` gains `tap`, which is a TypeScript enum on a text column (`schema.ts` line 396), and `docs/DATA_MODEL.md` gets the row. Optionally save the tapped card on the customer via `generated_card` (decision 3).

**Dead zones.** Tap to Pay needs signal; the SDK reports a disconnect when the internet drops. In a dead zone the app greys out the button and says so, and offers the other choices:
- the card on file, queued in the outbox;
- check, Venmo or cash, queued;
- Send an invoice, queued;
- walk to signal and tap.

A tap is **never** queued.

## 4. Sign-in and API access, minimal

`principalFromRequest` takes a session cookie or `Authorization: Bearer th_live_…`. An API key has no person behind it, so it cannot drive "my day", `gateYard` or the tech rules.

- The app asks for an email. The existing magic-link sender emails a link to `https://www.trailheadirrigation.com/app/sign-in?code=…`. A **Universal Link** opens the app with that path (**inference**: associated-domains file at `/.well-known/apple-app-site-association`).
- The app posts the one-time code to **`auth.deviceToken`**, which returns a long-lived `th_dev_…` token. The token lives in a new `device_token` table (person id, label, last used, revoked) and the app keeps it in the iOS Keychain (expo-secure-store).
- `principalFromRequest` accepts `th_dev_` and returns the **PersonPrincipal** of that person. Every handler, scope and `callApi` rule works unchanged, and idempotency keys are per person.
- Settings › People shows "Phones signed in" with Sign out. That is the whole security program for now.

## 5. The five screens

| Screen | Existing handlers | Missing |
|---|---|---|
| **My day** (next-stop card, list) | `visits.list` filtered by day and person; `customers.get` for the yard | A `me` read (`people.me`) to know the person; the next-stop rule from `todayView` route order; **directions** (an Apple Maps or Google Maps URL from the address; no API) |
| **At the visit** | `visits.get`, `visits.markClosed`, `visits.markNotDone`, `events.note`, `photos.add` / `photos.list` | **Gate code, access note and contact phone for a tech**: relax `gateYard` for a tech on their own visit (owner said yes). **On my way for a tech**: `messages.send` is scope `write`. Add `visits.onMyWay` at scope `collect`, once per visit per day, with the same rules |
| **Paid** | `payments.chargeCard`, `payments.record`, `invoices.send` | `payments.startTap` / `confirmTap` / `cancelTap`, `terminal.connectionToken` |
| **Sync queue** | none | Client only |
| **My week** | `visits.list` with a date range | none |

**Outbox (native).**
- One SQLite table (expo-sqlite): `id` (uuid = Idempotency-Key), `handler`, `input`, `state` (waiting, sending, sent, refused), `error`, `createdAt`.
- Every write goes there first. It replays in order when the app comes to the foreground and when connectivity returns.
- The route already honours `Idempotency-Key` through `withIdempotency`, so a replay can never double-write.
- A server refusal ("This visit is already paid") is shown in its own words and never retried. The sync line counts waiting items.
- My day and My week are cached locally after each successful read (**inference**: cache-then-refresh).

**Photos.** The photo is saved to the app's file storage at once and queued. On replay the app asks `POST /api/photos/upload` for a token, PUTs the file to Blob, then calls `photos.add` with the key. Whether `@vercel/blob/client` runs under React Native is **unverified**; fallback is a plain `fetch` PUT with the token.

**Push.** Expo notifications for "A visit was added to your day" and "Customer changed their day", sent from the existing queue. This needs an APNs key and an `expo_push_token` on the device row (**inference**: I could not read the Expo push pages' details).

## 6. Plan

One engineer plus an AI pair. Per the owner's rule: research, then requirements and data model, then the Storybook prototype at 375, then the build. Nothing is wired before the prototype is reviewed.

| # | Milestone | Weeks | Ryan gets |
|---|---|---|---|
| 0 | **Owner tasks start today, in parallel:** D-U-N-S, Apple organization enrollment, entitlement request, Stripe Location; Ryan uses the Stripe Terminal app meanwhile | 1 to 3 calendar, little effort | Taps today (no-code) |
| 1 | Requirements and data model (`tap` method, `device_token`, tech gate code, `visits.onMyWay`), Storybook at 375 for: My day, At the visit, Paid with Tap to Pay states (ready, tap, PIN, approved, declined, no signal), Sync queue, My week, sign-in | 1 | Screens to review |
| 2 | Server: connection token, start, confirm and cancel tap, device token sign-in, `people.me`, `visits.onMyWay`, tech gate code, tests on the sandbox | 1 | Tech On my way and gate code in the web admin too |
| 3 | Expo app shell, sign-in, My day, At the visit, Paid (non-tap methods), dev build on Ryan's iPhone | 2 | The field app for everything but tap |
| 4 | Tap to Pay end to end: simulated reader, physical test card, education screen, live $1 test then refund; distribution entitlement; TestFlight internal | 1 to 2 | **Tap to Pay** |
| 5 | Outbox, photo queue, Sync queue, My week, push | 2 | Dead-zone proof |

Total is **7 to 9 engineering weeks**. The Apple entitlement can stall milestone 4 for an unknown time, so it is requested on day one. Payments and My day come first because they are what Ryan uses at every stop.

**Risks.**
1. **Entitlement timing and criteria** are not published. Apple reviews "using predefined criteria".
2. Organization enrollment needs D-U-N-S and a domain email.
3. Every phone must be an iPhone XS or later on a current iOS, with location permission granted.
4. TestFlight builds expire after 90 days. Every tester needs an App Store Connect user.
5. No offline taps.
6. The RN SDK needs a recent toolchain (RN 0.83+, New Architecture).
7. Webhook lag after a tap (covered by `confirmTap`).
8. Double-charge risk if the app creates a second PaymentIntent (covered by one PaymentIntent per visit attempt and the in-flight check).

**Three decisions for the owner.**
1. **Enroll Trailhead Lawn & Irrigation LLC as an Apple organization now** (D-U-N-S, $99 a year, Hannah or Ryan as Account Holder) and request the Tap to Pay entitlement the same week.
2. **iPhone only for version 1**: every tech carries an iPhone XS or later on a current iOS, and Android waits.
3. **Keep the tapped card on file?** With the customer's yes, a tap can save the card (`generated_card`) so the next visit charges itself, the way the Season Pass does. Without it, a tap pays one visit and nothing more.

## 7. Ship a web field mode first?

The web app has no Tap to Pay path, so it can't do the one thing the owner asked for. Building the PWA's service worker and IndexedDB outbox (2 to 4 weeks in the audit) would be thrown away once the native outbox exists. **Do not build the offline PWA.**

Two cheap pieces are worth shipping meanwhile:
- **The server changes in milestone 2.** Tech On my way, the gate code for techs and `people.me` show up in the existing phone admin at no extra cost.
- **The Stripe Terminal app for taps.** Pair it with one small addition: `payments.record` accepts method `tap` with the PaymentIntent id as `reference`, so the office can enter the payment and the money words stay true. That is about one day **(inference)** and it retires when milestone 4 lands.

## Sources read

- Stripe Tap to Pay, iPhone: https://docs.stripe.com/terminal/payments/setup-reader/tap-to-pay?platform=ios
- Stripe Tap to Pay, Android: https://docs.stripe.com/terminal/payments/setup-reader/tap-to-pay.md?platform=android
- Stripe Terminal setup, React Native and Expo: https://docs.stripe.com/terminal/payments/setup-integration.md?terminal-sdk-platform=react-native
- Stripe connect a Tap to Pay reader (React Native): https://docs.stripe.com/terminal/payments/connect-reader.md?terminal-sdk-platform=react-native&reader-type=tap-to-pay
- Stripe collect card payments (React Native): https://docs.stripe.com/terminal/payments/collect-card-payment.md?terminal-sdk-platform=react-native
- Stripe offline, Tap to Pay: https://docs.stripe.com/terminal/features/operate-offline/overview.md?reader-type=tap-to-pay
- Stripe testing: https://docs.stripe.com/terminal/references/testing.md
- Stripe receipts: https://docs.stripe.com/terminal/features/receipts
- Stripe save after payment (React Native): https://docs.stripe.com/terminal/features/saving-payment-details/save-after-payment.md?terminal-sdk-platform=react-native
- Stripe ready-made apps (Stripe Terminal app): https://docs.stripe.com/terminal/payments/ready-made-apps.md
- Stripe pricing: https://stripe.com/pricing
- Stripe support, Tap to Pay on iPhone: https://support.stripe.com/questions/tap-to-pay-on-iphone-and-stripe-terminal
- Apple entitlement setup: https://developer.apple.com/documentation/proximityreader/setting-up-the-entitlement-for-tap-to-pay-on-iphone (read through its JSON at developer.apple.com/tutorials/data/…)
- Apple HIG, Tap to Pay on iPhone: https://developer.apple.com/design/human-interface-guidelines/tap-to-pay-on-iphone (read through its JSON)
- Apple enrollment: https://developer.apple.com/programs/enroll/ ; D-U-N-S: https://developer.apple.com/support/D-U-N-S/
- TestFlight internal testers: https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers
- Expo development builds: https://docs.expo.dev/develop/development-builds/introduction/ ; EAS Update: https://docs.expo.dev/eas-update/introduction/ ; pricing: https://expo.dev/pricing
- Repo: `src/api/v1/payments/charge.ts`, `handlers.ts`; `src/lib/money/record.ts`; `src/lib/stripe/webhook.ts`; `src/api/core/idempotency.ts`, `route.ts`; `src/lib/auth/types.ts`, `principal.ts`; `src/api/v1/messages/handlers.ts`; `src/db/schema.ts`
