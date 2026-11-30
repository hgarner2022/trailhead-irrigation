# Delight, zero states and service entry points: audit and recommendations

Date: Nov 30 2026. Read-only audit of the `review-view` worktree, plus web research. Each source is cited inline. **Inference** marks judgement that is mine and not taken from a source.

## What I read in the repo

- `src/app/base.css` has one motion set: `--motion-press` 100 ms, `--motion-fast` 160 ms, `--motion-base` 220 ms, `--motion-draw` 520 ms and one easing. It also has the `.settle`, `cal-*`, `.svc-icon` and draw-check rules. Every rule is switched off under `prefers-reduced-motion`.
- `EmptyState.tsx` takes a title, one line and at most one action. The `scene` prop (`TrailIcon`: trail, signpost, compass, photo, receipt) is used only on customer screens. The admin keeps a small Lucide icon in a stone circle, or no icon at all.
- `scene` is used in `NextVisitCard` (trail), `VisitsScreen` (trail and signpost), `AccountNotFound` and `PayNotFound` (compass), and `Photos` (photo, `sm`).
- Route boundaries: there are `not-found.tsx` files for site, checkout, pay and account. The only `loading.tsx` is in the admin shell. **There is no `error.tsx` or `global-error.tsx` anywhere.**
- Booking: `BookingForm` already accepts `initial.service` (`booking-form-model.ts`). `stepsFor` counts address, service, details, day, contact, card and review; a quote is address, quote-service, details and contact. The live `/book` still embeds Jobber (`JobberEmbed`). The blowout page links to `/book?service=winterization`, which is a Jobber-era parameter. The other service pages link to a bare `/book`.
- Catalogue conflict (`src/lib/booking/services.ts`): `install` and `water-efficiency` are `kind: "day"`, meaning bookable. Only `big-repair` and `lights` are `quote`. The brief asked for "installation and water efficiency (request a quote)". That contradicts the catalogue and CLAUDE.md, where Hannah decided on Nov 20 that the installation design visit and water efficiency are bookable. **Question for Hannah**, answered for both readings in section 3.

---

## 1. Ten small moments that feel fun but stay calm

The research agrees on three principles:
- A microinteraction is a trigger and its feedback, and it "should always serve a purpose". Playful effects "can undermine" a professional brand ([NN/g, Microinteractions](https://www.nngroup.com/articles/microinteractions/)).
- Motion should explain where something came from or what changed, stay brief, and give way to Reduce Motion ([Apple HIG, Motion](https://developer.apple.com/design/human-interface-guidelines/motion)).
- The best-known "fun" moment in SaaS, Mailchimp's high five, sits at **the one moment of anxiety**: just after you send. It is not spread across every screen ([Mailchimp, Freddie high five](https://mailchimp.com/resources/designing-the-freddie-high-five-animation-for-facebook-ads/); [The Next Web](https://thenextweb.com/news/genius-mailchimps-sweaty-monkey-finger)).

Showing the work being done raises perceived value. This is Buell and Norton's "labor illusion", popularised by the Domino's tracker ([HBS/DASH paper](https://dash.harvard.edu/server/api/core/bitstreams/7312037d-8844-6bd4-e053-0100007fdf3b/content); [The Hustle](https://thehustle.co/originals/how-the-dominos-pizza-tracker-conquered-the-business-world)). NPR warns that trackers can tip into deception ([NPR Planet Money](https://www.npr.org/2026/09/18/nx-s1-5974101/dominos-pizza-tracker-labor-illusion)), so ours must show **only real states**.

**Rule for Trailhead (inference):** keep delight for the two or three moments that carry stress (booking confirmed, paid, visit done). Use the drawing system Hannah already has. No new words, no confetti, no loops, and nothing that moves when the customer did not act.

| # | Moment | Trailhead screen | Reference and why it works | Cost | Clutter risk |
|---|---|---|---|---|---|
| 1 | **Booked: the trail draws to the sun.** The `trail` drawing draws once over "Booked for Tue, May 5". The existing words stay; nothing is added. | Booking `done`, Season Pass checkout `done` | Mailchimp high five: a reward placed at the moment of release ([Mailchimp](https://mailchimp.com/resources/designing-the-freddie-high-five-animation-for-facebook-ads/)) | S (reuses `TrailIcon`) | Low. Only one drawing on the screen. |
| 2 | **The pass card lands.** On the done step, `PassCard` rises 8 px and settles in `--motion-base`, then the two visit dates fade in staggered by `--motion-card-stagger`. | Checkout done, `/account/pass` on first view only | Apple Wallet's card-added motion (inference: a known pattern, not a cited source). The physical card *is* the product. | S (tokens exist) | Low, if it plays only once per pass. |
| 3 | **Press feedback on choices.** The `.opt` 100 ms press scale already exists. Extend it to `ZoneChips`, `ChoiceChips` and `TimeChips` so every tap answers within 100 ms. | Booking service, details and day steps | NN/g: feedback "near the trigger" | S | None. It is just feedback. |
| 4 | **The step answer rolls forward.** When Continue is pressed, the outgoing step slides 12 px left and fades while the next comes in (`cal-enter` pattern), reversed on browser Back. | Every booking step | Apple HIG: motion shows where a view came from. Baymard: show feedback between steps ([Baymard, progress indicators](https://baymard.com/blog/progress-indicator-ui-ux)) | M (history-aware direction) | Low. Under Reduce Motion it becomes an instant swap. |
| 5 | **Price settles when zones change.** The price in `PriceLines` cross-fades in 160 ms with tabular numerals, so the number never jumps sideways. | Booking details, Season Pass calculator | Stripe Checkout's quiet total update (inference) | S | None |
| 6 | **"Paid" check stamp.** The existing draw-check (one stroke, 220 ms) plays beside "Paid" with the receipt number. No extra badge. | `/pay/[id]/paid`, receipt page | Stripe's payment success check (inference, a widely seen pattern). It closes the stress loop. | S | Hannah rejected orange check badges, so draw it in navy or `success` green, line only. |
| 7 | **Visit progress, real states only.** On the visit page, a thin line with three points: Day set, Window told (once the day-before text exists), Done. The current point is orange. It is drawn from facts we already have (`windowTold`, done). | `/account/visits/[id]`, Home next-visit card | Domino's tracker / labor illusion, honest version ([HBS paper](https://dash.harvard.edu/server/api/core/bitstreams/7312037d-8844-6bd4-e053-0100007fdf3b/content); [NPR caveat](https://www.npr.org/2026/09/18/nx-s1-5974101/dominos-pizza-tracker-labor-illusion)) | M | Medium. Three labels at most, no times. Leave it out if Hannah finds it busy. |
| 8 | **Mark done gets a small win for Ryan.** The visit row strikes through over 220 ms and moves into "Done today", whose count ticks up. Beat two ("How is this paid?") then slides in. | Admin Today, visit panel | Linear's calm "all caught up" ([saasui.design, Linear](https://www.saasui.design/pattern/empty-state/linear)); Things-style completion (inference) | S | None. It is the state change itself. |
| 9 | **End of day.** When every visit of today is Done, Home's "Ahead today" group reads "Nothing ahead today." and the `trail` drawing plays once at `sm` size. | Admin Home | Linear's "you're all caught up" | S | Low. Admin otherwise uses no scenes, so this is the one exception. Hannah should decide. |
| 10 | **Calendar day pick.** `DayCalendar`'s `.settle` exists. Add a 160 ms slide of the time chips under the grid when the day changes, so the eye follows the cause. | Booking day, Reschedule, checkout days | Apple HIG: motion explains a change | S | None |

Also check across all ten: under 375 px nothing may exceed one screen height, and every animation must keep the final layout during the motion (transform and opacity only, no layout shift).

---

## 2. Zero states

**What a great empty state contains.**
- NN/g: a status message, a learning cue and a direct path. Never a fully blank screen, and never "no records" while data is still loading ([NN/g, Empty states](https://www.nngroup.com/articles/empty-state-interface-design/)).
- Carbon: an optional image, a short title, one line of next step, and one primary action. For a data table, the empty state replaces the entire table ([Carbon, Empty states](https://carbondesignsystem.com/patterns/empty-states-pattern/)).
- Vercel Geist: one primary action, a second only if there are two genuine paths, and no critical warnings inside an empty state ([Geist](https://vercel.com/geist/empty-state)).
- Linear keeps copy minimal, with one button and a reassuring tone ([saasui.design](https://www.saasui.design/pattern/empty-state/linear)).

**When NOT to use an illustration** ([Carbon](https://carbondesignsystem.com/patterns/empty-states-pattern/)):
- In small spaces, use text only.
- When several empty states can appear on one screen, repeated pictures "lose impact".
- For serious errors, choose images with care. Illustrations should be hidden from screen readers (TrailIcon already is).

**Trailhead's current rules match this.** Customer zero states get drawings; the admin's are text and an icon. Keep it that way. **Inference:** in the admin, a drawing belongs only on a first-run screen, never inside cards, grids or panels.

**One wording tension.** Some sources call "Nothing here" negative ([saasui.design roundup](https://www.saasui.design/empty-state-ui-design)). Hannah's rule of only the words that are needed favours plain status ("No photos yet."). Keep the plain status. It is honest and calm.

### Audit of existing zero states

| Zero state | Has | Verdict |
|---|---|---|
| Customer Home, nothing booked (`NextVisitCard`, trail) | title, drawing, Book Online | Good |
| Visits, none at all (signpost) | title, line | Good. Check that there is one action (Book Online). |
| Visits, nothing ahead (trail) | title | Good |
| Visit, no photos (photo, `sm`) | title | Good. `sm` size fits Carbon's small-space rule. |
| AccountNotFound / PayNotFound (compass, `page`) | h1, the way on, Text/Call Ryan | Good |
| Admin grids: No jobs / customers / visits yet, plus "No X match." with Clear filters | text | Good. Matches Carbon (the empty state replaces the table). |
| Admin Home: "Nothing booked today." with Open Schedule; "Nothing needs you." | text, one action | Good |
| Cmd+K: "Nothing found. Check the spelling or try the street." | text | Good |
| Season Pass tab with no pass: sell card | card artwork | Good (agreed) |

### Missing or unverified zero states

| Missing | Where | Recommendation |
|---|---|---|
| **Error boundary** (no `error.tsx` or `global-error.tsx` in any group) | account, pay, booking, checkout, admin | `error.tsx` per route group. Customer: compass `page` with "Something went wrong on our side.", Try again, Text Ryan. Admin: text-only with Try again. **Highest priority.** NN/g: blank or broken screens destroy trust. |
| **Loading** (only the admin shell has `loading.tsx`) | `/account/*`, `/pay/*`, `/booking` | Skeletons that match the page layout (`ui/skeleton.tsx` exists). Use them for whole-page loads under 10 s; show nothing under 1 s ([NN/g, Skeleton screens](https://www.nngroup.com/articles/skeleton-screens/)). Never show an empty state before the data arrives (NN/g). |
| **Offline / request failed** inside a step | booking Continue, Reschedule, Pay, Photos upload | Inline line at the field or button: "No connection. Try again." with the button kept. Photos already does "Upload failed. Try again." Copy that pattern. |
| **No invoices** | customer Home: nothing to pay | Show nothing (correct). Only an empty *list* needs a state, and the account has no invoice list. |
| **No receipts** | the receipt drawing is unused | Fine to keep unused until there is a list. |
| **Admin first run** (zero customers and zero jobs at once) | Home, Customers, Jobs | One first-run Home state: "Add your first job." with New job (Geist "blank slate"). Grids keep their text. This is the one admin place a drawing could live. |
| **Schedule empty week/day** | Schedule Week, Day, Unscheduled tray | Verify. "Nothing on the calendar." exists. The tray should say "Every visit has a day." rather than vanish (inference). |
| **Reports with no data** | Reports | "No comparison yet" exists. Check that charts render an empty state, not empty axes. |
| **Notes and history / Messages empty** | panels | "No messages yet" exists. Verify Notes and history. |
| **Booking: no open days** in a service's window | booking day step | Needs a state: "No open days left this season." with Text Ryan. Verify `DayCalendar` with zero open days. |
| **Booking: ZIP outside the area** | address step | Verify the wording is a state with a way on (Text Ryan), not only an error. |
| **Pay page: invoice voided / already paid** | `/pay` | Exists (per CLAUDE.md). Good. |

---

## 3. Entering booking from a service page versus the generic Book Online

**What the tools do.**
- Jobber and Housecall Pro document no service-preselect URL; each Jobber form gets its own link ([Jobber help search results](https://help.getjobber.com/en/articles/online-booking/); [HCP FAQ](https://help.housecallpro.com/en/articles/8330061-online-booking-faqs)).
- Calendly links straight to one event type and pre-fills answers through URL parameters ([Calendly](https://calendly.com/help/how-to-pre-fill-invitee-information-in-your-calendly-link)).
- Airbnb listing URLs carry `check_in`, `check_out` and `adults`, which prefill the booking widget. The evidence is from third-party scraper docs, not official ([Apify example](https://apify.com/automly/airbnb-listings-scraper/examples/scrape-airbnb-listings-for-specific-dates.md)).
- Thumbtack confirms the ZIP, then the category, then that category's questions ([Thumbtack developer docs](https://developers.thumbtack.com/docs/widgets/request-flow)).
- Baymard: the progress indicator must map 1:1 to the real steps, must not change count mid-flow, and past steps should be clickable to edit ([Baymard](https://baymard.com/blog/progress-indicator-ui-ux)).

**Recommendation (inference from the above):** one form and one URL, `/booking?service=<key>`. Arriving with a service **prefills the choice and still shows it as a step**, so the counter stays honest and unchanged (Baymard 1:1). After the address, the service step is shown with the card already chosen and open; one Continue passes it. Changing your mind is a tap on another card on that same step, or Change on Review. Never hide the step, because:
- the address step can make the service unavailable (ZIP or window);
- the Season Pass offer card appears on that step;
- a hidden step would change the count.

Cost: S. `initial.service` already exists; it needs reading from `searchParams`, plus an unknown key falling back to no selection.

| Entry | URL | Behaviour | Counter |
|---|---|---|---|
| Book Online (header, StickyBar, hero) | `/booking` | Address, then all services with none chosen | "Step 1 of 7" (changes to 9 if the pass is chosen later; this is unavoidable and Baymard warns about it, so set the count only once a service is chosen and show "Step 2" without "of N" before that; inference) |
| Spring turn-on | `?service=spring-turn-on` | Card chosen and open. The "Make it a Season Pass" offer still appears (it is the one upsell) | of 7 |
| Fall blowout | `?service=fall-blowout` (replace `?service=winterization`) | Same. Off-season, the card says when booking opens and the day step shows the first open day | of 7 |
| Repair | `?service=repair` | Chosen. A repair keeps "earliest first" on the day step | of 7 |
| Season Pass | `?service=season-pass` from `/season-pass` and its calculator (`&zones=N` prefills zones) | Pass chosen. Details, then Day for the visit within 30 days, then Preference for the other, then contact, card, review. The pass step is visible and changeable to a single visit | of 8 or 9 from the plan; fixed at arrival because the plan depends only on today |
| Installation | today `?service=install` (bookable design visit, per catalogue) | Chosen; the details step asks the install questions | of 7 |
| Water efficiency | `?service=water-efficiency` (bookable, $145) | Same | of 7 |
| *If Hannah wants install and efficiency as quotes* | `?service=install` | Goes to the quote path: address, the request already chosen, details, contact, "Send to Ryan" | of 4. The quote path already has no day or confirm step. |

**Changing your mind (all entries):** tap another card on the service step. Review has a Change link per row that returns to the step and Continue brings you back (already built: `fromConfirm`). Browser Back works because every step is a history entry. Choosing a different service keeps the address and contact and clears only the service details.

**Before go-live:** every service page's `href="/book"` must point to `/booking?service=…` (the spring turn-on, repair, blowout and water-efficiency pages all link bare `/book` today). `ConversionTracking`'s `book_click` matches `/book`, so extend it to `/booking`.

---

## 4. Delight roadmap (no rewrite)

1. **Error boundaries and loading skeletons** for account, pay, booking and checkout. Trust comes before fun. (S to M)
2. **Service deep links**: `?service=` read into `initial.service`, service pages and `/season-pass` relinked, `book_click` extended. (S)
3. **Booked and Paid moments** (#1, #6). Reuse `TrailIcon` and draw-check, no new words. (S)
4. **Press and step motion** (#3, #4, #5, #10) on the existing tokens; check at 375 px and with Reduce Motion. (S to M)
5. **Admin Mark done and end of day** (#8, #9) plus the admin first-run Home state. (S)
6. **Pass card landing** (#2). (S)
7. **Visit progress line** (#7), only after Hannah sees it in Storybook. (M)
8. **Missing zero states**: booking with no open days, ZIP outside the area, Schedule tray, Reports charts. (S each)

Every item goes to Storybook at 375 and 1280 for Hannah before it is wired (her workflow rule).
