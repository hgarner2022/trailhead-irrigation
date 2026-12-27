# Design tokens and themes: audit, research and plan (Dec 27 2026)

Hannah, Dec 27 2026: "The whole goal is consistency on theme, on sizing, on spacing." and "Please go research best
practices and build it in so that this is uniform. Consistency is big."

Status: steps 1 and 2 below are built on the branch `design-tokens` and change nothing a customer or the office sees.
Steps 3 to 5 change screens and wait for Hannah's review.

## 1. What the audit found

Counted from the code on Dec 27 2026 (classes in `.tsx` files, tests and stories left out). Screens were not looked at
one by one in this pass.

| Area | The rule today | What the code does |
|---|---|---|
| Colour | One token file, no hex in components | Mostly true: 6 hex values in blocks, a few raw reds in two primitives |
| Type, marketing | Two weights a page | 11 raw sizes, three weights (bold 62, semibold 76, medium 46), no type roles |
| Type, app | Named roles (`type-title`, `type-body`, ...) | Roles about 530 times, raw sizes about 430 times beside them, 15 one-off sizes of 9 to 11 px |
| Corners | `rounded-lg` everywhere | Primitives use five radii (lg 18, md 16, sm 6, plain 6, xl 2); blocks and admin add md, sm, 2xl |
| Shadows | None | Six levels in use, chosen screen by screen |
| Control heights | Set once on Button | Button has 14 sizes; input 40 px, select 36 px; `min-h-11` typed by hand about 150 times; about 100 raw `<button>` tags |
| Spacing | Tailwind's 4 px grid | About 20 steps in use, half-steps included. Marketing section padding is consistent (95 uses, 8 strays) |
| Enforcement | The design gate | Checks colour and some patterns; nothing checks size, radius, shadow, height or spacing |

Two things stopped a theme from being swapped at all:

- Every token was a fixed hex inside Tailwind's `@theme inline`, so `bg-primary` compiled to the hex itself. Nothing
  could override it. The same hex was typed several times with a comment ("= stone") in place of a pointer.
- `muted` was a text colour here and is a background in shadcn and tweakcn, so any outside theme would have broken.

There are also second copies of the palette outside CSS: `src/lib/field/tokens.ts` (held by a test), the email colours
in `src/emails/layout.ts` (held by the gate), `src/app/manifest.ts` and `src/lib/messaging/pass-image.tsx` (held by
nothing). A theme pick has to reach all four.

## 2. What the research says

1. **Tokens in tiers.** Raw values, then names that say what a value is for, then components. Each tier points only
   at the one below, so a change is made once. Small systems do well with two tiers; a third (per-component tokens)
   is only worth it when one role needs to look different in different components.
   Sources: [Figma, design token architecture](https://www.figma.com/resource-library/design-token-architecture/),
   [Contentful, design token system](https://www.contentful.com/blog/design-token-system/),
   [Rangle, developing your token structure](https://rangle.io/blog/developing-your-token-structure).
2. **The shadcn convention.** Values live as plain CSS variables under `:root` (and one more selector per theme);
   a surface has no suffix and its text adds `-foreground`; `@theme inline` maps each to a Tailwind utility; every
   corner size is a step from one `--radius`.
   Source: [shadcn/ui theming](https://ui.shadcn.com/docs/theming).
3. **Why `inline`.** Tailwind: "When defining theme variables that reference other variables, use the `inline`
   option", so the utility carries the pointer and resolves where it is used.
   Source: [Tailwind, theme variables](https://tailwindcss.com/docs/theme).
4. **A standard file format exists.** The W3C Design Tokens Community Group published its first stable format
   (2025.10) on Oct 28 2025, with pointers ("aliases") as a core idea. We do not need the file format now; our
   structure follows the same model, so an export to Figma or a native app later is a mapping, not a rewrite.
   Source: [Design Tokens Format Module 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/).
5. **Spacing.** A small named scale on a 4 or 8 px base, and names for what the space is for preferred over raw
   steps. Source: [Atlassian, spacing](https://atlassian.design/foundations/spacing). (Polaris and Material's type
   pages did not load on the day; nothing here rests on them.)
6. **Contrast floors.** Text 4.5:1 and a focus ring 3:1 are WCAG 2 AA (1.4.3 and 1.4.11); the project already holds
   body and titles to 7:1.

### tweakcn

A visual editor for shadcn themes. A theme file holds about 30 colour roles for light and dark, three fonts, one
radius, shadows and letter-spacing, in exactly the convention of point 2 (checked against
`tweakcn.com/r/themes/claude.json`).

- Take: its names (now ours), its editor as a place to tune a theme, and its central idea: ONE value per thing with
  everything else worked out from it. One `--radius` (every corner a step), one `--spacing` (every padding and gap a
  multiple), one `--tracking-normal` (the other letter spacings are `calc()` steps), font families as theme values,
  shadows as theme values. All of these are now in `tokens.css` under the same names.
- It does not cover: type roles or control heights. Those are ours, built on its ladder.
- Do not run its install command: it overwrites the token file. Paste values into `tokens.css` by hand.

## 3. The structure (built)

`src/app/tokens.css` holds EVERYTHING the look is made of, in two layers. If a value is not there, it is not part of
the design.

- **Layer 1, the theme.** A values block (`:root`) where each value is typed once, and a pointers block
  (`:root, [data-theme]`) for every name that is worked out from another (`--card: var(--background)`,
  `--type-title: var(--text-4xl)`). Names are shadcn's, tweakcn's and Tailwind's own wherever one exists, plus
  Trailhead's (navy, cream, stone, the status inks). `muted` is now a surface; the grey it used to hold is
  `muted-ink` (five uses renamed, same colour).
- **Layer 2, the map.** `@theme inline` hands layer 1 to Tailwind for the names Tailwind does not already read
  (colours, the display font, the corner steps) and holds no value.

What layer 1 holds:

| Category | Tokens | Read by |
|---|---|---|
| Colour | brand, surfaces and ink, status, the admin rail, charts, people | `bg-`, `text-`, `border-`, `ring-` |
| Fonts | `--font-display`, `--font-sans` | `font-display`, `font-sans`, every type role |
| Type sizes | one ladder, `--text-xs` to `--text-7xl`, plus the admin's 28 and 13 | `text-*` and the type roles |
| Type roles | `--type-title` ... `--type-admin-figure`, each a step of the ladder | `type-title`, `type-admin-body` ... |
| Weights | normal, medium, semibold, bold | `font-medium` ... and the type roles |
| Letter spacing | `--tracking-normal` and its steps, display, caps | `tracking-*` and the type roles |
| Corners | one `--radius`; the map makes xs to 4xl from it | `rounded-*` |
| Shadows | five levels, xs to xl | `shadow-*` |
| Spacing | one `--spacing`; the section padding and the page gutter | `p-*`, `gap-*`, `h-*`, `section-padding-y` |
| Control heights | sm 32, compact 36, standard 40, touch 44, lg 48, xl 56 | Button, Input, Select |
| Motion | durations and easings | the rules in `base.css` |

Every value equals what the screens used before, so today's theme renders as it did (checked in the browser: fonts,
sizes, heights, shadows, padding on the options page). What moved: the type-role sizes and the motion values from
`base.css`, the fonts from the map, the section padding and gutter from `base.css`, and the Button, Input and Select
heights from typed classes (`h-10`) to the control tokens (`h-(--control)`).

A theme is the values block with other values. The candidates are in `src/app/themes.css`, loaded by Storybook
only, switched with `data-theme` on `<html>` (the paintbrush in Storybook's toolbar) or on any part of a page.

**The documentation is the file.** `Design system / Foundations` in Storybook reads `tokens.css` itself and draws
every token live with its value; a token with no group on that page fails its story test, so the page cannot drift.

Held by tests (`src/app/themes.test.ts`): the map holds no value; every colour has a utility; no hex is typed twice;
every theme sets the 16 colour-and-radius names and nothing a theme may not set; every theme keeps 19 contrast pairs
at today's floors; `base.css` types no size, weight, letter spacing, duration or hex of its own; Button, Input and
Select read the control heights.

## 4. The candidates

Evergreen (the navy as forest green) was dropped Dec 27 2026: Hannah does not want green. Do not propose a green theme.

Shown on `Design system / Theme options` in Storybook, each on real screens at phone and laptop width.

| Theme | What changes |
|---|---|
| Today | Nothing: the logo's navy and sunrise orange, warm off-white, Barlow Condensed over Source Sans 3, 8 px corners |
| Slate | The logo's orange kept exactly, a blue slate that is dark but not black, cool paper, today's headings over Inter |
| Slate, Manrope | Slate with Manrope headings (round, open) over Inter |
| Slate, Outfit | Slate with Outfit headings (geometric, round) over Inter |
| Slate, Bricolage | Slate with Bricolage Grotesque headings (the most character) over Inter |
| Slate, Jakarta | Slate with Plus Jakarta Sans for headings and body |

How the choice narrowed (Hannah, Dec 27 2026): green out ("I hate the green"); Granite "the best option... still
feels a little off"; then "I like slate, but I like the font in graphite. It's a little bit more playful." So the
colours are Slate's and the open question is the heading font. Sandstone, Granite, Granite with brand fonts and
Graphite were dropped. The four new heading faces are wider than the condensed one, so they bring the three largest
type steps down (48, 60, 72 become 40, 48, 56).

Known limits of the preview: the logo is artwork and keeps its own navy and orange in every theme; with the wider
faces the hero's two sentences each take two lines on a phone (today's rule is one line each), which would be
re-fitted if one of them is picked; the candidate fonts load from Google in Storybook and would be self-hosted
through `next/font` like today's; emails, the pass image and the phone app's colours are separate copies and do not
follow.

## 5. What is left, in order

1. **Hannah picks a theme** (or asks for changes to one). Its values move into `tokens.css` and `themes.css` goes.
   The four second copies of the palette are updated with it.
2. **The screens still type values the tokens now own.** The tokens exist and the shared controls read them; the
   screens are not all on them yet, and each of these changes how something looks, so each is shown for review:
   - Type: the marketing site sets sizes directly (11 raw sizes, 3 weights). It gets roles like the app's, and the
     about 430 raw sizes in the app move onto roles.
   - Found while building the sample: the marketing site's small orange eyebrows (`text-primary` on white and
     cream) are about 3.2 to 1, under the 4.5 floor, on the live site today. The app is tested for this; the
     marketing site was not. Fix with the type conversion (the darker orange the buttons already use).
   - Corners: the primitives use five steps. Bring them to three (small, standard, large).
   - Shadows: six levels are in use against five tokens; bring cards, menus and dialogs to one level each.
   - Control heights: Input is 40 and Select is 36 today (kept as they were); align them, and replace about 150
     hand-typed `min-h-11` and about 100 raw `<button>` with the Button and the control tokens.
   - Spacing: names for the gaps that repeat (inside a card, between stacked fields).
3. **Convert from the bottom up**: primitives, then blocks, then pages, with before and after screenshots at 375 and
   1280 for review at each stage.
4. **Extend the design gate** so it fails on a raw text size, a radius or shadow outside the scale, a hand-typed
   control height or a raw `<button>`, with a debt list that only shrinks.

## 6. The theme is picked: Slate with Outfit (Dec 27 2026)

Hannah: "I like a slate outfit. It's the best, and I locked that one in." Its values are now layer 1 of `tokens.css`;
`themes.css`, the Theme options page and the toolbar switch are gone.

- Colours: the logo's orange unchanged (`--primary` #D97706, button #B45309); navy #1E293B, charcoal #0F172A; paper
  #F8FAFC and #F1F5F9; line #E2E8F0; quiet text #5B6676. 8 px corners.
- Fonts: Outfit (headings) over Inter (body), self-hosted through `next/font` in `src/lib/fonts.ts`.
- The copies that cannot read the tokens were updated to the same colours: `src/lib/field/tokens.ts`,
  `src/emails/layout.ts` (the one colour block), `src/app/manifest.ts`, `src/lib/messaging/pass-image.tsx`.
- NOT changed: the email FONTS (still name Barlow Condensed and Source Sans 3 first; no mail client loads them, so
  what is read is Helvetica or Arial either way), and the logo artwork, which still has the old navy.

## 7. Font size audit (Dec 27 2026)

Hannah: "our font sizing is too big... Sometimes they seem really big... Audit everything... compare it to production."

**This work was first done on a branch 84 commits behind main. It was moved onto current main the same day**, and
everything below was measured on current code or on the live site.

### What is live today (www.trailheadirrigation.com, 18 pages, measured in a browser at 375 and 1280)

| | Phone | Laptop |
|---|---|---|
| Page title (h1) | 36 on 16 pages | 48 |
| Section heading (h2) | 30 (85 of them) | 36 |
| Closing strip heading | 36 | 48 |
| Card and tile titles (h3) | 24 (34), 18 (21), 16 (1) | the same |
| Biggest text on a page | 60 on five service pages (the price), 48 on three | 72 on the homepage and Season Pass |
| Share of words at 14 px or less | 12 to 38 percent on most pages; 73 to 77 percent on Blog, Contact and Book | the same |

The live site is consistent in structure (every page has the same h1 and h2 sizes). What reads as "too big" is the
headings: a 30 px section heading and a 24 px card title on a 375 px phone, and 60 to 72 px figures.

### What changed (all in `tokens.css`)

| Role | Was | Now |
|---|---|---|
| Site page title (`type-site-title`) | 36, 48 from 768 px | 30, 36 |
| Site section heading (`type-site-heading`, through `SectionHeader`) | 30, 36 | 24, 30 |
| Site card or tile title (`type-site-card`) | 24 | 18, 20 |
| Site heading inside an article or legal page (`type-site-sub`) | 24 | 20 |
| Site hero tagline (`type-site-hero`) | 9.5 percent of the width, then 60, 72 | 7 percent, then 40, 56 |
| Customer page title (`type-title`) | 36 | 30 |
| Customer section heading (`type-heading`) | 24 | 20 |
| Customer option name (`type-option`) | 20 | 18 |
| The one total (`type-figure`) | 36 | 30 |
| Admin page title (`type-admin-title`) | 28 | 24 |
| Admin card title (`type-admin-card`) | 20 | 18 |
| Admin stat number (`type-admin-figure`) | 36 | 30 |
| Top of the ladder (`text-5xl`, `6xl`, `7xl`) | 48, 60, 72 | 40, 48, 56 |
| Body, labels, captions | 16, 14, 12 | unchanged |

Why a step down and not more: Outfit is a wide round face where Barlow Condensed was narrow, so the same pixel size
takes about a quarter more room. For comparison (from memory of their published guidelines, not re-fetched today):
Apple's iOS titles are 34, 28, 22, 20 with 17 body; Material 3's headlines are 32, 28, 24 with body 16 and 14.

### Every screen, after the change (1,499 Storybook screens measured in a headless browser; 1 timed out)

| Area | Screens | Sizes in use | Off the ladder | Notes |
|---|---|---|---|---|
| Customer (booking, account, pay, quote, pass) | 549 | 30, 24, 20, 18, 16, 14, 13, 12 | 10 and 11 on 7 screens; 36 on 21 | The 10, 11 and 36 are all the two artwork cards (`PassCard`, `BookedCard`), which carry their own lettering |
| Office admin | 702 | 30, 24, 20, 18, 16, 14, 13, 12 | none | 36 on 5 screens is the pass card |
| Team phone app | 244 | 30, 24, 18, 17, 16, 15, 14, 13, 12 | 17 and 15 | By design the phone app is one step larger; those sizes are now tokens (`--type-field-*`) |

No screen scrolls sideways except the three `PropertyFields` stories (73 px wide of the frame at 1280; not checked
whether that is the story or the form).

Still to do: the marketing site's other typed sizes (stats, prices, small card text: about 250 raw sizes in
`sections` and `(site)`); the artwork cards' 10 and 11 px lettering; Blog, Contact and Book carry three quarters
of their words at 14 px or less, which is small for reading pages.

### The website, second pass (same day)

Every heading and figure on the marketing site is now a role: `type-site-title`, `-heading`, `-sub`, `-card`, `-figure`
(36: a price or a card's one number), `-stat` (24, 30 from 768 px: a step number) and `-hero`. The gate rule
`site-display-size` fails on a typed `text-2xl` or larger in `sections/` or `(site)`; it starts with no debt.

Measured on the real pages (18 pages, local build, 375 and 1280): h1 30 / 36 on every page (the homepage and Season
Pass keep their small keyword h1), h2 24 / 30 with the closing strip at 30 / 36, card titles 18 / 20, the biggest
figure 36 on a phone, the hero tagline 56 on a laptop. No page scrolls sideways.

Still typed by hand: the small sizes (`text-sm`, `text-xs`, `text-base`, `text-lg`; about 180 uses). They are already
on the ladder; they are not yet roles.

## 8. Component library audit (Dec 27 2026)

Main already had a visual audit on Dec 26 2026 (one corner on every button size, Input at least 44 high on a phone)
and gate rules with debt lists that only shrink: `customer-raw-size` (138 in 36 files), `corners` (76 in 49 files),
`text-px` (7 in 3 files). This pass adds:

| Finding | Fixed now | Left |
|---|---|---|
| Button, Input and Select typed their own heights | All three read the control tokens (`h-(--control)` and the rest) | |
| Select was 36 high beside a 40 Input | Select is 40 | |
| Hover card had a 6 px corner | 8, like popover and dialog | |
| A submenu and the chart tooltip had heavier shadows than a menu | Menu level (`shadow-md`) | |
| Shadows otherwise: card sm, menu md, dialog and sheet lg | Already consistent | |
| Button has 14 sizes | | Bring to about five; several exist only to be 44 px on a phone |
| About 100 raw `<button>` and 150 hand-typed `min-h-11` in screens | | Replace with Button and the control tokens; add a gate rule |
| The 76 allowed odd corners and 138 allowed raw sizes | | Pay the debt lists down, area by area |
| Badge and tabs use a 6 px corner | | On the corners debt list |
