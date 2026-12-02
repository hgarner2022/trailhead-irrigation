# The Trailhead app: design

> **Superseded in part (Dec 2 2026, reviewed against Hannah's decisions).** This doc was written before the one-system and parity decisions. Where it disagrees with the list below, the list wins; the current truth is `docs/plans/2026-12-01-field-parity-matrix.md`, `docs/plans/2026-12-01-field-flows.md`, `docs/ROLES.md` and `docs/DESIGN.md` ("Field app").
>
> | This doc says | Decided since |
> |---|---|
> | Primary button navy, 64 pt; body 17; its own field type scale | **One design system with the office admin**: brand orange primary, the admin's type roles and components; the field only adds 48 pt hit areas and a pinned bar (Hannah, Dec 1) |
> | Tabs My day, Schedule, Customers, More; a bell and an Inbox | The office phone bar with My day in Home's place (My day, Schedule, Customers, Jobs, More); **no bell**: the Inbox is the office's Needs action list on My day |
> | Book a job and Send a quote as short field sheets | **Parity**: the office's own New job and quote flow at phone size; the short versions are deleted |
> | "The amount is never typed in the field" | The office's Collect, with a typed amount for an unpriced visit and partial payment |
> | Arrived, Problem sheet, Tap to Pay "Coming soon" row | Removed or hidden: none was discussed. The flow is the job flow's own (Today, On my way, Active, Mark done, Collect, Paid); Not done is reason, then Pick a new day or Later |
> | Reports and Settings "as the admin rules" | Two roles, admin and tech; a tech does every action on their own records; Settings, People, API keys and Reports are admin-only |
> | Decisions 1 to 6 open | 2 and 5 are settled (above). 1 (header "+"), 3 (a visit is a pushed screen), 4 (quote approval both ways, as the office), 6 (dark mode after v1) stand as built unless Hannah says otherwise |
>
> Still true and still needed before the Expo build: sections 1 (sign-in, permissions in context), 3 (states), 4 (native-feel rules, Expo pieces), 5, 6 and the interviews with Ryan and a tech.


Date: Dec 1 2026. Status: design, Storybook only, nothing wired. Basis: `docs/plans/2026-12-01-field-app-research.md` (the three field jobs, two doors, roles) and the second research doc `docs/plans/2026-12-01-app-design-system-research.md` (PR 236; many Apple, Material and Stripe claims there are tagged [recalled] and the 7:1 rule is an inference, so each is held as a decision, not a fact). Hannah's brief: a native iOS app for the Trailhead team only (admin and tech), privately distributed (TestFlight, then a Custom App through Apple Business Manager); customers stay on the web. Where the design says "see Design system / Field app", that page shows the component with its states.

## 0. Where the two research docs agree and where I chose

| Topic | This research | The app-design-system research | Chosen, and why |
|---|---|---|---|
| One primary, pinned at the bottom, verb and object | Yes | Yes | Same. "Charge $95", "Mark done". |
| Primary size | 64 (set Nov 30 by Hannah) | 56 | **64.** Already the shipped `field-primary` size and larger is free; every other control is 56 (they say 48; 48 is the tested minimum). |
| Primary colour | Navy | AAA contrast, brand orange is 5:1 | **Navy** (white on navy 11:1). Orange stays on web CTAs. This follows their rule. |
| Body size | 17 (changed to match) | 17 | **17**, the iOS Body style, so Dynamic Type maps 1:1. |
| Create "+" | In the tab bar (my first draft) | Tab bars are for places, never actions | **Header "+"** on root screens; the tab bar has four places. Their HIG point is sound and Expo's native tabs cannot hold an action. |
| Tabs | My day, Schedule, Customers, More | Today, Schedule, Customers, More | Same four. |
| A visit | A pushed screen with a sticky bar | A medium-detent sheet over the day | **Pushed screen.** The tech's visit holds a checklist, photos and a bar; a medium sheet cannot hold them. The Schedule's peek on the web stays a peek. (Decision 3.) |
| Tap to Pay | A visible, unavailable row now; full screen later | Full-screen amount-first checkout | **Both:** the Collect screen already leads with the amount; when built, Tap to Pay becomes that row's action and opens Apple's full-screen tap. |
| Icons | Lucide in Storybook | SF Symbols in the app | **SF Symbols** in the app (`expo-symbols`), Lucide on the web; same ideas. |
| Dark mode | Not designed | Support, light first | **Yes, system-driven, after v1** (decision 6). |
| Offline | Outbox, no queued taps | Same | Same: everything queues except a card tap, and the banner counts what waits. |
| Tokens | One file `src/lib/field/tokens.ts` | `tokens.ts` with a drift test | Same, built: `tokens.test.ts` reads the web CSS. |
| Widget | Not scoped | Next stop first | **After the first build** (a SwiftUI extension; section 6). |

## 1. App structure

**Sign in.** Email, then the link or the six-digit code (no password; the plan's `auth.deviceToken`). Words reuse the admin sign-in's (the denied sentence is its own). The device token lives in the Keychain. Story: App states / Sign in.

**First launch.** No tour. Land on My day when there are visits today, else Schedule. Permissions are asked in context, each with one sentence and "Not now": notifications after the first visit is assigned, location on the first Directions or On my way, the camera on the first Add photo, Tap to Pay education only when it exists. Story: App states / Permission.

**Tabs (the same four for a tech and for Ryan).** My day, Schedule, Customers, More. My day is the field door; the rest is Everything. More holds Inbox, Search, Jobs, Quotes, Invoices and, for an admin, Reports and Settings (admin only; decided Dec 1 2026, `docs/ROLES.md`). The door switch of the first draft is gone: the doors are the first tab and the rest, one tap apart.

**Header.** A large title, the bell (inbox, with an unread dot) and "+" at the right of every root screen. "+" opens a bottom sheet with Book a job, Send a quote and New customer. A visit and a payment have no tab bar, only their sticky bar, and a back to where they came from.

**Search.** The universal search is the web's Cmd+K on a phone: a search field in More and at the top of Customers and Jobs; a hit opens the record. Built later from the existing `record-search`.

**Who is signed in.** The first line of More names the person and email; Sign out is its last row. Ryan's Schedule has the people picker (Me, each person, All); a tech's has none and sees only their own visits (Hannah, Dec 1 2026).

## 2. Notifications and the inbox

| Event | Push? | Level | Why |
|---|---|---|---|
| A visit assigned to me or moved | Yes | Time-sensitive | The day changed under my feet |
| A customer replied by text | Yes | Time-sensitive | Someone is waiting |
| A quote was approved | Yes | Active | The job just got real |
| A payment was received | Yes | Active | Money, once |
| A payment failed or a text was not delivered | Yes | Time-sensitive | Needs a person |
| A visit is late (past its window and not started) | Yes, to the person and the owner | Time-sensitive | |
| A teammate added a photo or a note | No | | Visible in the visit; quiet |
| A visit was marked done by me, a message was sent | No | | I did it |
| The weekly summary | No push | | Reports, later |

The inbox is the same list, newest first, unread with a dot and a heavier title; read rows stay for the day; empty says "Nothing needs you." (the admin Home's words). A push opens the record. Ask for permission after the first assigned visit with "Tell you when a customer texts back?" (new copy, flagged).

## 3. States

| State | Design | Story |
|---|---|---|
| Offline or poor signal | A thin banner above the header: "No signal. 2 waiting to send." Writes queue (done, note, photo, cash payment, invoice); a queued row shows a clock; nothing is lost; a failure stays on screen until resolved. A card tap is never queued and its row says so. | App states / Offline |
| Sync or load error | `FieldError`: what happened, "Your changes are safe on this phone.", Try again | Failed |
| Loading | Skeleton rows at the real row height, never a bare spinner | Loading |
| Empty day | "Nothing booked today." and "Every visit is done." | My day |
| Update required | One full screen, one button | Update |

## 4. Native-feel rules (HIG) and what Expo gives us

Safe areas: the sticky bar and tab bar sit above the home indicator. Large title on root lists; the bell and "+" in the navigation bar. Sheets use detents (medium, large) with a grabber. Swipe actions on a Today row: On my way (leading) and Call (trailing), never the only path. Haptics per `FIELD_HAPTICS` (done, paid and error; selection on a day or time; light on a checklist box). Dynamic Type: every role maps to an iOS text style and the app is tested at the accessibility sizes; layouts reflow, nothing truncates a street. Targets: 48 pt minimum everywhere and 56 for controls, 64 for the primary, measured in the Design system page's play function. Dark mode: yes, system-driven (decision 6). Reduce Motion, Bold Text and VoiceOver names are required on every control.

From Expo and React Native: Expo Router native tabs and Stack (large titles, header search); Expo UI SwiftUI for sheets with detents, swipe actions, menus and pickers; `expo-haptics`, `expo-clipboard`, `expo-image-picker`, `expo-notifications`, `expo-location`, `expo-network`, `expo-sqlite` (the outbox), `expo-secure-store`, `expo-symbols`; `@stripe/stripe-terminal-react-native` (dev build) for Tap to Pay. Our own blocks are View/Text/Pressable styled from `tokens.ts`; no styling library until NativeWind v5 is stable (the other research's spike).

## 5. Icon and name

Home-screen name: Trailhead. The icon is the logo's own parts: a navy ground, two white peaks, the orange sun on a short flat horizon, no text; the splash is the same badge on navy. A drawn sketch is on the Design system / Field app page; the final art is a redraw of the logo file at 1024.

## 6. Distribution

TestFlight while it is built, then one **Custom App** through Apple Business Manager, private to Trailhead (research doc, section 7). Unlisted distribution is public to anyone with the link, and in-house MDM is the Enterprise program; neither is used.

## 6b. Build order

1. Tokens and blocks (done here), then the Expo shell with sign-in, My day, the visit and Collect for non-tap methods. 2. The outbox and notifications. 3. Book and Quote sheets. 4. Tap to Pay (entitlement first). 5. The next-stop widget, then App Intents (Mark done, On my way). Everything in section 6 of the Design system page's "Build readiness" table maps a block to its React Native piece.

## 7. Decisions for Hannah

1. **Tabs and Create.** Four tabs and a header "+" (my pick, HIG-clean) or a centred "+" in the bar (faster thumb, not native).
2. **Reports and Settings for a tech.** Keep the admin rules, so only Ryan sees them (my pick), or open them.
3. **A visit as a pushed screen or a medium sheet** over the day (my pick: pushed).
4. **In-person quote approval.** The customer opens the text link on their own phone (my pick) or a signature on the tech's phone.
5. **Primary button navy** for sun readability (my pick) or brand orange (5:1, AA only).
6. **Dark mode in v1 or after** (my pick: after, tokens already role-based).

The research doc adds the distribution decision (Custom App, my pick) and the interviews with Ryan and a tech that come before the Expo build.
