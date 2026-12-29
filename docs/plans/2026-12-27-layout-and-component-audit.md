# Layout and component library audit (Dec 27 2026)

Read-only audit of the working tree on branch `design-tokens` (161 files modified and not yet committed, so numbers describe the tree as it stood, Button already cut to five sizes). Nothing was changed.

**What the owner asked for:** no layout typed by hand on a screen, screens built from shared components, layouts through the shared grid, every shared component up to date and reading the tokens.

**Short answer:** the tokens are in good shape and the primitives mostly read them. Layout is the gap. The shared `Grid` is used by 3 files; 106 other files type their own grid. Blocks type their own heights (153 times) and none reads a control token.

## How the numbers were counted

All counts are over `src/**/*.ts(x)` leaving out `*.stories.tsx`, `*.test.tsx`, `*.test.ts` (1,534 files), unless a row says otherwise.

| Number | Pattern |
|---|---|
| Layout classes | Python regex over each file: optional variant prefixes, then `(grid-cols\|col-span\|gap\|gap-x\|gap-y\|space-y\|max-w\|px\|py)-<value>`; one count per class |
| Grid shapes | all `grid-cols-*` classes on one source line, joined, counted per line |
| Cross-check | `rg -o 'grid-cols-' src` = 254 with stories and tests, 239 without |
| Usage of a component | files (not stories or tests, not itself) with `"@/components/ui/<name>"`, or `"./<name>"` from the same folder; spot-checked with `rg -l -F 'components/ui/<name>"'` |
| Typed heights in blocks | `rg -o '(min-)?h-(8\|9\|10\|11\|12\|14)'` with optional `md:`/`max-md:` in `src/components/blocks` |
| Raw buttons | `rg -o '<button\b'` per folder |

Areas: **website** = `src/app/(site)` + `src/components/sections`; **customer** = `(account)`, `(booking)`, `(checkout)`; **admin** = `src/app/(admin)`; **blocks** = `src/components/blocks`; **ui** = `src/components/ui`; **other** = `_design-system`, `_flows`, `src/emails` previews and the rest.

---

# Part A. Layout

## A1. Headline counts

| Class | Uses | Files | Distinct values | Website | Customer | Admin | Blocks | ui | Other |
|---|---|---|---|---|---|---|---|---|---|
| `grid-cols-*` | 239 (209 outside `grid.tsx`) | 107 | 34 (20 are `[...]` templates, most used once) | 86 | 17 | 26 | 65 | 30 | 15 |
| `col-span-*` | 71 (38 outside `grid.tsx`) | 17 | 11 | 3 | 1 | 21 | 11 | 33 | 2 |
| `gap-*` | 920 | 328 | 15 | 218 | 60 | 198 | 349 | 44 | 51 |
| `gap-x-*` | 103 | 70 | 9 | 10 | 6 | 29 | 45 | 0 | 13 |
| `gap-y-*` | 75 | 58 | 11 | 8 | 7 | 14 | 33 | 0 | 13 |
| `space-y-*` | 192 | 87 | 11 | 0 | 30 | 47 | 66 | 5 | 44 |
| `max-w-*` | 301 | 166 | 38 | 139 | 29 | 27 | 67 | 7 | 32 |
| `Grid` / `Stack` imports | 3 files | | | 0 | 2 | 0 | 1 | | |

`grid-cols-*` on screens only (the route groups under `src/app`): **96 uses in 49 files** (site 53/20, account 6/3, booking 2/2, checkout 9/6, admin 26/18).

## A2. Gaps against the Grid scale (2, 4, 6, 8, 12)

| Class | Total | Off the scale | Biggest off-scale values |
|---|---|---|---|
| `gap-*` | 920 | 492 (53%) | gap-3 212, gap-1 98, gap-1.5 57, gap-10 34, gap-5 29, gap-0.5 23, gap-16 16, gap-0 16, gap-2.5 4, gap-px 3 |
| `gap-x-*` | 103 | 37 | gap-x-3 24, gap-x-5 6, gap-x-1 4, gap-x-10 2 |
| `gap-y-*` | 75 | 48 | gap-y-1 29, gap-y-3 6, gap-y-0.5 5, gap-y-1.5 3 |
| `space-y-*` | 192 | 95 (49%) | space-y-3 40, space-y-1 34, space-y-5 10, space-y-10 5, space-y-0.5 4, space-y-1.5 2 |

Reading it honestly: most of gap-1, gap-1.5 and gap-0.5 is an icon beside a word or a label over a value. That is not page layout and should not be forced onto the Grid scale. The real offenders are:

- **gap-3 / space-y-3 (252 uses).** The scale jumps 8 to 16 and people keep reaching for 12. Either add 12 to the scale (name it, e.g. `gap="3"`) or decide it is 8 or 16 and move them. This is the one decision that removes half the debt.
- **gap-5 / space-y-5 / gap-x-5 (45 uses).** Nobody needs 20; move to 16 or 24.
- **gap-10 and gap-16 (50 uses), almost all website** (`gap-10 lg:gap-16` between a text column and a photo or card). A consistent website pattern, but not a token and not on the scale.

## A3. Page widths and paddings

Centered wrappers (`mx-auto` with a `max-w-*` in the same class string): **174 in 100 files**.

| Width | Count | Where |
|---|---|---|
| `max-w-7xl` | 61 | website 60 (the page width in CLAUDE.md) |
| `max-w-3xl` | 47 | website 31 (text columns), customer 4, admin 3, blocks 4 |
| `max-w-xl` | 17 | customer 5, admin 4, other 5 |
| `max-w-6xl` | 11 | admin 6, website 2 |
| `max-w-4xl` | 9 | website 6, customer 3 |
| `max-w-5xl` | 8 | website 4 |
| `max-w-2xl` | 7 | website 4 |
| `max-w-[430px]` | 6 (8 in all) | the phone frame, typed in 6 places |
| others | 8 | md, lg, `[640px]`, `[375px]` |

Seven named page widths plus typed pixel ones. None is a token. The website is consistent (7xl page, 3xl text); customer and admin screens each pick their own.

Paddings on those wrappers:

| Padding | Count | Note |
|---|---|---|
| `container-padding-x` (tokens `--gutter*`) | 105 | good; 134 uses in all, 108 on the website |
| none | 18 | |
| `py-8`, `px-6 py-8`, `py-10`, `py-8 sm:py-12`, `px-4 py-6 md:py-12`, `px-4 py-16`, `px-4 py-4 sm:px-6`, and 10 more shapes | 51 | hand-typed page padding, mostly customer, admin and blocks |

`section-padding-y` (tokens `--section-y*`): 95 uses, all website. Good.

So: the website's page frame is tokenised. The app's page frame (customer and admin page wrappers) is typed by hand in about 17 different shapes.

## A4. Flex rows that are really columns

| Signal | Uses | Files | Where |
|---|---|---|---|
| `flex-col` then `sm:/md:/lg:flex-row` | 23 | 19 | website 9, blocks 9, admin 2, customer 1 |
| fractional widths (`w-1/2`, `w-2/5`, `md:basis-1/2`, `lg:basis-1/3` ...) | 10 | 6 | website 4, blocks 4, ui 2 (carousel) |

Small. Not counted: `flex` rows using `flex-1` on two children (cannot be told apart from a toolbar by grep; uncertain, likely a few dozen).

## A5. Recurring layout shapes

66 distinct shapes on 148 lines. Ten of the 66 are `grid.tsx` itself. The ones that repeat:

| # | Shape | Lines | Where | Example files | Who should own it |
|---|---|---|---|---|---|
| 1 | **Two equal columns, always** (`grid-cols-2`, usually `gap-3`) | 27 | admin 11, customer 5, website 5, blocks 5 | `JobLinesSection.tsx`, `PageLineDialogs.tsx`, `NewJobService.tsx`, `CustomerPicker.tsx` | Mostly two form fields side by side. New `FieldRow` (below), or `Grid cols={{ base: 2 }} gap="md"` |
| 2 | **Two equal columns from a breakpoint** (`sm:` 10, `md:` 8, `lg:` 10) | 28 | customer 9, website 11, admin 2, blocks 4 | `DetailsForms.tsx`, `checkout-address.tsx`, `about/page.tsx`, `settings-tabs/People.tsx` | `Grid cols={{ base: 1, sm: 2 }}`. Needs `md` in Grid for 8 of them |
| 3 | **Text + side card, 1.1fr / 0.9fr from lg** (also 0.8/1.2, 1/1.2), `gap-10 lg:gap-16` | 12 | website only | `spring-turn-on`, `sprinkler-installation`, `season-pass`, `smart-controllers`, `first-freeze-dates` pages, `CityLocalSign.tsx`, `ServiceAreaMap.tsx` | The service template's "answer + At a glance" block, typed on every page. New section `SplitAside` (below), or widen `SplitSection` to take any node as its side |
| 4 | **Card grid 1 / 2 / 3** (`sm:` or `md:` 2, `lg:` 3; plus plain 1/3) | 10 | website 9, customer 1 | `ProblemTiles.tsx`, `CityServiceNotes.tsx`, `blog/page.tsx`, `pricing/page.tsx`, `HomeOffers.tsx`, `DefinitionList.tsx` | New `CardGrid` (below), or `Grid cols={{ base: 1, sm: 2, lg: 3 }}` once `md` exists |
| 5 | **Tile strip 2 then 4** (`grid-cols-2 lg:grid-cols-4`, also 2/3, 2/4 at sm or md, `lg:grid-cols-5`) | 14 | admin 5, blocks 7, website 1 | `SummaryBand.tsx`, `(shell)/loading.tsx`, `RecordStates.tsx`, `Photos.tsx`, `PhotoPicker.tsx`, `VisitReport.tsx`, `HomeScreen.tsx`, `QuotesList.tsx` | `SummaryBand` owns the stat strip (loading and state screens should render it, not retype it); photo grids need one `PhotoGrid` |
| 6 | **Label 112px + value** | 4 (in 3 blocks) | blocks | `RecordPanel.tsx` (2), `FormRow.tsx`, `SettingsList.tsx` | Already shared. Move `112px` to one token (`--label-col`) so the three cannot drift. Relatives typed by hand: `[8rem_1fr]` x2 (receipts), `[6.5rem_1fr]`, `[5.5rem_1fr]` (`BookingReceipt`) should become `RecordFacts` with a width prop |
| 7 | **Name left, value right** (`[1fr_auto]`, `[minmax(0,1fr)_auto]`) | 8 | blocks 6, admin 1, website 1 | `PriceLines.tsx`, `LineItemList.tsx`, `UnscheduledWorklist.tsx`, `PassSellCard.tsx`, `RecordPage.tsx`, `ApprovedJobParts.tsx` | Inside blocks it is fine. On screens use `PriceLines`. Add `cols="content-end"` to Grid for the rest |
| 8 | **Main + fixed aside** (`minmax(0,1fr)_320px`, `[14rem_minmax(0,1fr)]`, `[3fr_2fr]`, `[340px_1fr]`) | 6 | blocks 4, admin 1, other 1 | `RecordPage.tsx`, `RecordStates.tsx`, `ApiDocs.tsx`, `CustomerLoading.tsx` | `RecordPage` owns it. `RecordStates` and `CustomerLoading` retype it and should render `RecordPage` with skeleton children |
| 9 | **Calendar and fixed counts** (7, 8, 9, 12 columns; `TimeChips` 3/4/6; tab bars 1 to 5) | 12 | blocks | `MonthGrid.tsx`, `SeasonLine.tsx`, `TimeChips.tsx`, `AdminTabBar.tsx`, `field/*` | Stays inside its block. Not debt |
| 10 | **Stack then row** (`flex-col sm:flex-row`) | 23 | website 9, blocks 9 | hero buttons, CTA strip, dialog footers | A `Cluster`/`Inline` helper is optional; low value |

**Proposed new shared pieces (4):**

| Name | Lives in | Props | Replaces |
|---|---|---|---|
| `FieldRow` | `blocks` | `cols?: 2 \| 3 \| 4` (default 2), `from?: "base" \| "sm"`, children are `FormRow`s | Shape 1 and the form half of shape 2 (about 40 lines) |
| `SplitAside` | `sections` | `aside: ReactNode`, `ratio?: "wide" \| "even" \| "narrow"` (1.1/0.9, 1/1, 0.8/1.2), `align?: "stretch" \| "center"`; text first in the DOM as `SplitSection` | Shape 3 (12) plus 5 `grid-cols-1 lg:grid-cols-2` website lines |
| `CardGrid` | `sections` (re-export for blocks) | `cols?: 2 \| 3 \| 4`, `gap?` | Shape 4 (10) and the website part of shape 5 |
| `PageContainer` | `ui` | `width?: "text" \| "form" \| "page" \| "wide"` reading new tokens `--page-text`, `--page-form`, `--page`, `--page-wide`; `pad?: boolean` (`container-padding-x`) | The 174 hand-typed `mx-auto max-w-*` wrappers and their 17 padding shapes |

## A6. What Grid and Stack are missing

| Missing | Why it matters | Uses blocked |
|---|---|---|
| `md` breakpoint (only `base`, `sm`, `lg` today) | The website and Settings break at `md` | about 20 lines |
| Uneven columns | No way to say 1.1/0.9, main + 320 aside, label + value | shapes 3, 6, 7, 8 (about 30 lines) unless the named components above take them |
| `auto-fit` / min column width (`cols="auto"`, `min="16rem"`) | Card and photo grids that should wrap by width, not by breakpoint | shapes 4 and 5 |
| Separate `gapX` / `gapY` | 178 `gap-x`/`gap-y` uses | form rows (`gap-x-4 gap-y-1`) |
| Gap steps below 8 and a 12 | `xs` (4) and a decision on 12; the scale starts at 8 | half of all gaps |
| A wide website gap (`gap-10 lg:gap-16`) | Not expressible; needs a responsive gap or a token | 50 uses |
| `Stack` as a flex column with `gap` | `Stack` is `space-y`, which breaks with hidden children and cannot align | optional |
| `as` prop (`ul`, `dl`, `section`) | Lists and definition lists are grids too | several blocks |
| A horizontal `Cluster` (wrap, gap, align) | 23 stack-then-row lines and many toolbars | optional |
| Container queries | `FindATime` already uses `@lg:`; blocks in a side panel need width of the panel, not the screen | later |

Also: `grid.tsx` has a story but no test, and its `pick()` silently drops a breakpoint equal to the one before it (fine), but offers no `xl`.

## A7. Migration order (smallest visual risk first)

| Step | What | Files | Visual change |
|---|---|---|---|
| 0 | Extend `Grid`/`Stack` (md, gapX/gapY, `as`, test). Add the `--label-col` token and read it in `RecordPanel`, `FormRow`, `SettingsList` | 4 | none |
| 1 | Loading and state screens render the real layout components (`(shell)/loading.tsx`, `RecordStates`, `CustomerLoading`) | 3 | none |
| 2 | `FieldRow`: admin dialogs and sheets (`JobLinesSection`, `PageLineDialogs`, `NewJobService`, `NewJobPass`, `CustomerPicker`, `PropertyFields`), then customer forms (`DetailsForms`, checkout address) | about 20 | none if `gap-3` stays; a 4px shift if 12 is dropped |
| 3 | Website `CardGrid` and `SplitAside` on the service template pages | about 20 | none (same classes, moved into a component); diff the rendered HTML as was done for the booking links |
| 4 | `PageContainer` + page width tokens on customer screens, then admin | about 40 | small: page widths and paddings line up; show Hannah first |
| 5 | Decide gap-3 and gap-5, then sweep gaps in blocks | about 130 | visible; one area at a time, shown first |
| 6 | Photo grids to one `PhotoGrid`; hand `[8rem_1fr]` fact grids to `RecordFacts` | 6 | small |

## A8. Proposed gate rule

Add to `scripts/design-gate/consistency-rules.mjs`, same shape as the others (a count per file that only shrinks):

| Rule | Fails on | Scope | Starting debt |
|---|---|---|---|
| `hand-grid` | `grid-cols-*` or `col-span-*` typed in a screen | `src/app/(site)`, `(account)`, `(booking)`, `(checkout)`, `(admin)`, not stories or tests | **96 `grid-cols` uses in 49 files** (about 64 lines) plus 22 `col-span` uses; 108 in 56 files if `_design-system` and `_flows` are held too |
| `hand-grid-template` (second stage) | `grid-cols-[...]` anywhere outside `components/ui` | all of `src` | 45 uses, 20 distinct templates |
| `page-frame` (later, after step 4) | `mx-auto` with `max-w-*` in a screen | route groups | 174 in 100 files today |
| `gap-scale` (after the gap-3 decision) | `gap-5`, `gap-10`, `gap-16`, `space-y-5`, `space-y-10` | all | about 100 |

---

# Part B. Component library

## B1. `src/components/ui` (26 components)

"Uses" = files that import it, not counting stories, tests or itself. Colours are semantic in every file unless noted. Every file has a story. Only `button` and `input` have a test.

| Component | What it is | Uses | Reads tokens | Hand-typed or off | Story | Test | Verdict |
|---|---|---|---|---|---|---|---|
| `avatar` | Radix avatar, group, badge | 0 | corner full, ladder text | none | yes | no | **Unused** |
| `badge` | Small label chip | 9 | rounded-lg, text-xs | none. `StatusPill` (58 uses) does the same job | yes | no | Good (see duplicates) |
| `button` | The button, five sizes | 163 | `--control`, `-sm`, `-lg`, `-xl`; rounded-lg; shadow-sm | none | yes | yes | Good |
| `card` | Card + header, title, content, footer | 37 | rounded-lg, shadow-sm | title is `text-lg`, not a type role | yes | no | Good |
| `carousel` | Embla carousel | 1 | rounded-full buttons | `basis-*` set by caller | yes | no | Good |
| `chart` | Recharts wrapper | 1 | rounded-lg, shadow-md | `rounded-[2px]` swatches x2, `border-[1.5px]`, `min-w-[8rem]` (the `#ccc`/`#fff` are Recharts selectors, fine) | yes | no | Fix: swatch corner |
| `checkbox` | Radix checkbox | 7 | shadow-xs | `rounded-[4px]`, the one corner the gate forbids | yes | no | Fix: use a radius step (`rounded-sm`) and name it as the gate's one exception for 16px boxes |
| `command` | cmdk palette | 1 | rounded-lg | heights typed: `h-9`, `h-10`, `h-11`, `h-12`, `max-md:h-11`; `max-h-[300px]` | yes | no | Fix: read `--control`, `--control-touch`, `--control-lg` |
| `dialog` | Radix dialog, with the phone-app bottom sheet form | 12 | rounded-lg, shadow-lg | arbitrary shadow `shadow-[0_-12px_40px_-12px_rgb(30_41_59/0.35)]` (a raw rgb, same string again in `field/FieldSheet`), `max-w-[430px]` twice, bare `rounded` on the close button | yes | no | Fix: shadow token (`--shadow-sheet`), phone width token, corner |
| `dropdown-menu` | Radix menu | 9 | rounded-lg, shadow-md | `min-w-[8rem]` | yes | no | Good |
| `grid` | Grid, GridCol, Stack | 3 | gap scale | no `md`, no uneven columns, no test (see A6) | yes | no | Fix: extend, then adopt |
| `hover-card` | Radix hover card | 1 | rounded-lg, shadow-md | none | yes | no | Good |
| `input` | Text field with built-in label and error | 41 | `--control`, `--control-touch`; rounded-lg | `border-red-500`, `ring-red-500/50`, `text-red-500` (palette red, should be `destructive`); its own `<label>` duplicates `FormRow`/`Label`; comment still blesses `h-12`/`h-9` overrides | yes | yes | Fix: destructive tokens |
| `label` | Radix label | 4 | ladder text | none; 3 other ways to draw a label exist | yes | no | Good (see duplicates) |
| `popover` | Radix popover | 3 | rounded-lg, shadow-md | none | yes | no | Good |
| `resizable` | Resizable panels | 1 (`SidePanel`) | | `rounded-xs` on the handle | yes | no | Good; fix the handle corner |
| `scroll-area` | Radix scroll area | 0 | | `rounded-[inherit]` (allowed) | yes | no | **Unused** |
| `select` | Radix select | 0 | `--control`, `--control-sm`, `--control-touch`; rounded-lg | none. Every select in the product is the native `blocks/SelectField` | yes | no | **Unused** (keep only if a use is planned; otherwise delete) |
| `separator` | Radix separator | 3 | | none | yes | no | Good |
| `sheet` | Radix sheet (side or bottom) | 7 | rounded-lg, shadow-lg | `min-h-11` typed | yes | no | Fix (small): `min-h-(--control-touch)` |
| `sidebar` | shadcn sidebar (727 lines) | 1 (`AdminShell`) | rounded-lg, shadow-sm | `h-7`, `h-8`, `h-12` sizes; two arbitrary ring shadows; `after:w-[2px]` | yes | no | Fix (low): heights to control tokens |
| `skeleton` | Loading shimmer | 9 | rounded-lg | none | yes | no | Good |
| `table` | Table parts | 2 (`DataGrid`, `DataGridTotal`) | ladder text | header `h-10` typed | yes | no | Fix (small): `h-(--control)` |
| `tabs` | Radix tabs | 3 | rounded-lg, shadow-sm | `h-9`, `p-[3px]`. `SegmentedControl` (11 uses) overlaps | yes | no | Fix (small): `h-(--control-compact)`, `p-0.5` or `p-1` |
| `textarea` | Text area with built-in label and error | 22 | rounded-lg | `border-red-500`, `ring-red-500/50`, `text-red-500`; `min-h-[100px]` | yes | no | Fix: destructive tokens; height on the spacing scale (`min-h-24`) |
| `tooltip` | Radix tooltip | 4 | rounded-lg, text-xs | arrow `rounded-[2px]` | yes | no | Good; fix the arrow corner |

Totals: 13 Good, 10 Fix (5 of them one-line), 3 Unused. The only palette colour left in `ui` is `red-500` in `input` and `textarea` (6 classes).

## B2. `src/components/blocks` (about 150 components, 46 model files, plus `field/` and `messages/`)

Every `.tsx` block has a story. Problems only:

**Library-wide**

| Problem | Size | Detail |
|---|---|---|
| No block reads a control token | 0 of about 165 files contain `--control`; **153 typed heights** | `min-h-11` 67, `min-h-12` 16, `h-12` 15, `min-h-14` 12, `h-11` 10, `md:min-h-9` 9, `h-14` 8, `h-9` 7, `min-h-8` 4, `h-10` 3. They equal the tokens today (44, 48, 36, 40) but will not follow a token change. `h-14`/`min-h-14` (56) is `--control-xl` |
| Hand-made buttons | 68 raw `<button` in 53 block files (22 more in 16 admin screen files, 8 in customer screens) | Already in the gate's `raw-button` debt. Many are legitimate (a whole row or card as a button); the ones that look like a Button should be `Button` |
| Off-scale corners | 21 block files | In the gate's `corners` debt already; list below |

**Per block**

| Block | Uses | Problem |
|---|---|---|
| `ReceiptLine` | 0 | Unused by any screen (story and test only). Delete or wire |
| `ZoneChips` | 0 | Unused by any screen (story and test only; the booking form draws zones another way). Delete or wire |
| `field/FieldSheet` | used through `field/index` | Repeats `dialog.tsx`'s arbitrary shadow; `rounded-t-xl` |
| `field/index.ts` | 0 by path | Imported as `@/components/blocks/field` by 5 files; fine, but a second door to the same blocks |
| `SelectField` | many | The product's real select. `min-h-11`, `md:min-h-9` typed; should read `--control-touch` and `--control-compact` like `Input` |
| `BookedCard`, `PassSellCard` | 3, 2 | `text-[10px]`, `text-[11px]` (under the 12px floor; in the gate's `text-px` debt) |
| `StatusPill` | 58 | Six typed hex colours (`#166534`, `#854D0E`, `#92400E`, `#A16207`, `#B91C1C`, `#2B3544`) for contrast-safe ink; should be tokens (`--pill-*-ink`) in `tokens.css`. Note `#166534` is a green |
| `day-map-style.ts`, `billing-model.ts` | 1, 3 | `#f5f5f4` typed (map); the `#2210`/`#1042` hits are invoice numbers, not colours |
| `ServiceCard`, `ServicePicker` | 1, 2 | `min-h-[5.5rem]` typed in both |
| `DayMap`, `MapPanel`, `SidePanel`, `FlowShell` | | `h-[32rem]`, `h-[60dvh]`, `h-[85dvh]`, `min-h-[calc(100svh-6.5rem)]`: one-off heights, acceptable but not tokens |
| `field/FieldAppFrame` | 1 | `h-[4.5rem]`, `shadow-[0_0_0_1px_var(--border)]` |
| Corners off (`rounded-md`, `-sm`, bare `rounded`, `-xl`, `-2xl`) | | `ApiDocs`, `AdminShell`, `BillingSection`, `CalendarKeysHelp`, `CalendarLegend`, `DataGrid`, `DayAgenda`, `DayCalendar`, `DoNotServiceTag`, `PeopleMenu`, `PhoneList`, `RecordPreview`, `SeasonLine`, `SegmentedControl`, `TextLink`, `TimeBlock`, `TimeGrid`, `TimeGridColumn`, `TimeGridHeader`, `TimeOffBand`, `TripRow`, `UnscheduledPanel`, `UnscheduledWorklist`, `day-map-markers`, `field/ChecklistRow`, `messages/ThreadBubbles` (chat bubbles, likely a kept exception) |
| `done-note.ts` | 0 | No importer anywhere. Delete |
| `SummaryBand` | 19 | Good, but its 2/4 tile grid is retyped in `(shell)/loading.tsx` and `RecordStates` |
| `RecordPage` | 9 | Good, but its main + 320 aside is retyped in `RecordStates` and `CustomerLoading` |

`src/components/sections` (not asked for, noted because the owner wants every shared component covered): **33 of 41 section files have no story**, including `SplitSection`, `SectionHeader`, `PageBanner`, `CTAStrip`, `AtAGlance`, `CheckList`, `StepList`, `FaqList`, `DefinitionList`.

## B3. Duplicates (two components, one job)

| Job | Components | Suggestion |
|---|---|---|
| A dropdown select | `ui/select` (0 uses) vs `blocks/SelectField` (native, used everywhere) | Keep `SelectField`, move it to `ui/`, delete or park `ui/select` |
| A field's label | `Input`/`Textarea` built-in `label`, `ui/label` (4), `FormRow` ("the only place a `<label>` is written"), `StepField` | `FormRow`/`StepField` own labels; drop the built-in label from `Input`/`Textarea` once callers move |
| A status chip | `ui/badge` (9) vs `StatusPill` (58), plus `DoNotServiceTag`, `RecommendedMark`, `DetailsPill` | One pill primitive with tones; the others become thin wrappers |
| A segmented choice | `ui/tabs` (3) vs `SegmentedControl` (11) | Fine if `tabs` is only for real tab panels; say so in DESIGN.md |
| A chip row | `ChoiceChips` (1), `FieldChips` (4), `FilterChip` (3), `TimeChips`, `ZoneChips` (0), `ContactPreference` | One chip look in `option-styles.ts` exists; fold `ZoneChips` into `ChoiceChips` or delete |
| A toast | `Toast` (29) vs `UndoToast` (20) | One toast with an optional action |
| Money lines | `PriceLines` (11, customer), `LineItemList` (11, office), `ReceiptLine` (0) | Two by design (customer, office); delete `ReceiptLine` |
| Messages of one customer | `MessageTable` (5) vs `MessageThread` (6) vs `messages/ThreadBubbles` | Table for the record, bubbles for the inbox; `MessageThread` looks like the older third form, check and retire |
| Top-bar Messages icon | `MessagesButton` (live) vs `ProtoMessagesButton` (prototype) | One, with the count as a prop |
| Account menu | `AccountMenu` (customer) vs `AdminAccountMenu` | One menu, two item lists |
| Timing choice | `PreferencePicker` (2) vs `TimingChoice` (4): the same three options | One |
| Bottom sheet | `ui/sheet`, `ui/dialog` `field` form, `field/FieldSheet`, `SidePanel` below 768 | One bottom-sheet primitive with the one sheet shadow |
| Photo grid | `Photos`, `PhotoPicker`, `VisitReport`, `field/PhotoStrip` (each types `grid-cols-2 sm:grid-cols-3` or 2/4) | One `PhotoGrid` |
| Label + value facts | `RecordFacts`, `SettingsFact`, `FormRow inline`, and 4 hand grids (`[8rem_1fr]` x2, `[6.5rem_1fr]`, `[5.5rem_1fr]`) | `RecordFacts` with a width token |

## B4. Prioritised fix list

1. **`input` and `textarea`: `red-500` to `destructive`** (6 classes, 63 files benefit, no layout change).
2. **Blocks read control tokens:** replace the 153 typed heights with `h-(--control*)` / `min-h-(--control-touch)`, starting with `SelectField`. No pixel change today; add a gate rule `typed-control-height` with debt 153.
3. **Extend `Grid`** (md, gapX/gapY, `as`, a test) and add `--label-col`; then land the `hand-grid` gate rule at 96 uses / 49 files.
4. **One sheet shadow and one phone width as tokens** (`dialog.tsx`, `FieldSheet`, 8 `max-w-[430px]`).
5. **`checkbox`, `chart`, `tooltip`, `resizable` corners** onto radius steps; record the 16px-box exception in the gate.
6. **`command`, `tabs`, `table`, `sheet`, `sidebar` heights** to control tokens.
7. **Delete the unused:** `ui/avatar`, `ui/scroll-area`, `ui/select` (or adopt), `ReceiptLine`, `ZoneChips`, `done-note.ts`.
8. **`StatusPill` ink colours into `tokens.css`** (and review the green one against the no-green rule).
9. **Build `FieldRow`, `SplitAside`, `CardGrid`, `PageContainer`** and migrate in the A7 order.
10. **Fold duplicates** (toast, Messages button, account menu, timing choice, photo grid), one per PR.
11. **Stories for the 33 sections without one**, starting with the layout ones (`SplitSection`, `SectionHeader`, `PageBanner`, `CTAStrip`, `AtAGlance`).
12. **Decide gap-3 and gap-5**, then sweep gaps with Hannah seeing each area first.

## Uncertain numbers

- "Flex rows that are really columns" (A4) is a lower bound; `flex-1` pairs were not counted.
- Block usage counts match imports by path; blocks under `field/` are imported through `field/index`, so their own counts read low.
- Shape counts are per source line; a class string split over several lines counts once per line.
- The tree had 161 uncommitted files; counts may move a little when that work lands.


## Progress (Dec 27 2026, same day)

Hannah kept 12px on the scale. Done so far, each move producing the same classes as before (measured on the real pages):

- `Grid` gained 4px (`xs`), 12px (`snug`), the `md` breakpoint, a start at a breakpoint (no `base`), `gapX` / `gapY`, `gap="none"` and `as` (`ul`, `ol`, `dl`, `section`, `nav`).
- `SplitAside` (`components/sections`) owns the service page's text beside a side card (11 pages).
- `--label-col` (7rem) is the label column of `RecordPanel`, `FormRow` and `SettingsList`.
- The gate rule `hand-grid` started at 162 and is at 99 in 52 files. The website stylesheet no longer skips `ui/grid.tsx`.

What is left of the 99 needs a decision each: gaps off the scale (20 and 40 on the website's card grids, 2 and 10 in the admin), uneven templates (`1fr auto` money rows, `auto 1fr` key lists), grids whose classes are built with `cn()`, and page frames.

**Spacing snapped to the scale (Hannah, Dec 27 2026: "Snap to the scale").** In column layouts 20 became 24 and 40 became 48 (14 spots: the website's card grids, the stacked gap of `SplitAside`, a few admin and blocks layouts). `SplitAside` keeps its 64 from `lg`, the website's one wide gap. `hand-grid` is at 81 in 45 files. A gap of 20 or 40 outside a column layout was not touched.

**Page widths (Hannah, Dec 27 2026: "Page widths").** One frame, `PageContainer` (`ui/page-container.tsx`, from PR 426, taken as it is so there is one): `--page-form` 640, `--page-text` 768, `--page` 1024. Added here: `--page-wide` 1152 (an office record page; `RecordPage` and its loading states) and `--page-phone` 430 (the team phone app's column, sheets and bars; eight typed `max-w-[430px]`). Moved: the account header and the customer visit page (same widths as before), the Season Pass checkout column (672 to 640, the booking form's width), the admin error and not-found pages and the global error page (576 to 640). PR 426 owns the account, pay, quote and unsubscribe pages. Not moved: prototype walkthrough frames, toasts, `ApiDocs`.

**Component fixes (Hannah, Dec 27 2026: "Fix the components").** Done, none changing a pixel: Command, Sheet, Table, Tabs, Sidebar and the native `SelectField` read the control height tokens; every typed `min-h-11` and `min-h-12` in the app (119 files) is `min-h-(--control-touch)` or `min-h-(--control-lg)`, held by the gate rule `typed-touch-height` with no debt; the phone app's sheet shadow is the token `--shadow-sheet` (was typed twice); Input and Textarea use the error colour token; Textarea's 100px is on the spacing scale. Removed because nothing used them: `ui/avatar`, `ui/scroll-area`, `ui/select` (the one select is `blocks/SelectField`) and `blocks/ReceiptLine`. Left: the small corners on a checkbox, a chart swatch, the tooltip arrow and the resize handle (a 16px box cannot take the 8px corner; they stay on the corners debt list until the owner decides), `ZoneChips` (one user), the duplicates the audit lists (bottom sheets, photo grids, chips, toasts) and the 33 website sections with no story.

**Duplicates folded (Hannah, Dec 27 2026: "Merge duplicates").** Toasts: `UndoToast.tsx` is gone; `blocks/Toast.tsx` holds both hooks (`useToast`, `useUndoToast`) and ONE bar, `ToastBar`; the plain note is that bar at the bottom with nothing to press (it sits a little higher on a phone and is as wide as its words on a laptop, where it was a fixed strip). Photo grids: `blocks/PhotoGrid.tsx` (`PhotoGrid`, `PhotoFrame`) draws the grid and the frame for `Photos`, `PhotoPicker` and `VisitReport`, same columns and ratios as before. Bottom sheets: `FieldSheet` is built on `ui/sheet` (`SheetContent side="bottom"`, new `overlayClassName`), not its own Radix dialog; same veil, width, corner and shadow, measured. Left: the phone-app variant inside `ui/dialog`, the five kinds of chip, the two account menus.

**Chips and account menus (Hannah, Dec 27 2026: "keep going").** `ZoneChips` (no screen used it) is deleted with its story, test and DESIGN.md row. The phone app's `FieldChips` reads the one option look (`optionClass`): same size, corner and navy fill; it now gives a little under a press and shows its ring only for the keyboard. Both account menus are built from the same two rows, `AccountMenuLink` and `AccountSignOut`, exported by `AccountMenu.tsx`; nothing a person sees changed. Left as they are, because they are different controls: `FilterChip` (a filter's dropdown trigger), `TimeChips`, `RecordChip`, and the status pills (`ui/badge` against `StatusPill`).

**One pill (Hannah, Dec 27 2026: "Status pills").** The status colours are tones of the one label chip, `ui/badge` (`good`, `waiting`, `bad`, `over`, `info`, `progress`). `StatusPill` (already built on the Badge) reads them by name where it typed the classes, and `DoNotServiceTag` is the Badge in the `bad` tone where it was a hand-typed span. Every pill and tag story measured the same before and after (size, weight, colours); the tag's corner went from 6 to the one 8. `RecommendedMark` (plain text) and `DetailsPill` (a disclosure control) are not label chips and stay.

**Layouts, second pass (Dec 28 2026).** Hand-typed column layouts 81 to 39. Moved to the Grid, with the column count handed in as `cols`: `HomeOffers`, `ChoiceRows`, `ContactActions`, `AccessChoice`, the quote's reach buttons, `TimeChips`, `DefinitionList` (both variants). The website's two equal columns (`SeasonPassSection`, the contact page) are `SplitAside wide="even"`. Named as owners of their own columns, so no longer debt: `SplitSection`, `MonthGrid`, `SeasonLine`, `AdminTabBar`, `SummaryBand`, `RecordPage`, `PassCard`. Measured: 140 Storybook views and seven website pages against the live site, every element in the same place. The 39 left are uneven templates (`[1fr_auto]`, a fixed side column), layouts whose gap changes with the screen, and off-scale small gaps.

**Hand-made buttons (116): looked at, left.** None of what is left is a look-alike of the Button. They are rows that open a record, option tiles and chips (`aria-pressed`), switches, calendar days, tabs, field triggers (`DayField`) and links inside a sentence. Each belongs to its block. The two repeated shapes worth a shared piece later: the in-sentence link button (`LINK` in the booking form and the checkout) and the on/off switch.

**Third pass (Dec 28 2026).** Hand-typed layouts 39 to 29: the header's two menus and the water calculator's cards are on the Grid (the menu rows sit 2px further apart, the calculator's cards 24px apart on a phone, was 16), the service-area map is `SplitAside wide="map"`, and the four blocks that are a name beside its value (`PriceLines`, `LineItemList`, `BookingReceipt`, `CalendarKeysHelp`) are named as owners. The 29 left: 14 in design-system and prototype pages, the two placeholder Stripe pages, and uneven templates on real screens (`ReceiptScreen`, `checkout-address-typed`, `services/page`, `ApiDocs`, `FindATime`, `ActionBar`, `PassSellCard`, `CustomerLoading`, `UnscheduledWorklist`, `PhoneList`'s footer, the Christmas lights list).

**One switch, one sentence link.** `ui/switch.tsx` is the one on/off switch (the account's marketing switch and the admin's consent switches were two hand-made buttons; the account's is now 44 by 24, was 48 by 28). The booking form's and the checkout's four `LINK` class strings read `textLinkClass` from `blocks/TextLink.tsx`.

**Email fonts.** The email frame names Outfit and Inter first (`HEAD`, `BODY` in `src/emails/layout.ts`); an email still loads no web font (a test holds it), so nearly every reader sees Helvetica or Arial, and the headline is no longer the condensed Arial Narrow.

**Customer type roles (Dec 28 2026).** Raw text sizes on the customer's screens 138 to 11. `text-base` is `type-body`, `text-sm` is `type-meta`, `text-sm font-medium` is `type-label`. Measured on 107 customer stories: the only changes are 14px text whose line is 19.6px instead of 20, the checkout's step counter at 14px (was 12; 12 is never a sentence), the Details page's "Marketing" heading at the heading role (20, was 24, the size of its sibling headings) and the placeholder Stripe pages' title in the body face. The 11 left are sizes handed to a Button, an Input, a Textarea or a dialog description: those components carry their own raw size, which beats a role in the CSS, so the raw size stays until the components read roles themselves. A `Label` that only needed its 20px line back says `leading-5`. A wider fix was tried and dropped: teaching `cn` that a role is a size also changed 16 dialog titles, the large status pill and a homepage card, where a role had been silently losing to the component's size.

**A role is a size to the class merger (Dec 28 2026).** `cn` (`src/lib/utils.ts`) knows every `@utility type-*` as a font size, so a role handed to a Button, a Label, an Input, a Badge or a tooltip replaces that component's own `text-*` and `leading-*` (`utils.test.ts` holds the list to the CSS). Customer raw sizes 11 to 0: the buttons, fields and labels that had to keep a raw size now carry the role, at the same size as before (107 customer stories measured, identical to main). What changes on screen: the large status pill (`StatusPill size="lg"`) and the `InfoTip` tooltip are 14px, the role they always named, where the Badge's and the tooltip's 12px had been winning. Dialog titles do not change (a heading tag already took the role). The three website card titles that named a role without effect have it removed, so the website is untouched.

## Dec 29 2026: the last 29 `hand-grid` places are gone

Every column layout in `src` now comes from the shared `Grid` (`cols` for equal columns, `columns` for a named shape in `COLUMNS`, `ui/grid.tsx`, the only place a shape is typed) or a block that owns its shape. The gate allows none. Before and after screenshots at 375 and 1280 matched (receipt, pay and quote card pages, typed address, API docs, Season Pass sell card, account loading, phone filter, Unscheduled, Find a time, record page and its loading state, quotes, the walkthrough's New job, the design-system pages, the action bar, /services, /christmas-lights). The owner took both small visible changes the same day: the receipt's labels are on the 112px label column, and the account loading shapes use the real Home's 7 and 5 columns.

**The leftovers (Dec 29 2026).** The website's running text is on roles: `type-site-fine|small|body|large|xl` (12, 14, 16, 18, 20; size and line height only, so weights and colours are unchanged and a `leading-*` still wins), 205 sizes in 46 files, and the design gate now rejects any raw text size on the website. The receipt's business phone no longer splits across lines; the account home's loading screen has a placeholder for its title; the website's sections have Storybook previews.

**Office text (Dec 29 2026).** The app's running text on office screens and shared pieces is on roles: `type-ui-fine|small|body|large|xl|2xl|3xl|4xl` (size and line height only), headings on `type-admin-title|card|figure`; 330 spots in 105 files; the design gate now rejects a raw text size in `(admin)`, `blocks` and `ui`, and 26 `admin-type-roles` debt entries are gone. 236 stories measured: 7,265 pieces of text identical, 9 one-pixel line heights on a guide page. Still typed by hand: the design-system and flow documentation pages, some shadows and heights.
