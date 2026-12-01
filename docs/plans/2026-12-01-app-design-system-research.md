# The Trailhead iPhone app: design system and UX craft research

Date: Dec 1 2026. Research only, no code. Scope: the design system and UX craft for the native iPhone app (admin and tech, "My day" field door and "Everything" office door). The field-service workflows (booking, quoting, payment patterns in Jobber, Housecall Pro, ServiceTitan, Workiz) are covered by the `field-redesign` branch; this doc does not repeat them.

## How to read the sources (honest labels)

Every claim carries a URL. Each is tagged:

- **[fetched]** I opened the page this session and the text said this.
- **[recalled]** From Apple, Material or WCAG documentation as I know it. Apple's and Google's pages are rendered by JavaScript and the fetch tool returned only titles, so I could not re-read them today. The URL is where to confirm it. Nothing tagged [recalled] should become a hard rule until someone has read the page.
- **[inference]** My reasoning from the sources, for Hannah to accept or reject.

Facts tagged [fetched]: Stripe's Tap to Pay on iPhone page, Expo UI's page, NativeWind's install and v5 pages, WCAG 2.2 target size, Expo's color-scheme page.

## 0. What the app is, in one paragraph (so the research has a target)

[inference] One person, one hand, often outdoors in direct sun, sometimes in gloves or with wet or dirty hands, standing at a customer's door. Jobs: see today, get to the next stop, tell the customer "on my way", mark done, take a photo, collect payment (card tap, check, Venmo, cash, send an invoice), write a note. The office door is the same data at a desk: book jobs, send quotes, manage the schedule. The admin on the web (Next.js, Tailwind v4, tokens in `src/app/globals.css` and `src/app/base.css`, contract in `docs/DESIGN.md`) already exists. The app should feel like the same company, not a port of the admin.

---

## 1. Apple Human Interface Guidelines for iPhone

Main entry: https://developer.apple.com/design/human-interface-guidelines/ [recalled for everything below unless marked].

### 1.1 Navigation: tab bar, large titles, sheets

| Pattern | What Apple says (recalled) | Fit for Trailhead |
|---|---|---|
| Tab bar | Top-level sections, 3 to 5 tabs, always visible, never used for actions. https://developer.apple.com/design/human-interface-guidelines/tab-bars | Yes. Field door: Today, Schedule, Customers, More. Office door adds Jobs, Quotes, Invoices (five fits, the rest in More). |
| Large title navigation bar | Large title at the top of a root screen that collapses on scroll. https://developer.apple.com/design/human-interface-guidelines/navigation-bars | Yes on root lists (Customers, Jobs). Not on Today, where the date is the title and space matters. |
| Sheets with detents | Medium and large detents, grabber, a sheet for a self-contained task; non-modal at small detent lets the content behind stay usable. https://developer.apple.com/design/human-interface-guidelines/sheets | Yes: the visit "peek" (what the web has as a floating card) becomes a medium-detent sheet over the day list. Record payment and Add note are sheets. |
| Full-screen modal | For immersive, multi-step flows. | Only for Tap to Pay checkout and photo capture. |
| Split view / sidebar | iPad. | Out of scope (iPhone only). |

**Recommendation.** Tab bar for doors' top level (max 5), large titles on lists, a visit opens as a medium-detent sheet that can expand to large, one level of push navigation only below that (visit to job to customer is a push chain, never more than three deep). [inference] This matches the web admin's "one panel at a time" rule in `CLAUDE.md`.

### 1.2 Buttons, hierarchy, swipe actions

| Option | Notes | Verdict |
|---|---|---|
| One filled primary per screen, rest bordered or plain | HIG buttons: https://developer.apple.com/design/human-interface-guidelines/buttons ; matches our `RecordFooter` recipe (one primary, up to two outlines, More) in `CLAUDE.md`. | Adopt. The primary is the next step in the job, same as the web. |
| Bottom-anchored primary bar | Thumb zone (section 3). | Adopt for the visit sheet: footer pinned above the home indicator. |
| Swipe actions on list rows | Leading swipe for the positive action, trailing for the rest; never the only path to an action. https://developer.apple.com/design/human-interface-guidelines/lists-and-tables | Use sparingly: "On my way" (leading) and "Call" (trailing) on a Today row. Every swipe action also exists inside the sheet. |
| Context menus (long press) | Secondary shortcuts. https://developer.apple.com/design/human-interface-guidelines/context-menus | Only as shortcuts; never the only path. |
| Destructive actions | Confirm in an action sheet, red only on the confirm. | Same as web `ConfirmDialog`. |

### 1.3 Haptics

HIG Playing haptics: https://developer.apple.com/design/human-interface-guidelines/playing-haptics [recalled]. Use the system generators (selection, impact light/medium, notification success/warning/error) and use them for meaning, not decoration.

| Moment | Haptic | Why |
|---|---|---|
| Mark done confirmed | notification success | A real state change with money downstream. |
| Payment taken | notification success (Tap to Pay supplies its own system feedback; do not stack another) | One signal. |
| Payment declined, upload failed | notification error | Must be felt outdoors where the screen may not be seen. |
| Picking a day or time chip | selection | Light, ties to the calendar. |
| Pull to refresh, tab switch | none (the system does it) | |

[inference] Haptics are the sunlight backup channel: a screen that cannot be read at noon can still say "that worked".

### 1.4 Dynamic Type, safe areas, 44 pt, dark mode

| Topic | Rule (recalled) | Our decision |
|---|---|---|
| Dynamic Type | Use text styles; support up to the accessibility sizes (AX1 to AX5); layouts must reflow, not truncate. https://developer.apple.com/design/human-interface-guidelines/typography and https://developer.apple.com/documentation/uikit/scaling-fonts-automatically | Every text uses a role from our type scale (below), each mapped to an iOS text style; test at AX3. Hannah's "type by role, never by size" rule already exists on the web, so the app copies it. |
| Safe areas | Content stays inside the safe area; backgrounds extend under it. https://developer.apple.com/design/human-interface-guidelines/layout | Pinned footers sit above the home indicator. |
| Hit targets | 44 x 44 pt minimum. https://developer.apple.com/design/human-interface-guidelines/accessibility | We go to 56 pt for the primary and 48 for everything else (section 3). |
| Dark mode | Support both; use semantic colours, elevation by lightness. https://developer.apple.com/design/human-interface-guidelines/dark-mode | Both, system-driven. In the sun the light theme with high contrast wins (section 3), so light is the designed-first theme. Expo: `userInterfaceStyle: "automatic"` [fetched] https://docs.expo.dev/guides/color-schemes/ |

### 1.5 Icons: SF Symbols or custom

| Option | Pros | Cons | Verdict |
|---|---|---|---|
| SF Symbols (https://developer.apple.com/design/human-interface-guidelines/sf-symbols) | Scales with Dynamic Type, weights match text, free, VoiceOver names. | iOS-only look (fine), React Native needs `expo-symbols`. | Default for all UI icons. |
| Custom set | Brand. | Cost, inconsistent weights. | Only the logo and the Trailhead sun mark. |
| Lucide (web already uses it) | Same as web. | Does not scale with Dynamic Type automatically. | No in the app. |

### 1.6 Widgets, Live Activities, Lock Screen, App Intents

| Feature | What it is | Trailhead use | Priority |
|---|---|---|---|
| Home / Lock Screen widget (WidgetKit) https://developer.apple.com/design/human-interface-guidelines/widgets | Glanceable, timeline-based, tap opens app at the right screen. | "Next stop": customer, street, time, tap opens that visit. | High (cheap, daily value). |
| Live Activity / Dynamic Island https://developer.apple.com/design/human-interface-guidelines/live-activities | A time-bound task on Lock Screen; ActivityKit state is about 4 KB, updates are throttled, an activity lasts about 8 hours [recalled, the fetch tool returned only the title, so verify limits]. | "On my way" to a stop: compact shows the stop number and ETA. Ends when the visit is marked done. Useful, but it is the customer who wants an ETA, not Ryan; for the tech the value is the next-stop glance. | Medium, after widgets. |
| App Intents / Siri / Shortcuts https://developer.apple.com/design/human-interface-guidelines/siri | Expose "Mark current visit done", "Text customer I'm on my way", "What's next?". | Hands-free while the truck is moving or hands are dirty. | Medium. |
| Action button / Control Center controls (iOS 18+) | One press launches an intent. | "On my way" on the Action button. | Later. |

**Recommendation.** Ship a Next-stop widget in v1.1, App Intents (Mark done, On my way, What's next) in v1.2, Live Activity only if the owner wants it after use. [inference] None of this blocks the first release. Note: widgets and Live Activities are SwiftUI/ActivityKit targets, so in Expo they need a config plugin or `expo-widgets`-style native target; budget for a small native extension.

### 1.7 Notifications and Focus

Apple Notifications: https://developer.apple.com/design/human-interface-guidelines/notifications [recalled]. Use interruption levels (passive, active, time-sensitive, critical), ask for permission in context not at first launch, group by thread.

| Event | Level | Notes |
|---|---|---|
| Customer replied by text, payment failed, a visit moved | Time-sensitive | Breaks through a Work Focus. |
| Invoice paid, photo added by teammate | Active | |
| Weekly summaries | Passive | |

Ask for notification permission after the first successful day load with the sentence "So we can tell you when a customer texts back." [inference].

### 1.8 Offline-first

HIG Managing network: https://developer.apple.com/design/human-interface-guidelines/managing-accounts is not the right page; the relevant guidance is general. Sources used: Apple's `NWPathMonitor` docs https://developer.apple.com/documentation/network/nwpathmonitor and the "local-first" write-ups Linear and others describe (https://linear.app/blog/scaling-the-linear-sync-engine [recalled]).

| Approach | What it means | Fit |
|---|---|---|
| Online only, spinner on failure | Simple. | Bad: yards have bad cell. |
| Read cache, write queue ("outbox") | Today and the visit's facts are cached on the phone; actions (done, note, photo, cash payment recorded) queue with a visible "Waiting to send" state and replay with idempotency keys. | Adopt. Our API already has idempotency in `src/api/core/`. |
| Full local-first sync | Replicated DB on the device. | Too heavy for v1. |

Rules: card payments (Tap to Pay) are online-only and say so; everything else is queueable. Every queued item shows a small clock and a count; nothing is silently lost; failed items stay on screen until the person resolves them. [inference]

---

## 2. Design systems and apps to learn from

### 2.1 Systems

| System | Source | One lesson to take |
|---|---|---|
| Apple HIG | https://developer.apple.com/design/human-interface-guidelines/ | Platform behaviour is the baseline; deviate only with a reason. |
| Material 3 | https://m3.material.io/ | Token roles (primary, on-primary, surface) and a state-layer model for pressed/focused/disabled. Touch target 48 dp [recalled] https://m3.material.io/foundations/designing/structure |
| Airbnb DLS | https://airbnb.design/building-a-visual-language/ | One component, many contexts; a design language per product. |
| Shopify Polaris | https://polaris.shopify.com/ and the Polaris design guidelines; Shopify's mobile admin is React Native | A merchant-admin app done in React Native that still feels native: proof the stack in section 4 works for a business admin. Polaris's "actions" guidance (one primary, destructive visually distinct) is the same as ours. |
| Uber Base | https://base.uber.com/ | Big, high-contrast, thumb-sized controls for a worker who is moving; calm monochrome with one accent. Best match for the "driver" mindset. |
| GitHub Primer | https://primer.style/ | Written token architecture and an accessibility-first component checklist; its mobile app is native. |
| Atlassian Design System | https://atlassian.design/ | Tokens documented as primitive, semantic and component with naming rules; strong content design pages. |

### 2.2 App teardowns: what makes a screen glanceable

[inference] These are my observations of how the apps are generally built, not a measured teardown; I could not screenshot every app this session. Treat as hypotheses to verify with five screenshots each before the design review. Product pages for reference: Jobber https://getjobber.com/features/mobile-app/ , Housecall Pro https://www.housecallpro.com/features/mobile-app/ , ServiceTitan https://www.servicetitan.com/features/mobile-app , Square POS https://squareup.com/us/en/point-of-sale , Stripe Dashboard app https://stripe.com/docs/dashboard/mobile , Things 3 https://culturedcode.com/things/ , Linear mobile https://linear.app/mobile , Fieldwire https://www.fieldwire.com/ , Procore https://www.procore.com/ .

| App | Glanceability trait worth copying | Trait to avoid |
|---|---|---|
| Jobber / Housecall Pro | A day list that is the home screen, the next job highlighted, one big status button (On my way, Start, Finish). | Many small icon actions; status wording that differs from the office. |
| ServiceTitan | Workflow buttons that change with job state. | Density that assumes a trained tech. |
| Fieldwire / Procore | Offline task and photo capture with sync badges. | Tool-bar of many icons. |
| Square POS | The amount is the largest thing on screen, a keypad with huge keys, one charge button. | n/a, copy it for the payment sheet. |
| Stripe Dashboard | Money figures in tabular numerals, plain status words, one list per object. | Charts on a phone are secondary. |
| Things 3 | Today as the one home; quiet empty state ("This Evening"); drag and swipe feel. | n/a |
| Linear mobile | Instant, optimistic updates; command-style search. | n/a |
| Google Maps driving | Huge glyphs, one instruction, high contrast, night/day palettes. | n/a; for navigation we hand off to Maps (Apple or Google) rather than build our own. |

### 2.3 Screen-craft rules we take from all of it

| Concern | Rule | Why |
|---|---|---|
| Primary action | One per screen, bottom, labelled with the verb and object ("Mark done", "Collect $145"). | Section 3 thumb zone; matches the web recipe. |
| Density | Today row: time, customer, street, one status pill. Nothing else. Details live one tap in. | Glance in under 2 seconds. |
| Empty states | One sentence and one button ("Nothing booked today. Open Schedule."). The web already uses this pattern. | |
| Error states | Say what happened and what to do; never a code; keep what the person typed. | |
| Offline | A thin banner "Offline. Changes will send." plus the queue clock on queued rows. | Section 1.8. |
| Permissions | Ask in context, with the reason first (camera when pressing Add photo; location only if we build "Route"; notifications after first day). | Apple notifications guidance above. |
| Onboarding | The tech opens the app signed in via the one-time email link; a three-screen tour is not built. First Tap to Pay use shows Apple's required education (section 4.5). | |

---

## 3. Outdoor readability and one-handed ergonomics

### 3.1 Contrast

WCAG 2.2 AA is 4.5:1 for body text and 3:1 for large text and UI components, AAA is 7:1 / 4.5:1 https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html [recalled]. WCAG 2.2 target sizes: 24 x 24 CSS px minimum (2.5.8, AA) and 44 x 44 enhanced (2.5.5, AAA) [fetched] https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html

There is no standard for sunlight. Phone brightness in direct sun lifts ambient reflection so effective contrast falls a lot; research on mobile screens in sunlight reports reading speed and error drop sharply below roughly 7:1 effective contrast [recalled, I could not locate a citable paper this session; mark as open question]. Apple's own Increase Contrast setting exists for this https://developer.apple.com/design/human-interface-guidelines/color [recalled].

| Option | What | Verdict |
|---|---|---|
| WCAG AA everywhere | 4.5:1. | Minimum for office door. |
| AAA (7:1) for anything the tech must read outdoors | Text, status, amounts, primary button label. | Adopt for the field door. [inference] |
| Pure black on white | Max contrast. | Use `charcoal` on `white`, not full black, but at 7:1 or better. Our `--charcoal #1E293B` on `#FFFFFF` is about 14:1 and `--navy #2B3544` about 11:1 [inference, computed from hex; recheck with a tool]. |
| Orange `--primary #D97706` | On white about 3.2:1 | Never for text; fine as a large fill with navy or white-on-`--primary-dark #B45309` (about 5.0:1, AA). The tokens file already made primary-dark the button resting colour for this reason. |

Rules: no grey text lighter than `--muted #78716C` on white (about 4.8:1) in the field door; status is never colour alone (icon plus word); avoid thin weights; minimum body 17 pt, minimum anything 12 pt. [inference]

### 3.2 Weight, size, spacing

| Item | Rule |
|---|---|
| Font weight | Regular and semibold only; no light; 600 for values and buttons. Sunlight erodes thin strokes. |
| Body size | 17 pt body; amounts 28 pt or larger in tabular numerals. |
| Targets | Apple 44 pt [recalled] https://developer.apple.com/design/human-interface-guidelines/accessibility ; Material 48 dp [recalled] https://m3.material.io/foundations/designing/structure ; ours: 48 pt for every control, 56 pt for the primary button, 8 pt minimum between targets. Gloves: the larger size is enough; capacitive screens often do not register thick gloves at all, so do not promise glove use. |
| Spacing | 4 pt grid like the web (Tailwind default). |

### 3.3 Thumb reach

Steven Hoober's research on how people hold phones: about 49% one-handed, 36% cradled, 15% two hands; the easy reach zone is the lower middle of the screen and the top corners are hard on large phones https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php and the 2017 follow-up https://www.uxmatters.com/mt/archives/2017/03/design-for-fingers-touch-and-people-part-2.php [recalled figures, verify]. Phones today are larger than in his data, so the natural-thumb zone is smaller than then. [inference]

Decisions: primary action pinned at the bottom; tab bar at the bottom (iOS default); destructive and rarely used buttons are not at the very bottom corners; the close button for a sheet is also reachable by swipe-down; nothing important lives only in the top corners (the nav "back" has a swipe-from-edge equivalent by default in iOS).

### 3.4 Older and less-technical users

[inference] Hannah's team includes owner-operators, not just young techs. Support Dynamic Type to AX3, Bold Text, Reduce Motion, VoiceOver, and Increase Contrast; use plain verbs; keep every flow linear; Undo for every non-money action instead of "Are you sure?". Apple accessibility overview https://developer.apple.com/accessibility/ [recalled].

---

## 4. The UI stack and sharing tokens with the web

### 4.1 Stack options

Verified facts: Expo UI ships SwiftUI components (about 46 including BottomSheet, SwipeActions, TabView, Toolbar, Gauge) and Jetpack Compose and a universal tier [fetched] https://docs.expo.dev/versions/latest/sdk/ui/ . NativeWind stable is 4.2.7 on Tailwind CSS v3; NativeWind v5 uses Tailwind CSS v4 plus `react-native-css`, is a release candidate and "not intended for production use" [fetched] https://www.nativewind.dev/docs/getting-started/installation and https://www.nativewind.dev/v5 . React Native Reusables (shadcn-style for RN, built on NativeWind) https://reactnativereusables.com/ [fetch returned only a heading; description recalled].

| Option | Tailwind v4 token sharing | Native feel | Risk | Verdict |
|---|---|---|---|---|
| Expo + Expo Router + native navigation (native tabs and stack) | n/a (routing) https://docs.expo.dev/router/introduction/ | Real UITabBar, large titles, sheets | Low | Adopt as the shell. |
| NativeWind v4.2.7 + Tailwind v3 | Needs a v3 config; our web is v4 `@theme` CSS, so tokens must be copied into a JS config | Styling only | Two Tailwind versions to maintain | Fallback. |
| NativeWind v5 RC + Tailwind v4 | Same `@theme` CSS syntax as the web, tokens can be shared almost directly | Styling only | RC, not for production | Watch; adopt when stable or if the spike passes. |
| React Native Reusables | Rides on NativeWind | shadcn look, not iOS look | Components are web-shaped | Use selectively for Dialog-like pieces; not for navigation, sheets, lists. |
| Tamagui | Own token system, own compiler https://tamagui.dev/ | Good | Large, own conventions | No. A third styling system beside Tailwind. |
| Gluestack https://gluestack.io/ | NativeWind-based in v2 | OK | Another layer | No. |
| React Native Paper https://callstack.github.io/react-native-paper/ | Material 3 only | Android look | Wrong platform | No. |
| Expo UI (SwiftUI) | Not tokens; uses system styling and modifiers | Most native, gets Dynamic Type, haptics, system sheets free | New, fewer components, iOS only | Adopt for system surfaces: bottom sheet, swipe actions, menus, date picker, tab bar. |
| Pure native SwiftUI | None | Best | A second codebase, a second team skill | No for v1; reconsider for widgets (they must be SwiftUI anyway). |

**Recommendation.** Expo + Expo Router (native tabs/stacks) + Expo UI SwiftUI components for system chrome (sheets, swipe actions, menus, pickers) + plain React Native for our own domain blocks styled by a small token module. Decide NativeWind v5 vs. a hand-written token object in a one-day spike; default to the token object (no styling library) until v5 is stable. [inference] iPhone only means no Android constraints, so we should not give up native chrome to share one Android-compatible component set.

### 4.2 Sharing tokens with the web

Today the web has tokens in an `@theme` block in `src/app/globals.css`, type roles in `src/app/base.css`, and the contract in `docs/DESIGN.md`. Tokens are CSS custom properties, which React Native cannot read.

| Approach | How | Pros | Cons |
|---|---|---|---|
| Single source JSON (W3C Design Tokens format, https://www.w3.org/community/design-tokens/ ) generating CSS and a TS file | A script writes `@theme` for web and `tokens.ts` for the app | One truth, round-trips with Figma | We must move the web's tokens out of CSS first. |
| Parse `globals.css` into `tokens.ts` at build | A script reads the `@theme` block (a plain regex or PostCSS) | No change to the web | Brittle if the CSS shape changes. |
| Hand-copy | | Fastest | Drifts. |

**Recommendation.** Parse-from-CSS script now (web stays the source), a test that fails when the app's `tokens.ts` differs from the CSS, move to W3C JSON later if the app grows. Share colours, radii (8 pt, `rounded-lg`), spacing and type roles; do not share component code. Money formatting and status words are shared as plain TS from `src/lib/money/words.ts` and `src/lib/admin/jobs.ts` through the API package, never retyped. [inference]

Type: map our roles (`type-title` 36, `type-heading` 24, `type-body`, `type-label`, `type-meta`, `type-caption`, `type-figure`) to iOS text styles (largeTitle, title2, body, subheadline, footnote, caption, custom scaled for figure) so Dynamic Type applies. Fonts: Barlow Condensed for display headings only (loaded with `expo-font`, scaled with `PixelRatio`/font scale), body in the system font (SF) for legibility and free Dynamic Type; Source Sans 3 is not needed in-app. [inference, check with Hannah because it is a brand choice]

### 4.3 Tap to Pay on iPhone and Stripe Terminal

Facts [fetched] from https://docs.stripe.com/terminal/payments/setup-reader/tap-to-pay.md?platform=ios :

- Requires an iPhone XS or later on a supported iOS version (a one-year or newer iOS); not on iOS betas.
- Cards: Visa, Mastercard, American Express, Discover contactless, NFC wallets; PIN entry supported on iOS 16.4 or later.
- Stripe includes it in the Terminal iOS SDK and the **Terminal React Native SDK**.
- Apple entitlement `com.apple.developer.proximity-reader.payment.acceptance`: a development entitlement first, then a distribution entitlement after internal testing, and a submission to Apple for approval.
- Apple requires a "How to Tap" instructional overlay when enabling Tap to Pay, via `ProximityReaderDiscovery` (iOS 18 and later; provide your own fallback for earlier).
- Best practice: connect to the reader in the background at app start and reconnect when the app returns to the foreground.
- The US is in the available list.

Apple's UI rules (HIG "Tap to Pay on iPhone", https://developer.apple.com/design/human-interface-guidelines/technologies/tap-to-pay-on-iphone/ and marketing guidelines https://developer.apple.com/tap-to-pay/marketing-guidelines/): the fetch returned only the title, so the specifics below are [recalled] and must be read before design: show the amount before the tap, use the system payment sheet for the tap, show the contactless symbol, do not mimic or restyle the system sheet, show clear success and failure, offer a receipt, and keep merchant education available. Treat each as "verify" until read. React Native entitlements need a custom dev build, not Expo Go [inference].

| Checkout design choice | Option A | Option B | Recommendation |
|---|---|---|---|
| Entry | Full-screen "Collect $145" with the card total | A sheet | Full screen (Square-style): amount largest, one primary, "Other way to pay" beneath for check, Venmo, cash, invoice. |
| Receipts | Text/email after paid | Ask each time | Automatic to the customer's preferred channel; matches the web's receipt rules. |
| Failure | Generic | Reason + next step ("Card declined. Try another card or send an invoice.") | Reason plus next step, error haptic. |
| Offline | Queue | Block | Block with the words "Card payments need a connection. Record cash or check, or send an invoice." |

### 4.4 Plan implication

The entitlement approval and a custom dev client are lead-time items. Start the Apple request early; it gates the real Tap to Pay test. [inference]

---

## 5. Component-quality bar

### 5.1 States checklist (every component, before it counts as done)

Default, pressed, focused (keyboard and VoiceOver), disabled (with a reason when it is a gate), loading (skeleton, not spinner, for lists), empty, error, offline/queued, selected, long text (wraps, never ellipsis for names that matter), very large Dynamic Type (AX3), Increase Contrast, dark mode, right-to-left not required. Source of the "state layers" idea: https://m3.material.io/foundations/interaction/states/overview [recalled]; Primer's component checklist https://primer.style/ [recalled].

### 5.2 Motion and haptics spec

| Moment | Motion | Haptic |
|---|---|---|
| Sheet present/dismiss | System spring (use the native sheet, do not hand-roll) | none |
| Row to done | 160 ms settle, row moves to Done group | success |
| Chip select | 100 ms, no bounce | selection |
| Toast with Undo | 4 s (10 s when it carries a customer-facing action), paused on touch | none |
| Reduce Motion on | Cross-fades only | unchanged |

The 160 ms settle and toast times are copied from our web calendar and toast specs in `CLAUDE.md`, so web and app feel alike. [inference]

### 5.3 Accessibility testing

- VoiceOver: every control has a label and role, the reading order matches the visual order, grouped rows read as one sentence ("9 am, Andrea Reyes, 480 Briggs St, Scheduled"). Apple: https://developer.apple.com/documentation/accessibility and https://developer.apple.com/design/human-interface-guidelines/voiceover [recalled]. React Native props: https://reactnative.dev/docs/accessibility
- Accessibility Inspector in Xcode for contrast and target size audits.
- Dynamic Type: run every screen at the default and AX3 in a test; nothing may be clipped or hidden.
- Automated: a Maestro or Detox smoke test for the Today to Done to Paid flow; unit tests on the token module; the web's existing axe-in-Storybook rule has no app equivalent, so a short manual checklist stands in. [inference]

### 5.4 Tokens: primitive, semantic, component

How public systems do it: Atlassian https://atlassian.design/foundations/tokens/design-tokens/ , Primer https://primer.style/foundations/primitives/ , Material https://m3.material.io/foundations/design-tokens [all recalled].

| Layer | Example | Rule |
|---|---|---|
| Primitive | `orange-600 #D97706`, `navy-800 #2B3544` | Raw values only; never used by a component. |
| Semantic | `color.action.primary`, `color.text.default`, `color.status.success` | What a component uses; light/dark values differ here. |
| Component | `button.primary.background` | Only when a component needs to deviate. |

Naming: dot or kebab names from role not appearance (`text.muted`, not `grey-500`); the same names as the web's tokens where they exist (`--primary`, `--navy`, `--cream`). Versioning: tokens file carries a version, changes listed in a changelog in `docs/DESIGN.md`; a rename is a breaking change and ships with a codemod or find-replace. [inference]

### 5.5 Keeping it consistent (our existing habits, applied)

- One component per pattern; check the others when one changes (Hannah's rule from Nov 17).
- A catalog like Storybook: React Native Storybook https://storybook.js.org/tutorials/intro-to-storybook/react-native/en/get-started/ [recalled] or an Expo "gallery" screen in dev builds; every component has a story per state in 5.1.
- A gate script like `scripts/design-gate/` that fails on a hardcoded hex or a raw font size in app code. [inference]
- Plain words come from one file, shared with the web (`UX_WRITING.md`).

---

## 6. The ten highest-leverage decisions, ranked

1. **One primary action per screen, pinned at the bottom, labelled verb plus object** ("Mark done", "Collect $145"), 56 pt tall; state-driven like the web footer.
2. **Field door contrast to AAA (7:1) for text and amounts, regular and semibold weights only, no colour-only status.** Light theme designed first.
3. **Native chrome for navigation:** Expo Router with native tabs and stacks, a bottom tab bar, large titles on lists, a visit as a medium-detent sheet (Expo UI SwiftUI for sheets, swipe actions, menus).
4. **Offline-first for everything except card payments:** cached Today, a visible outbox with clock and count, idempotent replay; card checkout says plainly when it needs a connection.
5. **Tap to Pay as a full-screen, amount-first checkout** with other methods one tap away; start the Apple entitlement now (long lead time) and read Apple's Tap to Pay HIG before designing it.
6. **Type by role mapped to iOS text styles,** Dynamic Type to AX3 tested on every screen; 48 pt controls everywhere.
7. **Tokens parsed from the web's `globals.css` into `tokens.ts`,** with a drift test; share colours, radii, spacing, type roles, money words; never share component code.
8. **Haptics as the sunlight backup channel:** success on done and paid, error on failure, selection on chips; one signal per event.
9. **A states checklist and an in-app gallery as the quality gate** (default, pressed, disabled, loading, empty, error, offline, AX3, Increase Contrast, dark) plus a design-gate script that bans hardcoded colours and sizes.
10. **Widget first, then App Intents, then Live Activity:** Next-stop widget, then "Mark done", "On my way" and "What's next" intents; Live Activity only after the team asks for it.

## 7. Recommended stack

- Expo (current SDK, custom dev client, EAS Build), Expo Router with native tabs and stacks.
- Expo UI (SwiftUI) for system surfaces; plain React Native components for domain blocks (VisitRow, TodayMoney, PriceLines, DayCalendar equivalents).
- Styling: a small generated `tokens.ts` plus StyleSheet; evaluate NativeWind v5 (Tailwind v4) in a one-day spike and adopt only once it leaves release candidate.
- `expo-symbols` for icons, `expo-haptics`, `expo-notifications`, `expo-image-picker` or camera, a SQLite or MMKV cache for offline.
- Stripe Terminal React Native SDK for Tap to Pay on iPhone.
- Widgets and Live Activities as native SwiftUI targets added by config plugin, later.
- Same GraphQL/REST API as the web via the existing handlers; no new backend for the app.

## 8. What we will NOT do

- No Android, no iPad layout, no web-view wrapper of the admin.
- No Tamagui, Gluestack, React Native Paper or a second styling system beside our tokens.
- No hand-rolled sheets, tab bars or navigation transitions.
- No full local-first sync engine in v1.
- No custom icon set beyond the logo.
- No colour-only status, thin font weights, grey text below the muted token in the field door, or red used for anything but destructive/failed.
- No gesture-only actions (every swipe has a button).
- No restyling or imitating Apple's Tap to Pay system sheet.
- No promises about glove use, sunlight performance or Live Activity behaviour until tested on a device outdoors.
- No invented copy: all words come from `docs/UX_WRITING.md` or are asked of Hannah first.

## 9. Open questions for Hannah and for the next research pass

1. Read Apple's Tap to Pay HIG and marketing guidelines in a browser and copy the exact rules here (the fetch tool could not).
2. Verify each [recalled] HIG claim before it becomes a rule; especially Live Activity limits.
3. Find a citable study on screen readability in sunlight to replace the 7:1 rule of thumb, or test on a phone outdoors with Ryan.
4. Five real screenshots each of Jobber, Housecall Pro and Square for the teardown table.
5. Body font in the app: system font or Source Sans 3 (brand call).
6. Does the owner want customer-facing ETAs ("On my way" Live Activity) or only a tech's own glance?
7. Is Ryan's phone supported (iPhone XS or later and a current iOS) for Tap to Pay?
