# Visual consistency audit: spacing, pixels and font sizes

Dec 26 2026. Read-only audit with measurements. No product code was changed.

Asked for by Hannah: "Not exactly uniform and consistent in best practices throughout the site, to be honest. Do an agent to audit: spacing, pixel best practices, font sizes, please."

## The short version (for the owner)

I opened 257 screens in a real browser, at phone size (375 wide) and laptop size (1280 wide), and had the browser report the real size of every piece of text, every gap, every button and every corner. Then I compared those numbers with the rules already written in `CLAUDE.md` and `docs/DESIGN.md`.

You were right. Each part of the product is tidy on its own, but the parts do not agree with each other, and a few things are plainly wrong.

**What is wrong (should be fixed whatever else happens)**

1. **The office Schedule does not fit a phone.** The Week view is laid out 412 wide on a 375 wide phone, so the whole page is 37 too wide.
2. **Seven boxes on the website zoom the page on an iPhone.** The service picker on Contact and the zone picker in the Season Pass calculator use 14 size text. iPhones zoom in on any box under 16.
3. **Orange words on white are too faint to pass the accessibility standard.** Small orange text (the little labels above headings, "Read all of our reviews on Google", the lit menu item) measures 3.05 to 3.19 to 1. The standard for small text is 4.5 to 1. About 100 places per page set.
4. **145 things on the website are too small to tap comfortably on a phone.** The menu button is 40 by 40, the logo link is 40 high, the small "Book Online" buttons on Pricing are 32 high, and loose links such as the city names are 20 high. The rule is 44.

**What is inconsistent (the "not uniform" feeling)**

5. **The big word in the "At a glance" card is the largest thing on the page.** "Quoted" and "$145" are 60. The page title is 36 on a phone and 48 on a laptop. That is the card you called "so large".
6. **The customer screens use three different sets of sizes.** The booking form has 48 high buttons with 16 text and 48 or 56 high boxes. The account has 44 high buttons with 14 text and 40 high boxes. The pay and quote pages match the booking form. So moving from booking to the account feels like a different product.
7. **Six different page widths on customer screens**: 448, 576, 640, 672, 768 and 1024.
8. **Corners.** The rule is one corner size (8). The office uses 8, 6 and 4 side by side: on a laptop 1,274 things at 8, 877 at 6 and 329 at 4. Small buttons are the main cause.
9. **Tiny text.** The Season Pass card uses 9, 10 and 11 size text. The smallest size in the rules is 12.
10. **Button heights in the office**: 28, 32, 36, 40, 44 and 48 all appear on a laptop. In Settings a 40 high box sits beside a 36 high dropdown in the same row.
11. **Settings, Services is one page 11,142 tall on a laptop (17,026 on a phone) with 291 controls.** That is why it reads as confusing.
12. **Headings that are smaller than what is under them.** The Booked page's real heading is a 12 size label over 36 size text. Settings' "Changes" heading is 16 over a 20 size "No changes yet".

**What is fine.** Section spacing on the website is steady (64 on a phone, 96 on a laptop). Website cards are almost all 24 padding and 8 corners. Side margins are steady. Nothing on the website, the booking form or the account scrolls sideways on a phone. Keyboard focus is visible everywhere a customer goes. Booking form and account boxes are 16 on a phone, so they do not zoom.

**Your screenshot (the Service step).** It is built as designed, and it is consistent with itself. What makes it feel off is in section 3: the grey line under each service name is 14 (small for a phone), the cards are only 8 apart while everything else on the step is 20 to 24 apart, and on a laptop the cards are 574 wide with words filling less than half of that.

**How to fix it.** Six batches at the bottom. Three are safe and mechanical (phone basics, contrast, corners and tiny text). Three change how screens look and need your eyes first (website type, one size set for customer screens, office controls and Settings).

**Emails.** Another agent is shrinking the email sizes on branch `email-walk-fixes`, so I only recorded today's values and listed the few things that are not about size (section 2.5).

---

## 1. How this was measured

- A production build of `origin/main` (commit `5f8c8d8a`), served like the end-to-end harness: a throwaway database on this machine, practice mode on, pretend Stripe, spare ports. No real database, no real messages.
- Playwright (Chromium), phone 375 by 812 at 2x with touch, laptop 1280 by 800. An in-page script recorded computed styles for every visible text node, box, control, icon and image, and a full-page screenshot.
- 257 screens: website 14 by 2 (one extra with the phone menu open), booking form 30 by 2, account 15 by 2, pay, quote and checkout 4 by 2, office 45 by 2, emails 21 by 2.
- `npm run check:design` on the same commit: passes ("design gates: ok"), with 31 allow-list notes.
- A source scan for raw sizes, corner classes and palette colours (what the gate does not look at).

Evidence, outside the repo:

| What | Where |
|---|---|
| Summary of every measurement, by surface and viewport | `/private/tmp/claude-501/-Users-hannahgarner-Ryan---Website/d41c78b5-d293-4436-a7b5-2b57912095f2/scratchpad/visual-audit/analysis.txt` |
| Screenshots (`<surface>__<screen>__<phone or desktop>.png`) | `/private/tmp/claude-501/-Users-hannahgarner-Ryan---Website/d41c78b5-d293-4436-a7b5-2b57912095f2/scratchpad/visual-audit/shots/` |
| Raw JSON per screen | `/private/tmp/claude-501/-Users-hannahgarner-Ryan---Website/d41c78b5-d293-4436-a7b5-2b57912095f2/scratchpad/visual-audit/data/` |
| Rendered emails | `/private/tmp/claude-501/-Users-hannahgarner-Ryan---Website/d41c78b5-d293-4436-a7b5-2b57912095f2/scratchpad/visual-audit/emails/` |
| The scripts (rerun for before and after) | `/private/tmp/claude-501/-Users-hannahgarner-Ryan---Website/d41c78b5-d293-4436-a7b5-2b57912095f2/scratchpad/visual-audit/scripts/` |

The scratch folder can be cleared by a restart. Copy it to the archive folder if it should be kept.

All sizes below are CSS pixels.

---

## 2. Findings by topic

### 2.1 Font sizes

**Distinct sizes per surface (count of text pieces)**

| Surface | Phone | Laptop | Documented scale | Off the scale |
|---|---|---|---|---|
| Website | 10:12, 12:159, 14:828, 16:588, 18:67, 20:8, 24:55, 30:83, 35.6:4, 36:22, 48:4, 60:3 | 10:12, 12:144, 14:847, 16:487, 18:58, 20:2, 24:50, 30:19, 36:56, 48:21, 60:3, 72:3 | Tailwind steps | 10 (map labels "I-25", "US 287", "Not to scale", `text-[10px]` in `ServiceAreaMap`); 35.6 is the hero tagline's fluid size (intended) |
| Booking form | 10:3, 12:8, 14:204, 16:260, 18:2, 20:75, 24:22, 30:2, 36:32 | 11:3, 12:7, 14:242, 16:243, 20:77, 24:20, 30:2, 36:34 | 12, 14, 16, 20, 24, 36 | 10 and 11, 18, 30: all on the Booked page's pass card |
| Account | 10:8, 12:17, 13:7, 14:105, 16:134, 18:4, 20:21, 24:14, 30:2, 36:10 | 9:1, 10:4, 11:4, 12:15, 13:7, 14:131, 16:126, 18:3, 20:16, 24:23, 30:1, 36:10 | 12, 14, 16, 20, 24, 36 | 9, 10, 11 (PassCard), 13 (an office role, `type-admin-meta`, on the visit page's "When" and "Where"), 18 (cancel sheet title), 30 |
| Pay, quote, old checkout | 12:1, 14:5, 16:21, 36:6 | same | same | none |
| Office | 11:10, 12:800, 13:456, 14:1605, 16:541, 18:2, 20:188, 24:14, 28:51, 30:40 | 12:1017, 13:482, 14:2852, 16:215, 18:90, 20:128, 24:81, 28:44, 30:40 | 12, 13, 14, 16, 20, 24, 28, 36 | 30 (the money figure, `type-admin-figure` plus `text-3xl`, 40 places; the role says 36), 18 (sidebar name and account name, 90 places), 11 |
| Emails (today) | 14:157, 16:177, 18:21, 28:15, 30:21 | 32 for the title | being changed in `email-walk-fixes` | recorded only |

**Text under 16 on a phone, customer screens**

| Where | What | Measured | Rule |
|---|---|---|---|
| Website | Whole sentences at 14 | 90 | Body 16 on a phone |
| Website | Whole sentences at 12 (footer "Licensed and insured · 137 Morgan...", "By booking, you agree...", "By submitting this form...") | 15 | Body 16; 12 is for labels |
| Booking form | Sentences at 14 (the line under each service, helper lines, error lines) | 21 | `type-body` is 16 |
| Account | Sentences at 14 ("You can change this until Tuesday...", "To change your email...") | 11 | same |
| Pay page | "To keep this card for future visits..." and "Paid by check, Venmo or cash already?" at 14 | 2 | same |

**Form fields under 16 on a phone (iOS zooms the page)**

| Where | Field | Measured | Fix place |
|---|---|---|---|
| `/contact` | Service select | 14 | the page's own select |
| Home and `/season-pass` | Zone select and the number box in `SeasonPassCalculator` | 14, 3 fields | `SeasonPassCalculator` |
| Office | Cmd+K search box; New job's "What are we doing?" select; one checkbox label | 14, 6 fields | `CommandSearch`, `NewJob` |
| Booking form, account, pay | every field | 16 | correct |

**Headings smaller than the text under them**

| Screen | Heading | Under it | Note |
|---|---|---|---|
| Booking, Booked (both paths) | h1 "Booked" 12 | "Sprinkler repair" 30 to 36 | The real h1 is a label; the visible title is an h2 |
| Booking, Booked | h2 "What happens next" 12 | "Now" 20 | |
| Booking, Request sent | h1 "Request sent" 12 | 16 text | |
| Account, cancel sheet | h2 18 | "Thursday, January 7, 2027 at 10:00" 20 | `text-lg` beside `type-heading` on the same element |
| Office, every Settings entry | h3 "Changes" 16 | "No changes yet" 20 | the empty state is larger than its heading |
| Office, Reports (Quotes, Season Pass) | h2 20 | the count at 24 | four tiles |
| Office, visit panel | h2 name 24 | date 28 | `type-admin-title` under a heading |
| Website home and `/season-pass` | h1 18 (20 on a laptop) | "5.0 on Google" 20; tagline 36 to 72 | Deliberate (the search phrase as a small H1). Listed so nobody "fixes" it by accident |

**The same role at different sizes**

| Role | Sizes found | Where |
|---|---|---|
| Website h3 | 24 semibold (30), 18 bold (19), 18 semibold (1), 16 (1) | cards and tiles 24; blog index 18 bold; Contact "Service area" 18; Pricing "Common repairs" 16 |
| Website h2 | 30 phone and 36 laptop (most), 36 and 48 ("Go find your trail.", intended), 24 (blog post body), 30 (blog index feature) | blog h2 is 24 while every other page is 30 or 36 |
| Website button text | 16 (8), 14 (20), 12 (3) on a laptop; the same 48 high button carries 14 in 17 places and 16 in others | `Button size="lg"` sets 16, but link-buttons built by hand carry `text-sm` |
| Website price | 14 (tables), 18 Barlow, 30 Source Sans bold (Pricing cards), 48 Barlow (calculator), 60 Barlow (At a glance) | five sizes and two typefaces for a price |
| Customer button text | 16 (booking, pay, quote, sign-in) and 14 (account), 12 ("Add July inspection", "Tilt") | |
| Customer price in a line | 16 semibold everywhere | consistent |
| Customer total | 36 Barlow (booking, receipt, pay, quote) | consistent |
| Office price | 14 regular (120), 14 medium (27), 14 semibold (6), 16 regular (24), 24 Barlow (27), 30 Barlow (40) | three weights for a 14 money cell on the job and invoice pages |
| Office h2 | 20 (97), 24 (panels and drawers, 10), 18 (Cmd+K "Search") | |

**Line height**

| What | Measured | Rule of thumb | Count |
|---|---|---|---|
| Every website heading | 1.05 (`h1,h2,h3 { line-height: 1.05 }` in `globals.css`) | 1.1 or more once a heading wraps | on a phone 57 headings wrap at 1.05: 23 at 30, 22 at 18, 6 at 36, 6 at 24 |
| Hero tagline | 0.98 | two set lines, intended | 4 |
| Customer `type-title` 36 | 1.05, wraps on Booked, Request sent, sign-in, account Home's day | same | 7 |
| 12 size text that wraps | 1.33 | 1.4 to 1.6 | website 23 on a phone; account pills 5 |
| Body text everywhere else | 1.4 to 1.5 | fine | |

**Line length on a laptop (paragraphs of three lines or more)**

| Page | Median characters per line | Longest | Rule 50 to 75 |
|---|---|---|---|
| `/contact` | 94 | 94 | too long |
| Blog post | 77 | 101 | slightly long |
| `/sprinkler-installation` | 75 | 98 | long in the plain-text sections |
| Blog index (feature card) | 46 | 104 | one very long block |
| Home | 46 | 96 | one block at 96 |
| About, city page, pricing | 44 to 46 | 59 to 79 | fine to short |
| Booking form | 53 | 53 | fine |

19 of 145 website paragraphs are over 80; 18 are under 40 (review cards and narrow columns).

**Weights per page** (rule: no more than two)

| Surface | Weights in use |
|---|---|
| Website | four (400, 500, 600, 700) on 12 of 13 pages; `/book` has three |
| Booking form, account, office | three (400, 500, 600) on every screen |
| Emails | two (400, 700) |

The source agrees: in `src/app/(site)` there are 51 `font-bold`, 47 `font-semibold`, 27 `font-medium`.

### 2.2 Spacing

**Off the 4 grid**

| Value | Website | Booking | Emails | Cause |
|---|---|---|---|---|
| 2 | 117 | 17 | 0 | `gap-0.5`, `mt-0.5` |
| 6 | 88 | 104 | 64 | `gap-1.5` between a label and its field (in the shared `Input`), email cell padding |
| 10 | 34 | 2 | 44 | `py-2.5` in the phone menu, email cell padding |
| 14 | 0 | 0 | 6 | email cell padding |

These are Tailwind half steps. The 6 between a label and its field is one decision in `ui/input.tsx` and reads fine; I would leave it and write it down. The 2 and 10 are scattered.

**Padding by kind of component**

| Kind | Values found | Verdict |
|---|---|---|
| Website sections | 64 top and bottom on a phone (60 sections), 96 on a laptop (53); banner 80 and 112; closing strip 56 over 64, 80 over 96 | consistent |
| Website cards | 24 (63 to 73), 32 (one, Pricing), 48 (one, Pricing), At a glance 32 | Pricing has two odd cards |
| Booking cards | the white surface 16 on a phone and 32 on a laptop; option cards 12 by 16; service cards 16 inside the button | consistent |
| Account cards | list cards 0 by 16 on a phone and 0 by 24 on a laptop; invoice banner 12 by 16; rows 16 top and bottom on Visits but 12 on the Season Pass page | row padding 16 against 12 |
| Office table cells | 8 all round, rows 44 (Reports), 49 (Customers), 51 (Jobs), 56 and 61 (two-line rows) | fine; heights follow the content |
| Office list rows | 12 top and bottom | consistent |
| Dialogs | 24 padding, 8 corners (office confirm dialogs, 448 wide) | consistent |

**Side margins and content width**

| Surface | Phone left edge of text | Laptop | Note |
|---|---|---|---|
| Website | 16 everywhere | 32 inside 1280; text columns 672, 576, 768 | consistent |
| Booking form | 16 (page), 33 (inside a card) | one 640 column, text from 353 | consistent |
| Account | 33 (Home), 41 (Visits, Details, Pass), 16 and 29 (visit page) | Home 1024 wide; Visits, Details, Pass, visit 768; receipt 576 | three left edges on a phone, three widths on a laptop |
| Pay and quote | 37 | 448 column | a fourth left edge |
| Old Season Pass checkout | 16 | 672 | |

**Cramped or loose gaps, with both numbers**

| Screen | Element | Gap | Next to | Its gap |
|---|---|---|---|---|
| Booking, Service step | between service cards | 8 | between the sub-line and the first card | 24 |
| Booking, Service step | title to the sub-line | 20 | sub-line to cards | 24 |
| Account, Season Pass | "Change" beside the first visit's Preference line (same line, y 485) | 0 | "Change" on the second visit sits on its own line 19 lower (y 648 under y 629) | the same control in two places |
| Account, Season Pass | "Cancel visit" under each visit | 52 below the Preference line | rows have 12 padding | a red link floating in a 44 high tap box |
| Account, Season Pass, bottom row | "Add July inspection" 12 text beside "Cancel my pass" 14 text | | | two text sizes in one button row |
| Office, Settings rows | 40 high box beside a 36 high select | 4 difference | | baseline shifts in the same row |

### 2.3 Pixel best practices

**Tap targets under 44 high on a phone** (loose links inside sentences left out)

| Surface | Count | The repeat offenders (width by height) |
|---|---|---|
| Website | 145 | header logo link 129 by 40 and menu button 40 by 40 (every page); "Read all of our reviews on Google" 199 by 20 and "or call (970) 692-7270" 128 by 20 (10 pages); city names in the area map list 24 to 76 wide by 20, and by 40 on the map (4 pages, 48 links); Pricing's three "Book Online" 293 by 32 and three "What a ... covers" links by 20; Contact's four boxes and select by 40; calculator select and box by 40; blog post's table of contents 11 links by 20; "Book your Season Pass now" chip by 28 |
| Website, narrow only | 56 | the four words in the phone footer row (26 to 41 wide by 44) |
| Booking form | 2 | only the pretend Stripe button of the test harness. The real form passes. |
| Account | 15 | ten boxes at 40 high (Details, sign-in); the must-be-home checkbox 16 by 16; the Tips switch 48 by 28 |
| Pay, quote | 0 | |
| Office | 240 | Settings checkboxes 16 by 16 (41); Settings boxes 40 high (118); Home's "By job, By person" tabs 37 high (20); checklist tick boxes 20 by 20 (34); map markers 24 by 24 |
| Office, narrow only | 174 | checklist note and photo buttons 32 by 44 (156); Schedule's Week, Day, Month, List 40 by 44 |
| Emails | 18 | "Add to Google Calendar" and "Add to Apple or Outlook calendar" 19 high (14); "See it in your account" 19 high |

**Controls of the same kind at different heights**

| Surface | Buttons | Text boxes | Selects |
|---|---|---|---|
| Website, phone | 48 (16), 40 (3), 32 (3) | 40 | 40 |
| Booking form | 48 (48), 44 ("Not now") | 48 (contact) and 56 (address) | 56 |
| Account, phone | 44 (25), 48 (sign-in), 40 | 40 | |
| Account, laptop | 44 (14), 40 (8), 36, 32, 48 | 40 | |
| Pay, quote | 48 | 56 (old checkout address) | |
| Office, laptop | 44 (546), 40 (47), 36 (32), 32 (31), 28 (44, sidebar toggle), 48 (2) | 40 (122), 36 (11), 44 (3), 48 (2) | 36 (20), 40 (3), 44 (3) |
| Office, phone | 44 (572), 48 (10) | 40 (121), 48 (11), 44 (4) | 44 (22), 40 (2) |

`docs/DESIGN.md` documents six button sizes, so several heights are allowed. What is not in the table: a page header's filled "New job" at 44 on a laptop next to toolbar buttons at 36 and the Schedule's at 40; search boxes at 36, 44 and 48; and the customer screens disagreeing with each other.

**Corners** (rule: 8 for cards, photos and buttons; full round only for circles and chips)

| Surface | 8 | 6 | 4 | other |
|---|---|---|---|---|
| Website, phone | 295 | 9 | | photos inside rounded frames are fine |
| Website, laptop | 221 | 22 (small buttons, city chip) | | |
| Booking form | 316 to 346 | 0 | 0 | clean |
| Account | 91 | 1 ("Add July inspection") | 1 (checkbox) | 2 |
| Office, phone | 1,229 | 302 | 119 | 16 (message bubbles, 2) |
| Office, laptop | 1,274 | 877 | 329 | 16 (2), 2 (1) |

Where it comes from: `Button` sizes `sm`, `compact`, `touch-sm` and `adaptive-sm` carry `rounded-md` (6) and `xl` carries `rounded-xl` (12); the sidebar menu buttons, tabs, selects' inner items and menus in `src/components/ui` use `rounded-md` (16 uses), `rounded-sm` (6), `rounded-xs` and `rounded-[2px]`; `src/components/blocks` has `rounded-md` 17, `rounded-sm` 19, `rounded-xl` 2, `rounded-2xl` 1; the phone prototypes have `rounded-[28px]`.

**Border widths and colours**

| Surface | Widths | Colours |
|---|---|---|
| Website | 1 (328), 2 (23: the calculator card's orange edge, icon rings, the phone menu's group rule) | `border` grey (289), orange (15), navy at 30 percent (12, outline buttons) |
| Booking form | 1 (253), 2 (7, the timeline on Booked) | grey; red on an error; navy on the chosen card |
| Office | 1 (1,653), 4 (40, the person edge on Home rows), 2 (11) | consistent |

Clean. The error border in `ui/input.tsx` and `ui/textarea.tsx` is Tailwind's `red-500`, not the `destructive` token (the gate already notes it as legacy).

**Icons**

| Surface | Sizes |
|---|---|
| Website | 20 (273), 16 (114), 24 (18), 14 (12) |
| Booking form | 20 (38), 36 (service icons, 28), 16 (11) |
| Account | 16 (25), 20, 24, 36 |
| Office | 16 (571), 20 (257), 14 (43), 12 (2) |

Four steps is fine. 14 and 12 are the odd ones. On the website 357 of 362 icons sit at fractional positions (for example y ending .19, .47, .98) because their rows are centred on line heights such as 31.5 and 37.8; on a 2x phone this is invisible, on a 1x laptop a 16 icon can look slightly soft. Polish only.

**Images**

| Image | Shown | Real file | Problem |
|---|---|---|---|
| `sprinklers-curved-lawn-edge.jpg` (home, repair tile) | 341 wide on a phone, 390 on a laptop | 300 wide | soft everywhere: 0.88x on a phone that needs 2x |
| `erie.jpg` (`/contact` banner) | 375 on a phone, 1280 on a laptop | 612 wide | 0.48x on a laptop |
| Every other website image | | | sharp at 2x, has dimensions and alt text |
| Email logo | 190 by 59, dimensions set | remote file, not loaded in the test | not judged |

**Contrast under WCAG AA** (computed against the real background; text over photos left out)

| Pair | Ratio | Needs | Where | Count |
|---|---|---|---|---|
| Orange `#D97706` on white | 3.19 | 4.5 | eyebrows, "Privacy Policy", "Terms and Conditions", text links, the lit menu item, phone number link on the city page; 12 to 16 text | 55 (phone), 55 (laptop) |
| Orange `#D97706` on cream `#FAFAF8` | 3.05 | 4.5 | "Read all of our reviews on Google", eyebrows ("At a glance", "Where we work", "Season Pass") | 48 (phone), 46 (laptop) |
| White on orange `#D97706`, 12 text | 3.19 | 4.5 | office count badges and route numbers | 33 |
| Light orange `#F59E0B` on white, 12 text | 2.15 | 4.5 | "Season Pass" label on `/season-pass` | 1 |
| Orange icon on its pale orange circle | 2.86 | 3 | city page rule icons | 8 |
| Green check on pale green | 2.96 | 3 | office "badge-check" | 35 to 40 |
| Step numbers "1", "2" on `/season-pass` | 1.2 | 3 | decorative, grey on cream | 2 |
| Closed days in the booking calendar | 2.0 | none (disabled) | intended, listed for completeness | 54 |

Everything else passes: body grey `#756E69` on white is 5.01, navy is 12.39, the booking step label is 7.09, footer text on charcoal is 7.91.

The primary button already moved to the darker orange for this reason (Nov 12 2026). The text uses of `text-primary` were not moved.

**Sideways scroll at 375**

| Screen | Result |
|---|---|
| Office Schedule, Week (also with Unscheduled or Map open) | page lays out at 412 wide, 37 over. The view switch (Week, Day, Month, List at 49 each) and the day columns do not shrink. Screenshot `admin__schedule-week__phone.png` |
| Everything else (253 screens) | none |

**Clipped or cut-off text**

| Where | What |
|---|---|
| Website reviews | 19 to 23 quotes are clamped to a set height by design, with the full text 338 to 754 tall behind a 312 box. Intended (carousel), listed so it is a known choice |
| Blog index | excerpts clamped to two or three lines, intended |
| Office Messages list | preview clamped to one line, intended |
| Anything cut off by accident | none found |

**Focus ring** (Tab through the first 25 stops of each laptop screen)

| Surface | Stops checked | Missing |
|---|---|---|
| Website | 325 | 0 |
| Booking form | 657 | 0 |
| Account | 317 | 0 |
| Office | 1,031 | 15, all containers and not controls: the Settings tab panel (`outline-none`, 9), the Settings tab list (4), Home's By job panel (2) |

Styles differ, though: the website mostly shows the browser's default 1 line ring in the text colour (119 blue default, 57 navy, 16 with a 3 wide navy ring), the app shows a soft shadow ring. One ring style would be a polish item.

**Hard-coded values where a token exists, and what the gate misses**

`npm run check:design` passes. It checks colours, stories, imports, marketing CSS, file size, the office recipe and patterns. It does not check any of the following, which is why they drifted:

| Not checked | What is in the code today |
|---|---|
| Corner classes anywhere | `rounded-md`, `rounded-sm`, `rounded-xs`, `rounded-xl`, `rounded-2xl`, `rounded-[2px]`, `rounded-[4px]`, `rounded-[28px]` (see Corners) |
| Arbitrary text sizes | `text-[10px]` 4 in sections and 7 in blocks, `text-[11px]` 7 in blocks, `text-[9px]` on PassCard |
| Raw sizes in customer screens, where roles are the rule | account 45 (`text-base` 25, `text-sm` 19), booking 27, checkout folder 66, blocks 150 or more |
| Office roles used on customer screens | `type-admin-meta`, `type-admin-card`, `type-admin-body` on the account's visit page, cancel sheet and invoice banner |
| Website type sizes and weights at all | four weights a page; `text-6xl` on a card; `text-xs` buttons |
| Field text size on a phone outside the shared `Input` | the website's selects and the calculator's box at 14 |
| Minimum tap size on the website | the `app-btn` 44 rule is deliberately app only |
| Palette colours in primitives | `red-500` for errors in `ui/input.tsx` and `ui/textarea.tsx` (noted by the gate, allowed) |

No hex colours were found in components outside the one allowed block in `src/emails/layout.ts`.

### 2.4 The screens Hannah named

| Screen | What the numbers say |
|---|---|
| "At a glance" card | Headline 60 Barlow bold ("Quoted" on installation, "$145" on repair and turn-on). On a phone the page title is 36 and section headings are 30, so the card's word is twice the heading above it. Card padding 32 where every other website card is 24. Eyebrow is 12 orange on cream at 3.05 to 1 |
| Account Season Pass | The pass card carries 9, 10 and 11 size text, a 37 wide "Tilt" button with 12 text, and the name at 30 (not a role). Under it, "Change" sits beside the first visit and under the second; two red text links per visit; the bottom row mixes a 12 text button with a 14 text one; rows are 143 and 162 tall for the same content |
| Settings | Services alone is 11,142 tall on a laptop with 291 controls: 12 services, each fully open, each with about 24 controls. Boxes 40 high, selects 36, checkboxes 16. Every entry ends with a 16 heading over a 20 empty state |
| Schedule, Unscheduled panel | With the panel open, the right third of the Schedule shows seven text styles (12 regular, 12 semibold, 13, 14 regular, 14 medium, 14 semibold, 20) and seven button heights (24, 32, 34, 36, 40, 44, 62) |
| Emails | Title 30 (32 on a laptop), key figure 28, body 16, small 14. Being changed elsewhere |

### 2.5 Emails: today's values and what is not about size

| Item | Measured |
|---|---|
| Sizes | 14 (157), 16 (177), 18 (21), 28 (15), title 30 on a phone and 32 on a laptop |
| Weights | 400 and 700 only |
| Corners, borders | 8, 1 grey. Consistent |
| Cell padding | 6, 10 and 14 (2 steps; the rest of the product is on 4) |
| Key figure typeface | the 28 money figure is Source Sans bold while the title is Barlow; on the web the same figure (`type-figure`) is Barlow |
| Small links | calendar links and "See it in your account" are 19 high: hard to tap on a phone (18 links) |
| 14 size sentences | 44 (addresses, the footer's "You are getting this because...") |
| Contrast | all pass |
| Dark mode, real mail apps, web fonts | not tested |

---

## 3. The screenshot: the booking form's Service step

Measured on `/booking`, step 2, phone and laptop. Screenshots `booking__oneoff-2-service__phone.png` and `booking__oneoff-2-service__desktop.png`.

| Element | Phone | Laptop | Comment |
|---|---|---|---|
| "Step 2 of 7" | 14 semibold, dark orange, 7.09 to 1 | same | fine |
| Progress bar | 6 high, full round, 8 under the label | same | fine; it is the thinnest thing on the page beside a 36 title |
| Title "Service" | 36 Barlow semibold, line height 1.05 | same | role `type-title`, correct |
| "How can we help?" | 16 grey, 20 under the title | same | fine |
| Gap to the first card | 24 | 24 | |
| Service card | 343 by 90, 1 border, 8 corners, soft shadow | 574 by 90 | |
| Gap between cards | 8 | 8 | the tightest gap on the step; everything else is 16 to 24. The cards read as one block, not as six choices |
| Card inner padding | 16 | 16 | |
| Icon tile | 56 by 56, 8 corners, icon 36 | same | the tile is 62 percent of the card's height; it is the heaviest thing in the card |
| Tile to text | 16 | 16 | |
| Service name | 20 Barlow semibold | same | role `type-option`, correct. 36 to 20 is a clear step down |
| Line under the name ("From $145 · 1 hr") | 14 grey, 4 under the name | same | a raw `text-sm`, not a role. On a phone this is the price, at the smallest size on the step |
| "Need a quote?" row | same 90 high, grey fill, no border | same | 24 above it, against 8 between cards: correct separation |
| Back and Continue | 48 high, 16 text, 8 corners | same | |
| Content width | 343 (16 margins) | 640 card, 574 of content | on a laptop the longest name fills about 220 of 574: more than half of every card is empty, and nothing sits at the right edge (no price, no arrow) |

**Against the account and the pay page**

| | Booking form | Account | Pay and quote |
|---|---|---|---|
| Page title | 36, an h1 | no h1 on Home, Visits, Details or Pass; sections start at 24 | 36, an h1 |
| Column width on a laptop | 640 | 1024 (Home), 768 (others), 576 (receipt) | 448 |
| Text left edge on a phone | 16, 33 in cards | 33 or 41 | 37 |
| Button | 48 high, 16 text | 44 high, 14 text | 48 high, 16 text |
| Text box | 48 and 56 high | 40 high | 56 |
| Service or offer card | 90 high, 56 tile, 20 name, 14 line | the same card on Home's offers (same component) | none |
| Small type | 14 lines | 14 lines plus 13 (an office role) | 14 lines |

So the Service step itself is not wrong. It is the neighbours that differ: the same customer meets 48 high buttons with 16 text in booking and paying, and 44 high buttons with 14 text in between, in the account.

---

## 4. Prioritised findings

Severity: **Wrong** breaks a written rule or a standard. **Inconsistent** is the same thing done two ways. **Polish** is a small improvement.

"One place to fix" names a token, a shared component, or a page.

| # | Surface | Screen | Element | Measured | Expected, and the rule | Severity | One place to fix | Batch |
|---|---|---|---|---|---|---|---|---|
| 1 | Office | Schedule, Week, phone | whole page | 412 wide on 375 | no sideways scroll at 375 | Wrong | `ScheduleStage` toolbar and week grid (page) | A |
| 2 | Website | Contact; calculator on Home and Season Pass | 4 selects, 3 boxes | 14 text | 16 on a phone (iOS zoom; `Input` already does `text-base md:text-sm`) | Wrong | a shared select style; `SeasonPassCalculator` | A |
| 3 | Office | Cmd+K, New job | search box, select | 14 text on a phone | 16 | Wrong | `CommandSearch`, `NewJob` | A |
| 4 | Website | every page, phone | header logo link, menu button | 40 high | 44 | Wrong | `Header` (shared) | A |
| 5 | Website | 10 pages, phone | "Read all of our reviews", "or call", city names, "What a ... covers" | 20 high | 44 tap height | Wrong | `Testimonials`, `CTAStrip`, `ServiceAreaMap`, Pricing page | A |
| 6 | Website | Pricing; blog post | "Book Online" small buttons | 32 and 40 high, 12 text | 44; button text 14 or more | Wrong | `ServicePriceCard`; blog post CTA | A |
| 7 | Website and account | Contact, Details, sign-in, phone | text boxes | 40 high | 44 | Wrong | `ui/input.tsx` (shared: `h-11 md:h-10`) | A |
| 8 | Account and office | Details, Settings, checklist | checkbox 16, switch 28, tick box 20 | under 44 | 44 hit area | Wrong | `ui/checkbox.tsx` and the account's switch (a padded hit area) | A |
| 9 | Website | all | small orange text on white or cream | 3.05 to 3.19 | 4.5 (WCAG AA) | Wrong | token: text uses of `text-primary` move to `primary-dark` (`#B45309`, 5.0 on white) | B |
| 10 | Office | Home, Schedule | white 12 text on orange badges | 3.19 | 4.5 | Wrong | the badge block (use `primary-dark`) | B |
| 11 | Office, website | status icon, city rule icons | green on pale green 2.96; orange on pale orange 2.86 | 3 | Polish | `StatusPill` icon colour; `DefinitionList` plain icon | B |
| 12 | All app | buttons, menus, tabs | corners 6 and 4 beside 8 | office laptop 877 at 6, 329 at 4 | 8 (`rounded-lg`, CLAUDE.md) | Inconsistent | `ui/button.tsx` sizes `sm`, `compact`, `touch-sm`, `adaptive-sm`, `xl`; then `ui/*` | C |
| 13 | Account, booking | PassCard | 9, 10, 11 text | smallest role is 12 (`type-caption`) | Wrong | `PassCard` block | C |
| 14 | Website | service pages | map labels | 10 text | 12 | Polish | `ServiceAreaMap` | C |
| 15 | Account | visit page, cancel sheet, invoice banner | office roles (13, 20) on a customer screen | customer roles only | Inconsistent | those three screens; add a gate rule | C |
| 16 | All | | the gate does not look at corners, `text-[Npx]`, raw sizes in customer folders | | add rules so this cannot drift back | Wrong (process) | `scripts/design-gate/` | C |
| 17 | Website | service pages | At a glance headline | 60, card padding 32 | no larger than the section heading (30 on a phone, 36 on a laptop); padding 24 | Inconsistent | `AtAGlance` | D |
| 18 | Website | Pricing, calculator, tables | a price | 14, 18, 30 Source Sans bold, 48, 60 | one display size for a price, one typeface (Barlow) | Inconsistent | `ServicePriceCard`, `SeasonPassCalculator`, `AtAGlance` | D |
| 19 | Website | all | headings that wrap | line height 1.05, 57 wrap on a phone | 1.1 to 1.15 | Polish | `globals.css` `h1,h2,h3` rule (one line) | D |
| 20 | Website | all | weights | four a page | two (CLAUDE.md); realistically three: 400, 600, 700 | Inconsistent | drop `font-medium` in sections and buttons | D |
| 21 | Website | blog, contact, pricing | h3 at 24, 18 bold, 18, 16; blog h2 at 24 | one h3, one h2 | Inconsistent | blog templates; Contact; Pricing | D |
| 22 | Website | all | 48 high link-buttons with 14 text beside 16 | 16 at 48 high (`size="lg"`) | Inconsistent | the hand-built link-buttons use `Button asChild size="lg"` | D |
| 23 | Website | Contact, blog post, installation | line length | median 94, 77, 75 | 50 to 75 | Polish | a `max-w-prose` on those text columns | D |
| 24 | Website | Home, Contact | two soft photos | 300 and 612 wide sources | 2x the shown width | Polish | replace the two files | D |
| 25 | Customer | booking, account, pay | buttons 48 with 16 text against 44 with 14 text | one customer button | Inconsistent | account screens use `size="lg"` like the flows, or the flows come down; one decision | E |
| 26 | Customer | booking, account | boxes 56, 48 and 40 high | one height | Inconsistent | `AddressSearch` (56), booking contact (48), `Input` (40) | E |
| 27 | Customer | all | column widths 448, 576, 640, 672, 768, 1024; phone left edges 16, 33, 37, 41 | two widths (a form column and a reading column), one phone margin | Inconsistent | `FlowShell`, the account screens, the pay and quote screens | E |
| 28 | Booking | Booked, Request sent | h1 and h2 are 12 labels | the visible title is the h1 | Wrong | the Booked screen | E |
| 29 | Account | Home, Visits, Details, Pass | no h1 | one `type-title` h1 per page, as booking and pay have | Inconsistent | account screens | E |
| 30 | Account | Season Pass | Change in two places, two red links a visit, mixed button text, 12 against 16 row padding | one row pattern (the Visits row) | Inconsistent | the pass page's visit list | E |
| 31 | Booking | Service step | 8 between cards; the price line at 14; half-empty cards on a laptop | 12 to 16 between cards; `type-body` or `type-meta` as a role; price at the right edge from `sm` | Polish | `ServiceCard`, `ServicePicker` | E |
| 32 | Customer | all | sentences at 14 on a phone | 16 for sentences, 14 for labels | Inconsistent | swap `text-sm` for roles in the customer folders | E |
| 33 | Office | laptop | button heights 28, 32, 36, 40, 44, 48; search boxes 36, 44, 48; selects 36, 40, 44 | toolbar 36, default 40, phone 44; a select the same height as the box beside it | Inconsistent | `ui/select.tsx` trigger height; page headers use `default` from `md` | F |
| 34 | Office | Settings, Services | 11,142 tall, 291 controls | one service open at a time | Inconsistent | `SettingsList` rows fold | F |
| 35 | Office | Settings, Reports | heading smaller than the figure or empty state under it | heading at least as large | Wrong | `SettingsList` change log empty state; Reports tiles | F |
| 36 | Office | Home, tiles | money figure 30 | 36 (`type-admin-figure`) or change the role to 30 | Inconsistent | `StatTile` and Home's money strip (remove the `text-3xl` override, or change the role) | F |
| 37 | Office | Unscheduled panel | seven text styles, seven button heights | the office roles; three heights | Inconsistent | the Schedule's Unscheduled panel | F |
| 38 | Office | job and invoice pages | 14 money at three weights | `MoneyCell` everywhere | Polish | `MoneyCell` | F |
| 39 | Office | Settings, Home | 15 focusable containers with no ring | a ring or not focusable | Polish | `ui/tabs.tsx` content | F |
| 40 | Emails | all | 6, 10, 14 padding; 19 high links; figure typeface | 4 grid; 44 tap height; Barlow for the figure | Polish | `src/emails/layout.ts`, after `email-walk-fixes` lands | with that branch |

---

## 5. Fix batches (at most six)

Each batch is small enough to review with before and after pictures from the same script.

**A. Phone basics. Safe and mechanical.** Findings 1 to 8.
Website and office fields to 16 on a phone; the shared `Input` to 44 high below `md`; header logo and menu button to 44; loose links get a 44 tap height; small website buttons to 44; checkbox and switch get a padded hit area; the Schedule's toolbar wraps or scrolls inside itself at 375.
Looks the same at a glance; things are slightly taller on a phone. The Schedule fix needs one look on a phone.

**B. Contrast. Mechanical, with one quick look from the owner.** Findings 9 to 11.
Small orange text moves from `#D97706` to the darker `#B45309` that the button already uses. Big orange display text (the hero's second line, large prices) stays. Count badges and two icon colours follow.
The eyebrow labels get a shade darker on every page, so it is worth one before and after of the homepage and a service page.

**C. Corners and tiny text, and teach the gate. Safe and mechanical.** Findings 12 to 16.
One corner size in `Button` and the primitives; 9 to 11 text up to 12; customer screens stop using office roles; new gate rules for corner classes, `text-[Npx]`, and raw sizes in the customer folders (with an allow-list that only shrinks, like the others).
Small buttons and menu items get 2 rounder. Nothing moves.

**D. Website type. Changes how pages look: the owner reviews first.** Findings 17 to 24.
The At a glance headline comes down to heading size; one size and typeface for a price; heading line height 1.05 to about 1.12; `font-medium` removed so pages use three weights; one h3; button text 16 at 48 high; three text columns narrowed; two photos replaced.
Before and after of: a service page, Pricing, Home, a blog post, Contact.

**E. One set of sizes for customer screens. Changes how screens look: the owner reviews first.** Findings 25 to 32.
One button, one text box height, two column widths and one phone margin across the booking form, the account, pay and quote; real page titles on Booked and in the account; the Season Pass page's visit rows become the Visits row; the Service step's card gap and price line.
This is the batch that answers "not uniform". Do it in Storybook first, then the walk.

**F. Office controls and Settings. Changes how screens look: the owner reviews first.** Findings 33 to 39.
Three control heights; selects match boxes; Settings rows fold so Services is one screen tall; headings above figures; the Unscheduled panel on the office roles.
Settings and the Unscheduled panel were both called confusing; this batch is the pixel half of that. The words and the model are a separate design question.

Emails (finding 40) ride with `email-walk-fixes`.

---

## 6. Not measured

- **The live site.** Everything was measured on a build of `origin/main` with the test harness's sample data, not on production.
- **The old Season Pass checkout** beyond its first step (it is legacy and the days step depends on the date).
- **The pay page after paying, the unsubscribe page, the sign-in "link sent" page.**
- **An account with nothing at all** (the sample customers all have something; the two nearest were measured).
- **Any screen as a tech.** Only the owner's view of the office.
- **The team phone app and every Storybook-only prototype.** Storybook was not run; all 257 screens are the real app.
- **Stripe's own card form** (the harness uses a pretend one) and **Google's address suggestions** (no key in the harness; the typed fields were measured).
- **The Jobber embed on `/book`** (outside hosts were blocked).
- **Map tiles** on the office Home and Schedule map (blocked, so the map area is blank in screenshots).
- **Hover and pressed states, animations, dark mode.**
- **Emails in real mail apps**, with web fonts, or in dark mode. They were rendered as plain HTML in Chromium at 375 and 640.
- **Text over photos** for contrast (hero, photo banners, blog feature): the script cannot read a photo's colour, so those were left out and not counted as passes or fails.
- **Focus rings** past the first 25 Tab stops of each laptop screen, and not on a phone.
- **Phones other than 375 wide** and tablets (768 to 1024), where the office layout changes.
