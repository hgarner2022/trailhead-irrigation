# Did the field work change the desktop office admin? (Dec 2 2026)

Baseline: `ef0a7a15^1` (`feabd948`, review-prototypes before the field merge). After: `origin/review-prototypes` (`ef0a7a15`). Both run in Storybook (ports 6091 and 6092), every office admin story that is a real screen (admin walkthrough, records as pages, quotes, requests, invoices, jobs grid, job and customer pages, confirmations, navigation, Screens: Home, Schedule, Jobs, New job, Customers, Reports, Settings, and the admin blocks), reduced motion, animations off.

- 1440x900: **1282 stories compared**, pixel-diffed. First pass 250 differed; after the fixes below 53 differ, all classified (a) or (c).
- 1280x800: a sample of 232 stories (every eighth plus every story that differed at 1440 plus every New job and walkthrough Home/Schedule/Jobs/Customers/Settings/Reports story), same method.
- Field stories (`admin-tech-view-*`) are the new phone app and are not compared.

## (b) Unintended changes from the field work: found and FIXED

| # | What changed on desktop | Cause | Fix | Test |
|---|---|---|---|---|
| 1 | Every card heading row with an action ("What's included" + Edit, Property + Edit, Consent + Consent history, Billing, ...) was 18 px shorter and its action link sat lower. About 160 stories (job page, customer page, quotes, requests). | `SectionHeading` took `items-center` and `-my-2.5 flex` on the action for the phone's 44 px target, with no breakpoint | `items-baseline` back from `sm` up; the centred row and negative margin are `max-sm:` only | `SectionHeading.test.tsx` |
| 2 | New job sheet: the Add job / New quote / Sell pass buttons moved from under the form into a pinned footer with a rule above it, below the status text (14 stories). | `NewJobService` and `NewJobPass` always drew the phone's sticky footer | The sticky footer is drawn only with `field`; the office keeps its original placement and spacing | existing New job tests + the stories above |
| 3 | New job sheet body lost its bottom padding (`pb-0`). | same change | `pb-0` only with `field` | |
| 4 | Quote editor: a line's name became a `<button>` (clickable on desktop, cursor pointer, in the tab order). | field build 4 | On a desktop the name is the plain span it was; the tap-to-edit and a tappable price (text, opens the line editor) exist below `sm` only; the price box stays from `sm` up | `QuoteEditor.test.tsx` |

Images: `b1-...png` (job page, before left, after right, taken before fix 1) and `b2-...png` (New job, before fix 2).

## (a) Differences that come from Hannah's decisions

- "N past its window" is now "N late" (Home, Today groups: `blocks-todaygroup--past*`, the Home stories, the walkthrough Home).
- Visit footer for a tech has an admin's actions (two roles); Not done reads "Why", "Pick a new day" / "Later" (the Schedule dialog redesign) wherever its dialog is open.
- Job status "Complete" (job page pills), Schedule dialog redesign, season windows and service checklists in Settings > Services.

## (c) Noise, not changes

- Map tiles load in one run and not the other (`blocks-daymap`, `blocks-scheduler-mappanel`, the map in Home and the Day view, about 25 stories).
- Logo image decoding (a 610 px box at the top left, about 20 stories), a clock and caret blink, and the play function's scroll position or drag state at the moment of capture (`admin-records-as-pages--customer-page-shipped`, `screens-schedule-prototype-nov-25--drop-from-unscheduled`, the quote/invoice/request one-pixel-edge ones).
- `admin-walkthrough-who-are-you--tech-two`, `--ryan-field`, `--who-are-you-test`: these show the FIELD personas, which draw the phone app inside the office's desktop shell. That is the same defect Task 3 fixes for `Admin/Tech view`; the walkthrough's persona page was not given the phone frame (it is not a field story). Flagged for Hannah.
- Not changed and not a regression: `screens-home--busy-phone` etc. differ only by the map and "late".

## What a TECH sees if they open the office web admin on a desktop (today, not changed)

Read from the code on review-prototypes (`(admin)/admin/(shell)/layout.tsx`, `settings/page.tsx`, `reports/page.tsx`, `docs/ROLES.md`, `docs/plans/2026-12-02-tech-scope.md`):

- The live shell (`layout.tsx`) does not pass `tech` to `AdminShell`, so the desktop rail still lists Home, Schedule, Customers, Jobs, Reports, Settings (Requests, Quotes and Invoices appear only in the design stories, not the live rail). `ADMIN_ONLY` hiding Reports and Settings exists in `admin-nav.ts` but the live layout does not use it.
- `/admin/settings` and `/admin/reports` (and `/admin/revenue`) redirect a tech to `/admin` (Home), by `isAdminRole`.
- Every other page loads, and the API returns only the tech's own visits, their jobs and customers, their own schedule, and refuses People, API keys, Settings and Reports calls.
- So a tech on a desktop sees two rail items that bounce them Home. Decision for Hannah: pass `tech` to the shell so those two are not drawn.
