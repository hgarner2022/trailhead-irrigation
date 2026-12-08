# Field app audit: Ryan and the techs in the truck

Date: Nov 30 2026. Read-only audit of the `review-view` worktree plus web research. "Inference" marks my judgment where no source says it.

## What the phone experience is today (from the repo)

- Admin is laptop-first by decision: DESIGN.md line 391, "Hannah on a laptop is the main user and Ryan on a phone is the second."
- Below 768px the rail becomes `AdminTabBar` (Home, Schedule, Customers, Jobs, More). Grids become `DataGridCard` cards. Panels are full-height sheets.
- Home (`HomeScreen.tsx`) on a phone stacks: header with New job, the four-figure `TodayMoney` strip, "Today's jobs" (`TodayVisits`: By job / By person tabs, an area legend, `TodayVisitRow`s), the map folded under, then Needs action. The first visit sits below roughly a screen of office content (inference from the order).
- `TodayVisitRow` shows window, **first name and town**, service, initials and pills. It has no street, gate note or call/navigate. Every action needs a tap to open the panel first.
- Visit panel footer (`visit-bar-model.ts`): a manager on today's visit gets Mark done (primary), Move and Not done (secondary). **On my way is under More** (`VisitOnMyWay.tsx`, a ConfirmDialog). A tech (`access` "collect") gets **Mark done only**: no On my way, no Send a text.
- Per CLAUDE.md, a tech never sees the gate code, access note or on-site contact phone (`gateYard`).
- The Directions link exists in the Schedule prototype's `VisitPeek` (Google Maps URL). Phone is a `tel:` fact in `VisitPanel`. Photos block opens the camera (Step 5) and Collect is beat two after Mark done.
- `src/app/manifest.ts` is the **marketing** manifest (`start_url: "/"`). It has no service worker and no offline cache. Without signal the admin is a blank page (inference: no SW found in `src`).
- Targets are 44px (`min-h-11`, `size="touch"`), text 14px (`text-sm`).

## 1. How the best competitors do the field view

| Screen | Jobber | Housecall Pro | ServiceTitan | Workiz |
|---|---|---|---|---|
| Today | Schedule tab with day/list/week/3-day/map views; Time Sheet tab Clock In/Out | Assigned jobs list | Assigned jobs | Jobs list |
| Job detail | Client, title, address, status, arrival window. Icons for call, text, directions and on my way, then Start Timer, Complete Visit and a … menu | Job page with the workflow row On my way, Start, Finish | Job with status buttons (arrived, checked in, on hold, paused, complete) | Details tab, status change, Finance tab |
| On my way | One icon opens the editable template; the minutes become the default; hidden if no textable number | Starts the travel clock; customer notified on the **first** tap only | Status update, works offline | ETA / "running late" message |
| Complete | Complete Visit, then Close job & invoice now / later / Leave job open | Finish job stops time for everyone; only one person can finish | Complete status offline | Status change |
| Payment | Collect Payment: card (Jobber Payments / reader), cash, check, other; partial amount editable | n/a in sources read | Keyed card, check, ACH, cash **offline** ("Deferred Payments"); tap needs signal | Add payment to job or collect on invoice; card needs Workiz Pay |
| Photos/notes | Notes tab, Add note, + for photos and files | n/a | Notes, photos, signatures offline | n/a |
| Offline | Older support answer: only internal notes offline. A Mar 18 2026 update is titled "Keep working in Jobber, even without internet" (body not readable, 403) | not found | Most core work offline; auto-sync; "Sync Pending" label | not found |

**What is left out on purpose (inference from the flows):** The field app has no reports, settings, bulk scheduling or multi-person calendars. Billing setup stays at the office. The job page is a short fixed sequence of state buttons (on my way, start, complete), and the money step comes after completion. Jobber puts contact actions as an icon row at the top of the visit, not in a menu. Reviewers report Jobber's app is slow with photos and lacks desktop features (Capterra, GetApp), so even the leader's field app is deliberately thinner than its desktop.

## 2. PWA vs native vs Expo vs responsive web

| Capability | Responsive web (today) | Installed PWA on iOS | Expo / React Native | Native Swift + Kotlin |
|---|---|---|---|---|
| Install icon | Bookmark | Yes. iOS 26 opens home-screen sites as web apps by default. No install prompt API | Store / TestFlight | Store |
| Push | No | Since 16.4, **installed only**, always visible, no silent refresh | Yes | Yes |
| Offline | No | Service worker + IndexedDB work. **No Background Sync or Fetch.** Storage can be evicted (7-day script-storage cap cited since 13.4; Safari 17 raised quotas, sources conflict) | SQLite / MMKV, durable | Durable |
| Camera | `<input capture>` / getUserMedia | Same (getUserMedia since 13) | Full | Full |
| Background location | No | Not documented. One iOS 26 report of location denied in an installed PWA | Yes via TaskManager. Needs a dev build and "Always" permission; Play review required | Yes |
| Tap to Pay on iPhone | No | No (no web path in Stripe docs) | Yes, Stripe Terminal RN SDK, iPhone XS+ | Yes |
| Badging | No | 16.4+, installed | Yes | Yes |

**Cost and timeline (inference, not quoted from a source):**
- **Responsive web, field mode:** 1 to 3 weeks on the existing Next.js code and the same API. $0 extra.
- **PWA layer** (admin manifest scoped to `/admin`, service worker caching today's route, outbox queue in IndexedDB, web push): +2 to 4 weeks. Apple Developer not needed.
- **Expo app** reusing the `/api/v1` handlers and `callApi` model: 8 to 14 weeks for a first App Store build of the 5 screens with offline queue. Costs: Apple $99/yr, Google $25 once, EAS build optional (free tier exists; pricing not verified). Ongoing OS-update maintenance.
- **Native twice:** roughly double the Expo estimate and two codebases. Not sensible for 2 to 5 people.

Practitioners and vendors agree the field app should keep working through dead zones and sync without manual action (ServiceTitan docs, AppFabric). For a 2 to 5 person crew, every big competitor ships native apps, but they serve thousands of companies. For one company, web first and Expo later is the proportionate path (inference).

## 3. Gap list against our screens

| # | Gap | Where |
|---|---|---|
| 1 | No field-first entry. Home leads with New job, the money strip and By job/By person tabs before the next stop | `HomeScreen.tsx`, `TodayVisits.tsx` |
| 2 | No "next stop" card. Nothing says which visit is next for *me* | `today-model.ts` has route order but no "mine, next" |
| 3 | The row shows no street address and has no call/text/navigate. Every action takes 2+ taps | `TodayVisitRow.tsx` |
| 4 | On my way is hidden in More for managers and **absent for techs** | `visit-bar-model.ts` lines 28, 33 |
| 5 | A tech cannot see the gate code or access note, the one thing a tech needs at the gate (a policy question for Hannah, not a bug) | `gateYard`, CLAUDE.md Step 3 |
| 6 | Directions exist only in the Schedule prototype peek, not in the live visit panel | `VisitPeek.tsx` vs `VisitPanel.tsx` |
| 7 | No offline: no service worker, no outbox. Mark done, payment record, note and photo all fail silently or block in a dead zone | `manifest.ts` (marketing only); no SW |
| 8 | No sync state ("saved on phone / sent") anywhere | n/a |
| 9 | Photo upload needs signal through a Blob client upload; no retry queue beyond the block's "Try again" | `src/lib/photos/upload.ts` |
| 10 | No filter to "my day" for a tech; By person shows everyone | `TodayVisits.tsx` |
| 11 | Targets are 44px, below the 56 to 72px glove guidance, and body text is 14px | DESIGN.md density, `TodayVisitRow` `size-7` initials |
| 12 | Collect is beat two after Mark done, which matches Jobber. But check number or Venmo handle means typing; no quick-amount chips (inference) | `CollectPayment` |
| 13 | No Tap to Pay or card-present option. The card on file covers most passes; one-off customers get "Send an invoice" | n/a |
| 14 | Installed icon opens the marketing site (`start_url: "/"`) | `src/app/manifest.ts` |

## 4. Field UI rules

1. **One screen per question:** "Where next?", "I'm here", "Done, paid?". No tabs, legends or money strips in the field view.
2. **Targets:** at least 56px for any field control and 64 to 72px for the primary, with 16px or more between adjacent buttons. The platform 44pt/48dp baseline is not enough with gloves (AppFabric, DEV).
3. **Primary action pinned at the bottom**, full width, in thumb reach. Only one primary per state.
4. **Glare:** body at least 16px, the address and name larger, near-black on white, no low-contrast muted text for anything that must be read at the gate. State is never shown by colour alone (sources: AppFabric, Glance).
5. **No typing where a tap will do:** amount prefilled from the lines; payment method as large chips; note by voice dictation (keyboard mic) or photo; check number optional.
6. **Tap and long-press only**, no swipe-only actions (AppFabric).
7. **Offline is normal:** every write goes to a durable local outbox first. The UI shows each item's state (for example sent, waiting, failed) and one quiet global indicator; labels TBD. Conflicts are surfaced, never silently last-write-wins (GeekyAnts, AppFabric).
8. **Contact actions as an icon row at the top of the visit**: Navigate, Call, Text, On my way, as Jobber does.
9. **The access info sits next to Navigate**, because that is when it is needed.
10. **Every customer-facing send is confirmed once and idempotent.** On my way goes once per visit, as `messages.send` already enforces and as Housecall Pro does on first tap.

## 5. Recommendation

**Within weeks: a "field mode" inside the existing web app, made an installable PWA.** Do not start with a native app.

- **Route:** `/admin/today` (or Home on a phone when the signed-in person has a truck label). Scope it to the signed-in person, reuse `todayView`, the visit panel's actions and the existing handlers. Add no new API except reading the person's own day.
- **Admin manifest:** `start_url: /admin/today`, its own name and icon, `display: standalone`. Ryan adds it to the home screen; iOS 26 opens it as a web app.
- **Service worker:** cache today's and tomorrow's route data plus the app shell. An **IndexedDB outbox** for Mark done, payment record, note and on my way, replayed on `online` and on app open (iOS has no Background Sync). Photos are stored locally and uploaded when back online. Each queued write carries an idempotency key; the API core already has idempotency.
- **Policy questions for Hannah before building:** may a tech see the gate code and access note on their own visit today? Does a tech get On my way?
- **Web push later**, for "new visit added to your day", after install.

**Rough size (inference):** field screens 1 to 2 weeks; PWA shell and outbox 2 to 3 weeks; on-signal walkthrough in the truck before shipping.

**Path to a real app (only if a trigger fires):** Triggers would be Tap to Pay demand, reliable background location or push that must not depend on home-screen install, or more than about 5 techs. Then build Expo + React Native against the same `/api/v1`, porting only the 5 field screens and leaving the office on the web. That matches how Jobber and Housecall Pro split field and office (inference).

### Sketch of the field screens (all labels TBD)

1. **My day.** At top: the sync state (one small line) and the date. Then a big **next stop card**: street address large, customer name, service, window, access note line (if allowed), and three big buttons in a row: navigate, call, text. Under it, the full-width primary **on my way**. Below: the rest of today's stops as a numbered list (route number, street, service, done/paid mark). There is no money strip and no New job.
2. **At the visit.** Header: street and customer. Access block (gate, must-be-home, controller location, zones). Lines ("What's included"). Photos block with a large add-photo button. Note button (dictation). Pinned primary: **mark done**; secondary: not done.
3. **Paid?** Shown right after mark done. The amount comes from the lines. Large method chips: card on file (preselected when present), check, Venmo, cash, send invoice, pay later. Optional reference field. One pinned confirm. Then the next stop card opens.
4. **Queue / sync.** Lists anything waiting or failed, each with retry; an empty state when all is sent. Reachable from the sync line.
5. **My week.** A read-only list of my next days, each day's stops by street and service.

## Sources read

- Jobber fieldworker guide: https://help.getjobber.com/hc/en-us/articles/7453632138391
- Jobber search results summarising on-my-way and complete visit (help center 11-3, 6-8): https://help.getjobber.com/hc/en-us/sections/7447387325463-Jobber-App
- Jobber offline: https://community.getjobber.com/discussions/job-details-scheduling/struggling-with-accessing-job-info-in-remote-areas-%E2%80%93-any-offline-workarounds/5262 ; https://productupdates.getjobber.com/134787-keep-working-in-jobber-even-without-internet (title only, 403) ; https://help.getjobber.com/hc/en-us/articles/360037203234-Troubleshooting-Tips-How-to-Help-Us-Help-You
- Housecall Pro time tracking: https://help.housecallpro.com/en/articles/2795146-time-tracking-overview
- ServiceTitan offline: https://help.servicetitan.com/docs/servicetitan-field-mobile-app-offline-capabilities
- Workiz (search snippets; page 403): https://help.workiz.com/en/articles/4812389-managing-jobs-on-mobile
- Reviews: https://www.capterra.com/p/127994/Jobber/reviews/?page=4 ; https://www.getapp.com/operations-management-software/a/jobber/reviews
- iOS PWA: https://firt.dev/notes/pwa-ios/ ; https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide ; https://heise.de/-10749652 ; https://developer.apple.com/forums/thread/804381
- Expo background location: https://docs.expo.dev/versions/latest/sdk/task-manager ; https://expo.dev/blog/how-to-build-a-resilient-activity-tracker-with-expo
- Stripe Tap to Pay: https://docs.stripe.com/terminal/payments/setup-reader/tap-to-pay?platform=ios ; https://support.stripe.com/questions/tap-to-pay-on-iphone-and-stripe-terminal
- Field UX: https://app-fabric.pages.dev/blog/2024-03-field-workforce-ux ; https://dev.to/alichherawalla/mobile-apps-for-frontline-workers-how-us-manufacturing-and-industrial-companies-equip-field-teams-317c ; https://thisisglance.com/learning-centre/how-should-i-design-apps-for-construction-workers ; https://customer-experience.geekyants.com/book/it_services/chapter_21.md
