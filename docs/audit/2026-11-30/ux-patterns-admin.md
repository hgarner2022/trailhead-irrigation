# Admin pattern consistency audit (Nov 30 2026)

Read-only. Worktree `review-view`. Baseline read: `docs/plans/2026-11-25-admin-audit-patterns.md` and `docs/review/2026-11-26-*`. Counts are greps over 252 non-story, non-test files in `src/app/(admin)/admin/_screens` plus `src/components/blocks` (paths below are shortened to `_screens/` and `blocks/`). Not re-run: pixel measurements (no browser, per instruction).

## 0. Short version

1. **Fixed since Nov 25 and verified:** `rowOpens` is on every list grid (13 of 16 `<DataGrid>` uses; the 3 without are embedded tables inside cards or the Messages table); `SelectField` has 17 uses; `optionClass` has 32; `TextLink`/`Notice`/`FormRow` are the norm (84 `<FormRow>`); the pill is the one `StatusPill`; no raw palette classes (0 `bg-red-500` style) and no stray hex in components (only `DayMap` map style and comments).
2. **Still the biggest seam: type roles.** `type-admin-*` is in 28 of 252 files (88 uses); `text-xs/sm/base/lg/xl…` is in 166 files (488 uses), 97 of them in the shipped (non-design) screens. 9 files mix both. Panel titles use the customer role `type-heading` (`blocks/SidePanel.tsx:121`) while record pages use `type-admin-title` (`blocks/RecordPage.tsx:64`).
3. **Still two generations.** Shipped panels (`_screens/JobPanel.tsx`, `CustomerPanel.tsx`, `VisitPanel.tsx`, `RecordHost.tsx`) vs prototype pages (`_screens/design/*`). They differ in toast set, empty-state words, link/crumb, section heading size and button words (section 11).
4. **Zero states exist but the owner has not seen them as a set**; several are a bare muted `<p>` (section 7).
5. **Words disagree for the same action** (section 12): Collect/Record the payment, Edit / Edit visit / Edit details, Save / Save line / Save details, Add line / Add the line, Mark not done / Not done.

## 1. Page and panel anatomy

| Finding | file:line | Sev |
|---|---|---|
| Three header title roles: `PageHeader` h1 `type-admin-title` (`blocks/PageHeader.tsx:28,61`), `RecordPage` h1 `type-admin-title` (`RecordPage.tsx:64`), `SidePanel` title `type-heading` (the 24px customer role, `SidePanel.tsx:121`), the docked variant `type-admin-card` (`SidePanel.tsx:225`). One panel, two sizes. | SidePanel.tsx:121 vs 225 | Med |
| New job sheet title hand-typed `font-display text-2xl font-semibold` (the gate ALLOW list still names it "step 2, Nov 18"; 12 days overdue). | `_screens/NewJob.tsx:89`; `scripts/design-gate/admin-rules.mjs:28-32` | Med |
| Other hand-typed display headings: Schedule header, Revenue figure, "What's included", Collect result. | `ScheduleParts.tsx:26`, `RevenueScreen.tsx:44`, `VisitLines.tsx:24`, `blocks/CollectPayment.tsx:141` | Low |
| Hand-typed `<h1/h2/h3>` outside `SectionHeading`: 12+ files (`ScheduleStartHere` 5, `ApiDocs` 3, `WeekGrid` 2, `ScheduleDay` 2, `OrderDayDialog` 2). | grep | Low |
| Crumb: pages use the parent-list crumb (`RecordPage.tsx`, 8 hits); panels use "‹ Andrea Reyes" back step (`RecordHost.tsx`, `SidePanel.tsx`). Two rules for "where was I". | `RecordHost.tsx`, `SidePanel.tsx` | Med |
| Footers: `RecordFooter` is shared (18 `primary=` uses) and one-primary holds. But `VisitPeek` hand-draws its own buttons (primary toggles between `default` and `outline`), not `RecordFooter`. | `blocks/VisitPeek.tsx:83-84` | Low |
| Card title: `SectionCard` / `SectionHeading` fixed sizes, but `EmptyState` title is `type-admin-card` in admin and `type-heading` for customer scenes; `DataGridCard` empty title is `font-display text-xl`, `DataGrid` empty is `type-admin-card` (table and card version of one empty state differ). | `DataGrid.tsx:241,248`, `DataGridCard.tsx:79,86` | Med |

## 2. Buttons

Counts: 173 `<Button>`; variants outline 89, ghost 40, secondary 4, link 3, destructive 1, default 1 (+38 with no variant, i.e. default); sizes in use: `touch` 64, `md` 28, `sm` 20, `lg` 14, `icon` 13, `touch-sm` 11, `adaptive` 7, `compact` 4, plus 8 singletons (`card`, `sub`, `full`, `thumb`, `touch-icon`, `adaptive-sm`...). 18 buttons still carry a hand-typed `min-h-11` on top of a size.

| Finding | file:line | Sev |
|---|---|---|
| 14 button sizes for one admin. `touch` (44) is the intent; `md`, `sm`, `lg`, `compact`, `adaptive*` coexist with 127 hand `min-h-11`, 8 `h-9`, 8 `h-8`, 5 `size-8`. Phone targets under 44px are therefore possible wherever `sm`/`md`/`h-8` survive. | `components/ui/button.tsx`; grep | High |
| The `destructive` variant is used once; destructive confirms are class overrides elsewhere (`blocks/ConfirmDialog.tsx`, `dialog-styles.ts`). | grep | Med |
| Icon-only button without `aria-label`: `size="icon"` Key actions. | `settings-tabs/ApiKeys.tsx:92` | Med |
| Verb pattern is consistent where shared: footers use verb + object ("Cancel visit", "Refund $145", `ConfirmDialog.tsx:24-26` documents "Keep it"). Still 3 confirm labels start with "Save": "Save", "Save line", "Save details". | grep | Low |

## 3. Forms

| Finding | file:line | Sev |
|---|---|---|
| **A native `<input type="date">` still ships in Time off** (twice), against the "calendar is everywhere / no `type=date`" rule (CLAUDE.md). Same file has 3 native `<select>` instead of `SelectField`. | `blocks/TimeOffDialog.tsx:83,86` (+3 `<select>`) | High |
| New job still writes its own `<label>` (5 + 3 hits in `NewJobService/NewJobPass`) with `LABEL = "mb-1 block text-sm font-medium"` and a native `<select>` each; ALLOW debt. | `_screens/CustomerPicker.tsx:18`, `NewJobService.tsx`, `NewJobPass.tsx`, `NewJob.tsx` | Med |
| Optional is marked 4 ways: "(optional)" in the label (11x: `QuoteDialogs.tsx:227,273`, `ReminderDialog.tsx:70`, `CustomerDialogs.tsx:102`, `CollectPayment.tsx:173`), hint "Optional." (2x: `VisitMove.tsx:114`, `DayCalendar.tsx:111`), "Day (optional)" (`NewJobService.tsx:110`), and silence. No required mark exists anywhere, so the rule is "unmarked = required" in some forms and "unmarked = probably optional" in others. | grep | Med |
| Error placement: `FormRow` error slot (12 `aria-invalid`), but also 22 loose `role="alert"` lines using `FORM_STATUS` (`NewJobPass.tsx:152`, `VisitFooter.tsx:146`, `VisitBill.tsx:35`) and a bare red `<p>` with no `role` (`CustomerPicker.tsx:93`, `JobPanel.tsx:149`). Placement: under field, under footer, under panel. | as cited | Med |
| 7 native `<details>` disclosures with the browser triangle (Advanced, More details). | `settings-tabs/People.tsx`, `NewJobService.tsx`, `CustomerPanel.tsx`, `CustomerJobs.tsx` | Low |
| Switches: 3 `Switch`, 9 `Checkbox`; a Consent card has its own. | grep | Low |

## 4. Tables, grids, cards

| Finding | file:line | Sev |
|---|---|---|
| Grid options are consistent: toolbar, `rowOpens`, `card` mapping on every grid (16 of 16 have `card=`). Good. | -- | -- |
| No pagination anywhere: `getPaginationRowModel` is absent from the 16 grids; long Jobs/Customers lists render in full (grep for "pagination" only hits comments and props). | `blocks/DataGrid.tsx` | Med |
| Grids without `rowOpens`: `MessagesTable.tsx:74`, `BillingTables.tsx:99`, `InvoicePanel.tsx:66`, `ConsentCard.tsx:162`. Fine for read-only tables, but nothing says so (no `readOnly` prop), so a click on those rows does nothing silently. | as cited | Low |
| Filters still four ways: toolbar dropdown chips (every `DataGrid`), header toggle button (`JobsScreen.tsx`), line tabs with counts (`QuotesList.tsx`), `SummaryBand` tiles (Invoices, Quotes). | grep | Med |
| No-match state: all 9 list grids define `noMatchTitle` + `emptyTitle` ("No jobs match." / "No jobs yet"), but `MessagesTable.tsx:80` and `MessageTable.tsx:115` do not define `noMatchTitle` (default "Nothing matches."). | as cited | Low |

## 5. Status pills and money words

| Finding | file:line | Sev |
|---|---|---|
| One `StatusPill` with a tone map; words come from `StatusPill.tsx:26-79` (Paid, Unpaid, Failed...). Consistent in grids. | `blocks/StatusPill.tsx` | Good |
| A pill-like chip hand-built in `PassCard`; `Badge` is used as a tag in 6 places (Messages, ApiKeys, ApiDocs x2, `JobPage.tsx`, `JobPageTrips.tsx`). | `blocks/PassCard.tsx`; settings tabs | Low |
| Internal key `owed` and `kind: "overdue"` still drive the pill (on-screen word is "Unpaid"/"Past due", fine) but `InvoiceBanner` status `"overdue"` and `NeedsAttention.tsx:59` keep the banned word in code. Screen is clean; grep-for-wording audits will false-positive. | `blocks/InvoiceBanner.tsx:16`, `NeedsAttention.tsx:59` | Low |
| Money/date formatters: 3 local `Intl/toLocale` copies in screens (`JobPanel.tsx` x2, `VisitBill.tsx`, `PassPanel.tsx`, `jobs-columns.tsx`, `customers-columns.tsx`) plus the lib ones from the Nov 25 audit. Not re-counted lib. | grep | Low |

## 6. Dialogs, panels, pages

`ConfirmDialog` is used in 36 files (good); `ui/dialog` 9, `ui/sheet` 4 direct, hand-rolled shells in `PassActions` (2), `RescheduleSheet`, `PreferenceDialog`, `PreferenceAsk`, `CancelVisitSheet`, `MoreMenu`. The `CollectPayment` inside-dialog vs inside-panel split from Nov 25 remains (`blocks/CollectPayment.tsx` used by `JobCollect.tsx` and `VisitFooter.tsx`). Dismiss word: "Cancel" default, "Keep it" for destructive (`ConfirmDialog.tsx:9-26`), but 5 screens use "Close" and 2 "Not now" for the same dismiss. Sev Med.

## 7. Empty, zero, loading, error states

Pattern: `EmptyState` (11 uses), grid `emptyTitle` (9 grids), loose muted `<p>` (about 15), one route `loading.tsx` (`(shell)/loading.tsx`), **no `error.tsx` or `not-found.tsx` under `(admin)`** (High: a failed server read in the shell shows Next's default).

| Surface that can be empty | Designed? | Story that shows it |
|---|---|---|
| Jobs list (shipped) | grid empty + no-match | `Screens/Jobs`: Empty, EmptyPhone |
| Jobs list (prototype) | yes | `Admin/Jobs grid`: Jobs grid empty, Jobs grid no match |
| Customers list (shipped) | yes | `Screens/Customers`: EmptyPhone only (no laptop empty story) |
| Customer page, nothing yet | EmptyState | `Admin/Customer page`: Nothing yet (+phone) |
| Invoices list | yes | `Admin/Invoices`: List empty, List no match |
| Quotes list | yes | `Admin/Quotes`: List empty, List no match |
| Requests list | yes | `Admin/Requests`: List, nothing yet |
| Schedule week empty | EmptyState (WeekGrid "No people yet") | `Screens/Schedule`: EmptyWeek; prototype EmptyWeek (+phone) |
| Schedule day, no visits / not a working day | **bare muted `<p>`** (`ScheduleDay.tsx:59`, `WeekGrid.tsx:263`) | none dedicated |
| Unscheduled tray | EmptyState "Every job has a day." | `Screens/Schedule`: UnscheduledEmpty (+phone); `blocks/UnscheduledPanel` Empty |
| Schedule List view | grid empty | `Screens/Schedule`: ListEmptyPhone only |
| Home Needs action | EmptyState "Nothing needs you." | `Screens/Home`: NothingNeedsYou (+phone) |
| Home Today, no visits | EmptyState "Nothing booked today." | `blocks/TodayMoney` EmptyDay; Home story not found |
| Home group (Ahead/Done) | **bare `<p>` "Nothing here"** (`TodayGroup.tsx:33`, `TodayVisits.tsx:126`) | `blocks/TodayGroup` Empty |
| Map | EmptyState | `blocks/MapPanel` Empty; `DayMap` Empty |
| Messages (customer) | EmptyState "No messages yet" | `blocks/MessageThread`, `MessageTable`, `MessagesTable` Empty |
| Change log | EmptyState | `blocks/ChangeLog` Empty |
| Photos | EmptyState scene | `blocks/Photos` Empty, EmptyPhone |
| Settings list entry | EmptyState | `blocks/SettingsList` Empty only; no `Screens/Settings` empty |
| Job panel: no visits / no payments / no lines | **bare `<p>`** (`JobPanel.tsx:60`, `JobMoneySection.tsx:34`, `JobLinesSection.tsx:153`) | none |
| Customer panel: no jobs, no consent, property | **bare `<p>`** (`CustomerJobs.tsx:22,42`, `CustomerPanel.tsx:77`, `PropertyFields.tsx:148`) | `Screens/Customers`: PanelPropertyEmpty only |
| Revenue upcoming | **bare `<p>` "No charges scheduled yet."** (`RevenueScreen.tsx:92`) | `Screens/Reports` partial |
| Reports charts, no data | none found | none |
| Command search nothing found | inline string (`CommandSearch.tsx:84`) | `blocks/CommandSearch` Empty |
| Loading | one generic skeleton; `DataGrid loading` (`DataGrid.stories` Loading, `DataGridCard` Loading) | those two only |
| Error | none beyond Photos failed, SignIn failed, address LookupFailed, FindATime road failure | `blocks/Photos` Failed |

Vocabulary of "nothing": "Nothing here", "Nothing here yet", "Nothing on file yet", "Nothing has been added yet.", "No visits.", "No visits yet.", "No jobs on record.", "No jobs yet", "None", "Nothing ahead", "No day yet", "No one yet", "No payments yet." Same idea, 13 phrasings. Sev Med. Missing zero stories: Customers laptop empty, Schedule day zero, Job panel with no visits/payments/lines, Settings empty, Reports no-data, any error/loading shell. Sev High for the "owner has never seen" ask.

## 8. Motion and feedback

| Finding | file:line | Sev |
|---|---|---|
| Three toast components with three positions and timings: `Toast` (bottom centre, no action, `blocks/Toast.tsx:44`), `UndoToast` (top or bottom, `UndoToast.tsx:51-52`), `ScheduleToast` (10 s / 4 s per CLAUDE.md). 47 `toast(` calls, 19 `useUndoToast`. | blocks | Med |
| Saved state: `SaveBar` (Settings only), toasts (prototype and visit panels), inline `FORM_STATUS` text (shipped panels). Shipped Jobs/Customers raise no toast. | `blocks/SaveBar.tsx` | Med |
| Motion: 68 hand classes (`transition-colors` 23, `transition-none` 20, `transition-transform` 8) plus `cal-*` in the Schedule; only 14 files have `motion-reduce/motion-safe`. | grep | Low |

## 9. Typography, colour, spacing

| Finding | Count | Sev |
|---|---|---|
| `text-xs/sm/base/lg/xl` still dominates | 488 uses, 166 files (97 in shipped screens, 82 in `design/`) vs `type-admin-*` 88 uses, 28 files | High |
| Arbitrary text sizes `text-[9px]/[10px]/[11px]/[13px]` | 19 hits: `PassCard.tsx:69,72,174,182,187`, `BookedCard.tsx:57,60`, `WeekGrid.tsx:99-100`, `SeasonLine.tsx:181`, `MoreMenu.tsx:47`, `AdminShell.tsx:97`, `ApiDocs.tsx:30` | Med |
| Other arbitrary values | 21 spacing arbitraries (`w-[640px]`, `w-[360px]`, `w-[328px]`, `size-[18px]`, `min-h-[5.5rem]`), 12 raw z-index (`z-[1]`..`z-[100]`, no scale) | Low |
| Palette: no raw palette classes; hex only in `DayMap.tsx:42` and contract comments in `StatusPill.tsx:14-18`. 100 uses of `text-white/bg-white` and `bg-navy` etc. are tokens | -- | Good |
| Shadows 4 levels used (sm 18, lg 12, md 7, xl 2); radius `rounded-lg` 125, `rounded-md` 16, `rounded-sm` 11, `rounded-2xl` 3 (DESIGN says lg) | Low |

## 10. Accessibility

Good: 186 `aria-label`, 21 `aria-describedby`, 11 `aria-live`, skip link, `FormRow` ties label and error. Gaps: `ApiKeys.tsx:92` icon button with no label (Med); 8 `h-8`, 8 `h-9`, 5 `size-8`, 4 `size-9` sub-44px targets in the admin, some are desktop-only (Low to Med; verify on phone); 57 raw `<button>`s (calendar and chips) rely on each file re-adding focus ring (47 files use `focus-visible`, 8 `outline-none` carriers are intentional focus targets); 22 `role="alert"` lines can announce twice with `ConfirmDialog` problem lines (Low).

## 11. Two generations

| Area | Shipped panels (`_screens/*Panel*`, `RecordHost`) | Prototype pages (`_screens/design/*`) |
|---|---|---|
| Record container | `SidePanel` + `RecordPanel` | `RecordPage` + `SectionCard` (30px title vs 24) |
| Crumb | "‹ Andrea Reyes" back step | parent-list crumb |
| Footer verb for payment | "Record the payment" (`JobFooter.tsx:44`), "Collect the payment" (`VisitFooter.tsx:39`) | "Collect payment" (`InvoicePanel.tsx:104`, `InvoicesPage.tsx:43`) |
| Empty | muted `<p>` | `EmptyState` with a next-step line |
| Toasts | rare | `useToast` on every action (30 files in `design/`) |
| Words | "Trip" appears nowhere on screen | "Trip" in 10 file names/comments (`TripRow`, `JobPageTrips`, `TripBody`); user-facing says "visit" (good), code says trip (Low) |
| Grids | 9 plain columns | chips, rowOpens, 61px rows |
The note in CLAUDE.md that the panels remain for visits only has not yet been acted on; `JobPanel`, `CustomerPanel` still ship. Sev High (as a decision, not a bug).

## 12. Wording

Counts from label and title strings (regex over JSX text and label props; approximate).

| Concept | Variants found | file:line | Sev |
|---|---|---|---|
| Take a payment | "Collect the payment" / "Record the payment" / "Collect payment" / "Collect" (Home) / "Record the check" | `VisitFooter.tsx:39`, `JobFooter.tsx:44`, `InvoicePanel.tsx:104`, `needs-attention-action.tsx:18`, `JobPageParts.tsx:33` | High |
| Edit | "Edit" (visit footer, dialog title `VisitEditText.tsx:42` is just "Edit"), "Edit visit" (`VisitPeek.tsx:84`, `ScheduleProtoDialogs.tsx:41`), "Edit details", "Change the pass", "Change service", "Change" | as cited | Med |
| Done | "Mark done" x2 (+ "Mark done today?"), "Done" as a button x7 (close/save), "Not done" vs confirm "Mark not done" | `VisitFooter.tsx:32,63-65`, 7 `Done` in dialogs | Med |
| Add | "New job" x9, "Add job" x1, "New visit" (title) vs "Add visit" (confirm), "Add a line" x4 / "Add line" / "Add the line", "New quote" x5, "Add photo(s)", "Create key" | `JobDialogs.tsx:45-47`, `JobFooter.tsx:43` | Med |
| Cancel | "Cancel visit" x3, "Cancel job" x2, "Cancel pass", "Cancel line" (all destructive, consistent) but dismiss: Cancel / Close / Not now / Keep it / Keep my visit / Keep them all | grep | Low |
| Save | "Save" x5, "Save line", "Save details", "Done" x7 | grep | Low |
| Message | "Send a text" / "Send text" / "Text the customer" / "Move and text the customer" / "Send the reminder" / "On my way"; sections "Messages" x6 | `VisitFooter.tsx`, `VisitMove.tsx` | Low |
| Move vs Schedule | "Schedule" x5, "Schedule visit" (when no day), "Move" x1 (correct by state), "Schedule and notify the customer" vs "Move and text the customer" (notify vs text) | `ScheduleProtoDialogs.tsx:41`, `VisitMove.tsx` | Med |
| Empty phrases | 13 (section 7) | -- | Med |
| Banned/retired words | no "Overdue/Bill/Owed/Request-as-record" on screen; "request" legitimately used for the Requests list | -- | Good |

## Top 12 fixes

**S (a day or less each)**
1. Replace `<Input type="date">` and the 3 native `<select>` in `TimeOffDialog.tsx:83,86` with `DayPopoverField` and `SelectField`. (High)
2. Add `aria-label` to `ApiKeys.tsx:92`. (Med)
3. Pick one word for taking a payment ("Collect payment" everywhere, "Record" only for check/Venmo/cash as the follow-up) and fix `VisitFooter.tsx:39`, `JobFooter.tsx:44`, `needs-attention-action.tsx:18`. (High)
4. One empty phrase set ("No X yet." for lists, "Nothing here" never) and replace the 13 bare `<p>` zero states with `EmptyState size sm`; make `DataGrid` and `DataGridCard` share one empty block. (Med)
5. Optional marker rule: hint "Optional." under the field, never "(optional)" in the label; fix 11 labels. (Med)
6. Remove the 19 arbitrary `text-[9..13px]`, map to `type-admin-dense`/`meta`. (Med)

**M (a few days)**
7. Add `(admin)/error.tsx` and `not-found.tsx`, a loading state per list, and the missing zero and error stories listed in section 7 (Customers laptop empty, Schedule day zero, job panel zero, Settings empty, Reports no-data). (High)
8. Fold the three toast components into one (`Toast` with optional actions, one position, one timing) and add a saved-feedback rule for panels. (Med)
9. Collapse button sizes to `touch` (44) / `sm` for desktop-only toolbars; delete the 127 hand `min-h-11`; make `destructive` the one confirm-destructive look. (High)
10. Convert shipped `_screens` text-sm/xs (97 uses) to `type-admin-*`, then add a gate rule banning `text-sm|xs` in `_screens`/admin blocks. (High)

**L (a week or more)**
11. Decide panels vs pages (CLAUDE.md says pages): migrate Job and Customer panels to `RecordPage`, keep only the visit peek; retire "‹ Name" back step; rename `Trip*` files to `Visit*`. (High)
12. Pay off the ALLOW debt: move New job onto `SidePanel variant sheet` with `FormRow`/`SelectField`, delete `LABEL` and the 3 native selects (`NewJob*.tsx`, `CustomerPicker.tsx`); add pagination (or virtualisation) to `DataGrid`. (Med)

## What is already good

- One `StatusPill`, one `ConfirmDialog` (36 files), one `EmptyState`, one `FormRow` (84), one `SelectField` (17), `optionClass` (32), `RecordFooter` with the one-primary rule (18 primaries, none doubled).
- Every list grid has `rowOpens` and a phone `card` mapping; no-match and empty are defined on 9 of 11 list grids.
- No raw palette or stray hex; tokens used for colour; focus-visible in 47 files; 186 aria-labels; skip link.
- Wording for retired money words ("Overdue", "Bill", "Owed") is clean on screen; confirm verbs follow "verb + object" with "Keep it" for destructive.
- Zero-state stories exist for most list screens in laptop and phone.
