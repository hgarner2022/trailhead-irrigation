# The marketing site: pages, navigation, copy rules, shared sections

Moved out of `CLAUDE.md` on Jan 1 2027, word for word, in the order they were written. Each note carries its date: when two disagree, the newer one is the rule, and the code is the truth over both.

---

## Pages (Live)

| Route | Purpose |
|---|---|
| `/` | Homepage (Nov 2026 redesign) — Hero (tagline + keyword H1, two doors) → TrustStrip → ProblemTiles (6 clickable cards in Hannah's order, no prices, no button text) → InstallationBand (navy) → SeasonPassSection → OwnerSection → Testimonials (9, carousel) → ServiceAreaSection → HomeFAQ → CTAStrip. Every section has one job the others don't (see the comment in `page.tsx`); don't add one without a reason |
| `/services` | Service overview + HowItWorks process + service detail blocks + city links + FAQ |
| `/services/[city]` | Six city pages (erie, longmont, louisville, lafayette, firestone, broomfield), ONE template, every city fully filled, laid out on the Nov 4 2026 research pass (NN/g: one text axis, lists not cards for six like items, one navy band per page, stats only for counted numbers): `PageBanner` (the SAME navy banner as the pricing page: H1 "Sprinkler service in {City}, Colorado" in sentence case (title case with an ampersand read as an SEO string), one short line under it, then the `SeasonalPill` chip (Hannah asked for "book your blowouts now" back); no eyebrow, no button; Hannah found the five-line banner hard to read, Nov 4 2026) → `CityLocalSign` (white; heading, summary, provider and checked-on date LEFT, the rules as `DefinitionList variant="plain"` with icons RIGHT, no card chrome, no big-number block) → `CityNeighborhoods` (cream; the town photo LEFT (`guide.placeImage`, the only photo on the page), "Ryan on {City}" text RIGHT, neighborhood chips; Hannah flipped it Nov 4 2026) → `CityServiceNotes` (white; heading LEFT, a left-aligned `SectionHeader` on top, then six whole-card-link CARDS in a full-width grid under it (1/2/3 columns, the homepage tile pattern: border and lift, no corner arrow (Hannah, Dec 30 2026); a drawn icon, name + one local line, no photos; `ServiceLinkCard`) so it is obvious they are clickable, every row links to the service page) → Testimonials (cream; reviewers matched to Jobber job addresses in that town, general repair reviews when none) → FAQ (white) → CTAStrip (the page's only navy band). All content comes from `guide` in `src/lib/city-data.ts`; a new city gets the whole template by filling that object. Never write "our shop is here" / "a short drive from our shop": customers do not care where the shop is (Hannah, Nov 4 2026). Headings and intro on the left, content on the right, except the Ryan block where the photo leads |
| `/sprinkler-installation` | Installation landing page on the SERVICE TEMPLATE: photo banner → answer-first opening ($3,000 to $6,000) with the "At a glance" panel (quote action to /contact, since installs are not booked online) → "Designed for your yard" photo + included list → clay soil and watering windows as plain text → terms → `ServiceAreaMap` → installation reviews → FAQ → CTA |
| `/sprinkler-repair` | Repair landing page on the SERVICE TEMPLATE: photo banner → answer-first opening ($145 visit, $145/hr for bigger work) with the "At a glance" panel → "What we fix most" as plain text (no cost ranges) → four visit steps beside a photo → `ServiceAreaMap` → repair reviews → FAQ → CTA. The Services dropdown's "Sprinkler Repair" points here; `/services` is the overview, reachable from the footer |
| `/spring-turn-on` | Spring turn-on landing page on the SERVICE TEMPLATE (`docs/SERVICE_PAGE_TEMPLATE.md`, approved Nov 4 2026): photo banner → answer-first opening with the "At a glance" panel ($145, per-zone, visit length, when, booking opens, Book Online) → five steps beside a photo → terms as plain text → `ServiceAreaMap` → reviews tagged `turn-on` → FAQ → CTA. Facts from the spring-startup blog post and /pricing |
| `/sprinkler-blowout` | Winterization landing page on the SERVICE TEMPLATE: photo banner (season-aware line) → answer-first opening ($95 up to 6 zones, +$10/zone; `blowoutPhase()` picks early Aug–Sep / peak Oct / late Nov / off wording for the H2 and the panel note, revalidates daily) with the "At a glance" panel → "What the $95 protects" beside a photo → terms → `ServiceAreaMap` → blowout reviews → FAQ → CTA. No freeze-repair dollar figures anywhere on the page (warm copy rule) |
| `/pricing` | Service pricing cards + comparison table + FAQ (à-la-carte; the Season Pass bundle lives at `/season-pass`) |
| `/season-pass` | Season Pass — the spring turn-on and the fall blowout (Hannah, Nov 12 2026: two visits by default; the July inspection is an ADD-ON chosen at checkout or later, never "three visits" in copy) billed per visit at standard per-zone rates (no discount as a business fact, but never lead copy with "no discount"; sell the day you pick when you reserve, the kept schedule and repair priority; never "reserved in July" or "about 150 blowouts", Nov 13 2026). Customers pick their spring and fall days at checkout (three open days per visit, first selected) and are texted two weeks before and the day before; Ryan sets only the days a customer could not pick. The pass carries on by itself; the account's pass page has no "Reserve next season" button or card (Hannah, Nov 26 2026). Retired Dec 16 2026: the renewal offer email, its signed link and the checkout's `?renew=<passId>` path are removed (next season's pass is made by `src/lib/pass/server/carry-on.ts`, nothing is sent); an old `?renew=` link opens the ordinary checkout and a stored `renewal` message row is skipped as `retired`. Reached from /pricing and the homepage, not the nav. Zone selector (`SeasonPassCalculator`), static price table, Service+Offer schema, FAQ. Prices come from `src/lib/season-pass.ts`; CTA goes to `/contact` until Jobber has a bookable Season Pass service |
| `/smart-controllers` | Rachio sales funnel hub — value prop → comparison vs Hunter/Rain Bird → per-city rebate snapshot → CompatibleBrands → definitions → FAQ |
| `/smart-controllers/[city]` | 5 Rachio city pages with city-specific rebate context + price card variants (none / cash / unknown / free-install) |
| `/smart-controllers/water-savings-calculator` | Interactive lawn-size → gallons-saved + dollars-saved calculator (EPA WaterSense averages) |
| `/water-rebates` + `/water-rebates/[slug]` | Per-city utility rebate landing pages (drives the rebate funnel) |
| `/water-efficiency` | Water-efficient upgrade services |
| `/first-freeze-dates` | Resource page (footer only, Hannah Nov 6 2026): first frost and first hard freeze by year at the four NOAA stations nearest the six towns, computed from `src/lib/freeze-data.ts`, which `npm run freeze-dates` regenerates from NOAA GHCN-Daily. Nothing on the page is typed by hand; the medians, earliest, latest and the current partial year are all derived. Erie has no reporting station and is read as the Longmont/Boulder/Northglenn range. Run the script once a year after the first hard freeze. Linked from the blowout page, each city's rules block and llms.txt. Dataset + FAQ schema |
| `/blog` + `/blog/[slug]` | 19 long-form blog posts |
| `/about`, `/contact`, `/book` | Standard pages |

## SEO + Analytics Infrastructure

**Schema (`src/lib/seo.ts`):**
- `LocalBusiness` (with `aggregateRating` + `sameAs` to GBP / Yelp / Nextdoor)
- `Organization` (with full PostalAddress + `sameAs`)
- 4 individual `Service` entities (installation / repair / blowout / spring turn-on) with offers
- `Person` (Ryan) with `knowsAbout`, `workLocation`, credentials
- `Review` (real Google reviews from `src/lib/reviews.ts`)
- `FAQPage`, `BreadcrumbList`, `BlogPosting`

**Conversion tracking (`src/components/ConversionTracking.tsx`):**
- `phone_click` — any `tel:` link, anywhere
- `book_click` — any link to `/book` or `/book/...`
- `contact_form_submit` — fired from contact form's onSubmit (captures requested service)
- Mark these as conversions in GA4 → Admin → Events

**AI / agent visibility:**
- `/llms.txt` — full site overview, services, per-city rebate summary (route handler `src/app/llms.txt/route.ts`; the text is `src/lib/site/published-text.ts`, its price, phone and email lines written from Settings)
- `/pricing.md` — AI agent-parseable pricing (route handler `src/app/pricing.md/route.ts`, same way)
- `public/robots.txt` — explicit allow list for 17 AI crawlers (GPTBot, ClaudeBot, PerplexityBot, etc.)

**Verification:**
- Google Search Console verified via `verification.google` in `src/app/(site)/layout.tsx`
- GA4 measurement ID `G-QZJP9M6LNQ` loaded via `next/script` afterInteractive
- Vercel handles www → apex redirect at the edge — DO NOT add a `next.config.ts` redirect (caused a loop on first try)


## Navigation, type and the sticky bar (Nov 2026 redesign)

- **Nav data lives in `src/lib/nav.ts`.** Keep it simple: the header is Services ▾ (Hannah's fixed order and names, Nov 3 2026: Spring: Turn On and Tune Up · Sprinkler Repair · Fall: Blowout and Winterization · New System Installation · Smart Controllers · Water Efficiency and Drip · Lawn Aeration · Christmas Lights; the same six are the homepage tiles and the city page cards; no category headings; every entry links to that service's own page, never to /pricing; Water Rebates and the Season Pass are NOT services and live in `RESOURCE_LINKS`, rendered in the footer only) · Service Areas ▾ (six cities) · Pricing · About · Blog, then the phone number as plain text, and ONE filled button: Book Online. Nothing else goes in the bar (the account link, Sign in or Your account, lives in the footer's Company column, Hannah, Dec 7 2026); the seasonal promo lives in the hero chip. The footer renders every link flat, which is the crawlable copy — never trim the footer to "clean it up".
- **Dropdowns are hand-rolled** (hover + click open, Escape / focus-out / mouse-leave close) so the panel markup is always in the server HTML. The panel is compact and hangs from the bar under its own button, no gap (Hannah, Dec 31 2026; a full-width panel was tried and dropped for its empty space): 44px links, pointing at one fades the others to 60%, one menu open at a time; motion is the `.menu-surface` rules in `base.css` on the `--motion-menu*` tokens. Don't swap in Radix NavigationMenu without keeping the footer links.
- **Mobile:** logo and the hamburger; a full-screen sheet with the same groups; `StickyBar` carries Call + Book Online and is hidden on `/book`, `/contact`, `/aeration`.
- **Type:** Barlow Condensed (headings, via `font-display` / global `h1,h2,h3` rule) + Source Sans 3 (body), both self-hosted through `next/font` in `layout.tsx`. Opt a heading out with `font-sans` (the hero's keyword H1 does).
- **Hero rule (Nov 1, 2026):** the big display line is Hannah's "Less time in the yard. More time on the trail." (a `<p>`); the H1 (first in the DOM, `order-first` keeps the tagline visually on top so Google reads the H1 before the display line) is the search phrase ("Sprinkler repair, installation and fall blowouts in Erie, CO, serving the Northern Colorado Front Range."); one short proof line; Book Online (+ installation quote on desktop). "Go find your trail." lives on the closing strip (which opens with a `RidgeEdge` rising into the section above it, as its H2, with one plain sentence under it: "Pick a time online and we'll take it from there…", no numbers) and the footer, not the hero. The hero follows the season via `heroSeason()` in Hero.tsx (homepage revalidates daily): Mar–May spring turn-on H1 on the trail photo; Sep–Oct and Nov fall blowout H1s on `fall-blowout-yard-erie.jpg` (AI-generated Front Range yard Hannah supplied Nov 4 2026, 2000px; swap for a real Erie photo when one exists); every other month the repair + irrigation installation H1 on the trail photo. Title tag and meta description never rotate. Below `lg` (where `StickyBar` shows Call + Book Online) the hero has NO buttons and no chip: one Book Online on screen, never two. Desktop has no sticky bar and shows both hero buttons.
- **Consistency pass (Hannah, Nov 5 2026: "I want things consistent").** Every section h2 goes through `SectionHeader` (no hand-rolled h2s, no `Badge` used as an eyebrow: an eyebrow is `taglineAsEyebrow`); headings are sentence case; every check list is `CheckList`, every numbered list is `StepList`; cards and photos are `rounded-lg` (never xl/2xl), icon badges are circles; booking buttons say "Book Online" everywhere and phone links use `PHONE_TEL` from `nav.ts`; every interior page with a FAQ has `Testimonials` directly above it; section backgrounds alternate with no two alike in a row (check the chain when you insert a section; the FaqList `itemBg` is the opposite of its section). Run a page against this list before shipping it.
- **Photo beside text: always `SplitSection` (Hannah, Nov 5 2026).** Any section that puts a photo next to a block of text uses `<SplitSection image={{ src, alt }} imageSide="left"|"right">` with the text column as its children (eyebrow → heading → smaller text → list or button). On a phone the reader ALWAYS gets the eyebrow, the heading and the smaller text first and the photo after; the photo only moves beside the text at `lg`, and only there does `imageSide` matter. The text column is first in the DOM and nothing may flip that with `order-*` classes below `lg`. The homepage service tiles are the model: "Services" chip, then the H2, then the pictures. Hannah spotted the owner block and the "what happens on the visit" blocks showing the photo first on her phone, which is why this is a component and not a convention. Used by: OwnerSection, ServiceAreaSection, InstallationBand, CityNeighborhoods, the steps block on every service page, both About blocks, the Services overview and the Smart controllers opening. Bleed photos with no padding (the Christmas lights navy band) are the one exception and must still put the text first on a phone.
- **Hero tagline is two lines, the second in orange (Hannah, Nov 5 2026).** "Less time in the yard." in white, then "More time on the trail." in `text-primary-light`, each sentence a `block` span so the break never moves. Sized so each sentence stays on one line down to a 375px phone.
- **Reviews sit directly above the FAQ on every interior page** (Hannah, Nov 4 2026: "what customers say should be in the same place throughout the site"; the homepage keeps its own order). Order at the bottom of a page: …→ Testimonials → FAQ → CTAStrip.
- **One action per section.** No little "details →" text links scattered under sections; a section's card or one button is its action. Service cards (`ServiceLinkCard`) are whole-card links with a drawn icon, no arrow and no button text (Hannah, Dec 30 2026), each pointing at the page that explains the service (never straight at a form).
- **Warm and positive, always (Hannah, Nov 1, 2026).** No fear framing in headings or taglines: not "finds what winter broke", "what freeze damage costs", "missed your blowout?", "late is better than never". Say what the visit does for the yard. Facts about freeze repair costs can live in body copy and FAQs, stated plainly, never as the headline.
- **Copy rules (Nov 2026, from the copywriting + offers skills in `~/.claude/skills/`):** no fragment drumbeats ("On time. Fixed in one visit."), no "not X, it's Y" contrasts, no negation lists ("no fees, no surprises"), no em dashes, no "Yes!", no stock lines a competitor could run. Never lead the Season Pass with "no discount"; sell the reserved blowout date, kept schedule and repair priority, and state price parity once as reassurance. Never publish a number (days, steps, prices) that isn't on the service page or in Jobber.
- **Review count:** never hard-code it in copy (it changes weekly). "5.0 on Google" only. The `aggregateRating.reviewCount` in `seo.ts` states `settings.reviewCount` (read through `loadSiteFacts`, seed 39), the one place it lives, and must be re-verified against GBP when touched.
- **Photos:** `logo-horizontal-trim.png` (header; the untrimmed `logo-horizontal.png` has empty padding baked in and renders small), `trail-mountain-meadow.jpg` (hero), `rachio-3-controller.jpg` + `rachio-3-studio.jpg` (Rachio press kit product shots), `garden-lettuce-bed.jpg` (water efficiency tile), `welcome-to-colorado-sign.jpg` (service area), `sprinkler-spray-head-lawn.jpg`, `sprinkler-golden-hour.jpg`, `micro-spray-garden-bed.jpg`, `new-lawn-home.jpg`, `rachio-app-usage.png` (Rachio press kit; confirm dealer usage rights). City page town photos (Hannah's picks, Nov 4 2026, shown in the "Ryan on {City}" block): `erie-old-town-briggs-street.jpg`, `longmont-main-street-aerial.jpg`, `louisville-flatirons-fall.jpg`, `lafayette-town.jpg` (Waneka Lake), `firestone-fall-pond.jpg`, `broomfield-town.jpg`; `erie-aerial-fall-front-range.jpg` is in the repo but unused since the city banner went navy. Removed Dec 7 2026 as unreferenced (still in git history until the squash): `new-system-sprinklers-running.jpg`, `boulder-foothills-fence.jpg`, `mp-rotator-nozzle.jpg`, `garden-drip-rows.jpg`, `home-lawn-fall.jpg`, the old logo files, two alternate pass card art files. Still wanted: a real blowout photo, the dusk-rotors shot (WateringExplained), and Ryan with the boys on the park lawn (OwnerSection / hero candidate).

## Research notes

**Review evidence is not kept in git (Dec 7 2026).** Screenshots, press-through captures and raw page text from a review round are saved OUTSIDE the repo (the archive folder `~/Documents/Trailhead archive <date>/` or the session scratch folder), never under `docs/review/` (that path is in `.gitignore`). The README of a round is a decision record: if a rule from it matters, write the rule into this file, `docs/DESIGN.md` or `docs/DATA_MODEL.md`. Mentions of `docs/review/...` paths below point at the archived `review-screenshots.zip` of 2026-12-07.

`.local-data/research/2026-11-04-layout-ux-brief.md` — the layout research the city template is built on (NN/g, Baymard, Refactoring UI): one text axis, lists over cards for like items, one navy band per page, icons only when nameable in five seconds, stats only for counted numbers, 50–75 characters per line.

`.local-data/research/2026-11-01-trust-and-copy-best-practices.md` — what competitor sites and best-practice sources agree makes a home-service site trustworthy, what has been applied, and the facts still needed from Hannah/Ryan (year founded, written guarantee, response time, license number, brands, real job photos). Check copy decisions against it.

## Adding a new section — checklist

1. **Library check (REQUIRED)**:
   - Search `src/components/sections/` — does FaqList / DefinitionList / ServicePriceCard / SectionHeader / StatsStrip / HowItWorks / CompatibleBrands cover this?
   - Search `src/components/ui/` for the primitive (Card / Badge / Button / Input / Separator / etc.)
   - For new primitives: `npx shadcn@latest add <name>`
   - For new section patterns: look at the closest existing section in `src/components/sections/` and build the Trailhead-native version from it
2. **Tokens**: All colors via semantic tokens (`bg-cream`, `text-navy`, `bg-primary/10`, `text-foreground`). NEVER hardcode hex.
3. **Spacing**: Use `section-padding-y` and `container-padding-x` for consistent rhythm.
4. **Background rhythm**: Alternate `bg-background` ↔ `bg-cream` between sections; `bg-navy` for high-impact breaks. Never two same-bg sections back-to-back.
5. **Accessibility**: `aria-labelledby` linking to the heading id; semantic HTML.
6. **Conversion**: If adding CTAs, use `/book` or `tel:9706927270` — they get auto-tracked by ConversionTracking.

## After publishing anything — REQUIRED

Hannah is not going to remember this, so **Claude must do it without being
asked.** Any time a page or blog post is added or its content meaningfully
changes, after the push to `main`:

```bash
npm run indexnow -- https://www.trailheadirrigation.com/<the-changed-path>
# or, after a batch of changes:
npm run indexnow -- --all
```

Wait for Vercel to finish deploying first. The script fetches the live sitemap
and verifies the key file is reachable, and it will exit with a clear error if
the deploy hasn't landed yet.

**Why:** IndexNow pushes URLs straight to Bing instead of waiting to be
crawled, and Bing's index is what ChatGPT search draws from. Bing indexed
`/sprinkler-blowout` the same day it shipped while Google still hadn't crawled
it, so Bing is the fast channel for this site. Google does NOT participate in
IndexNow, so this never helps Google indexing — request that manually in
Search Console instead.

Key file lives at `public/05d949ddf67b40018751a4ab76c96010.txt` and must stay
publicly fetchable. It is domain-ownership proof, not a secret.

## Trailhead's own shared sections (`src/components/sections/`)

Always use these instead of building from scratch:

| Component | Use for |
|---|---|
| `<SectionHeader tagline taglineAsEyebrow title description align tone />` | THE section heading, on every section h2 site-wide (Nov 5 2026 consistency pass): eyebrow → h2 (3xl/4xl) → description. `tone="dark"` on navy. The only h2s that bypass it are the hero tagline and "Go find your trail." (which sits at page-title size, 4xl/5xl, Hannah's pick Nov 5 2026) |
| `<FaqList faqs={...} itemBg="cream" />` | Any FAQ accordion. Native `<details>`, zero JS. |
| `<DefinitionList items={...} columns={2} variant="card"\|"plain" />` | Semantic `<dl>`/`<dt>`/`<dd>` "What is X?" blocks (highly extractable by AI Overviews). `plain` drops the card chrome and shows an optional `icon` per item in a cream circle (city watering rules use it) |
| `<ServicePriceCard title icon price priceUnit perZoneNote features footnote />` | Service tier card with price, features, CTA |
| `<StatsStrip />` | The credibility-stats row (homepage only) |
| `<HowItWorks />` | "What to expect" 4-step process (services page) |
| `<CompatibleBrands />` | "Compatible with: brand · brand · brand" strip |
| `<PageBanner title description backgroundImage />` | Top banner on every interior page |
| `<CTAStrip />` | Bottom CTA on every page |
| `<ServiceAreaMap title description bg current? />` | Drawn map of the six towns, every dot a link. On `/spring-turn-on` in place of the city button row; roll to other service pages once Hannah has seen it there |
| `<CityLocalSign />` · `<CityServiceNotes />` · `<CityNeighborhoods />` | City page sections (Nov 2026 field-guide template), driven by `CityData.guide` |
| `<Hero />` · `<TrustStrip />` · `<ProblemTiles />` · `<InstallationBand />` · `<SeasonPassSection />` · `<OwnerSection />` · `<ServiceAreaSection />` · `<HomeFAQ />` · `<Testimonials />` | Homepage-specific sections (Nov 2026 redesign) |
| `<RidgeEdge to="navy" />` | Mountains along the top of the closing strip: one navy silhouette, four peaks across a laptop screen (steep upper faces, gentle feet, two tall sharp summits), and the badge's own sun (half dome on a short flat horizon, five long thick rays) on the right. A CSS mask over the colour of the section below, overlapping the previous section's bottom padding. Hannah's rules, Nov 4 2026: simple and calm (a busy two-layer ridge made her dizzy; a zigzag, the literal Front Range, trees and snow caps were all rejected), the sun is the logo's sun and must sit on the horizon, and it lives ONLY at the top of the closing strip. The sun is positioned from the tile geometry (see the comment in the file) so it stays on its horizon at any width; on phones the tile slides left so the horizon lands near the right edge. Always a sibling between the two sections, never the first child of the one below (its negative margin would collapse and the background would paint over the mountains) |
| `<CheckList items size="default"\|"sm" />` | The only check list: green CheckCircle2 beside each line. `sm` inside cards |
| `<StepList steps />` | The only numbered list: big orange display number, bold title, one paragraph. Service pages' "what happens on the visit" |
| `<SplitSection image imageSide aspect align>` | The only way to put a photo beside text. Text column (children) first in the DOM; photo under it on a phone, beside it from `lg` |
| `<SeasonalPill />` | Client chip resolving the month's promo (`getSeasonalPromo`); used in the hero and the mobile menu, never in the header bar |
| `<SeasonPassCalculator />` | Client card with the zone-count selector; used on `/` and `/season-pass` |
| `<StickyBar />` | Phone-only fixed Call + Book Online bar, rendered in the root layout; hidden on `/book`, `/contact`, `/aeration` so it never covers a form |

## Known cleanup opportunities (audit findings)

These don't break anything but should be addressed in a future refactor pass:

- **9 pages use native `<details>` for FAQs** instead of an accordion primitive. Native `<details>` is zero-JS and accessible by default, so this is partially intentional, but the markup is duplicated 9 times — could be extracted into a shared `<FaqList faqs={...}/>` section component for consistency.
- **`<dl>` / `<dt>` / `<dd>` pattern** in `/services` "Sprinkler Services Explained" is hand-rolled. If we add more definition lists, lift it into a `<DefinitionList>` section component.
- **Three near-identical price card patterns** in `/pricing` (Spring Turn-On / Inspection / Winterization) — already use `Card`, but the inner structure could be a `<ServicePriceCard>` to make adding a 4th service trivial.
- **No shared `<SectionHeader>` component** — the "tagline → title → description" stacked block appears in 6+ places with copy-pasted markup. Lift into one section component (done since: `SectionHeader`).

## Service pages, Dec 15 2026 round (Hannah)

- **Nav:** `SERVICES` in `src/lib/nav.ts` is Spring: Turn On and Tune Up · Summer: Inspection and Tune Up (`/sprinkler-tune-up`, new) · Sprinkler Repair · Fall: Blowout and Winterization · New System Installation · Smart Controllers · Water Efficiency and Drip. Lawn Aeration and Christmas Lights are OUT of the header, the footer and the seasonal chip; their pages stay up, linked from nowhere in the nav. The Dec to March chip is "Book your Season Pass now".
- **At a glance panel:** the price, the per-zone price, what is included, how repairs or extras are priced, the one button. NO timing rows ("When", "Booking opens", "How late", season, visit length) and NO "Prices and details checked <date>" line, on any page.
- **Never state what a visit includes unless Hannah or Ryan said it.** The blowout page, the pricing card and pricing.md no longer say drip zones or the backflow are cleared on every blowout (Hannah does not know that). No install or visit length is published for a Rachio install or a repair. When a fact is not known, ask; do not derive it.
- **Repair** is the /pricing repair block word for word: the visit covers the diagnosis, small fixes where we can, bigger repairs quoted first at the hourly rate plus parts, the five common repairs, the PVC note.
- **`/water-efficiency`** is a quote page ("Request a quote" to `/contact`) for drip and the other upgrades, with no smart controller block; `/smart-controllers`, `/sprinkler-tune-up` and `/services` (one list of every service from `SERVICES`, a line and a price each) are on the template. Drip figures are sourced: CSU Extension 4.702 (over 90 percent efficient, sprinklers 50 to 70) and EPA WaterSense Microirrigation (20 to 50 percent less water); no combined-upgrades figure.
- **About** is Ryan's real story (Hannah's words): started in irrigation as a kid working with his dad, loves taking care of people's yards and giving families their time back, three boys, the family hikes, bikes and skis, wants to leave something for his boys and do good in the community. No "20-minute fix", no "serving six cities" section. The homepage trust strip lists the six cities by name, no drive time.
- **Louisville (researched Dec 15 2026, resourcecentral.org and louisvilleco.gov):** no city cash rebate; Resource Central has offered free Rachio installs to eligible Louisville water customers, limited each season (2026 applications closed Aug 21). `rachio-data.ts` keeps `rebateType: "none"` with `freeInstallProgram: true` and says exactly that; never list Louisville among the cities that pay a rebate.
- **Savings claims are sourced or absent.** Smart controllers: only the EPA WaterSense line ("can save an average home up to 15,000 gallons of water a year"); no "20 to 30 percent", no payback seasons. Rotary nozzles: no percentage (Hunter's own "up to 30 percent" is the only figure found). The water savings calculator is an estimate and keeps its own assumptions.
- **Say what the customer gets, never what is left out (Hannah, Dec 15 2026: "this is marketing").** No "Repairs not included", "not part of the visit" or similar on any page, card or panel. Write the positive fact instead: "A priced list of anything that needs fixing", "Any repair gets a price before we leave".
- **How we talk about repairs and next steps (Hannah, Dec 16 2026: "nobody talks like this").** Never "priced list", "you decide", "you see the number", "your call". The frame is: it is a diagnosis; we go through the system, assess it, walk you through what we found and help you plan what's next. A price is mentioned plainly ("quoted before we start", "a price before we leave"), never as the headline of the sentence.
- **At a glance panels carry only what helps a buyer:** the price, the per-zone price and what you get. No repairs row on the turn-on or tune-up panels (Hannah, Dec 16 2026: "if it's not helpful, remove it").
- **Page headings say Northern Colorado, search titles say Erie (Hannah, Dec 16 2026).** The on-page banner H1 of every service page and /services ends "in Northern Colorado"; the metadata `title` keeps "in Erie, CO" (where the business ranks). The six city pages carry each town. Watch Search Console for Erie queries for a few weeks after this change.
- **Sprinkler repair is $145 an hour, plus parts (Hannah, Dec 16 2026): never "$145 a visit".** The repair page leads with the diagnosis ("We come out and diagnose it"), not the price; the price appears once, in the panel. Everywhere else: "Sprinkler repair is $145 an hour, plus parts. We come out, diagnose the problem and take care of small fixes where we can. If there's more going on, we walk you through what we found before we start." The steps on the repair page are confirmed correct.
- **"Good to know" sections on service pages use the bordered card `DefinitionList` (Hannah, Dec 16 2026: the plain list "lost its design").** `variant="card"` with `itemBg` opposite the section background; the plain variant stays only where items carry icons (city watering rules) and on /first-freeze-dates.
- **The at-a-glance card is `AtAGlance` (`src/components/sections/AtAGlance.tsx`), on every service page (Hannah, Dec 16 2026).** Always positive, only what would make someone press the button: the price or "Quoted / for your yard", a short check list of what you get, the two trust facts ("5.0 on Google", "Licensed and insured"), the one button. No label and value rows, no "who installs it", no "what sets the price". Never hand-build this card on a page.
- **Do not lean on price.** Installation is "Quoted for your yard": the $3,000 to $6,000 range is NOT in the heading, the opening or the card (Hannah does not know what most installs cost); it survives only in the cost FAQ and meta until she says otherwise. Service openings lead with what we do for the yard.
- **Trailhead does not do backflow testing** (Hannah, Dec 15 2026). No page, FAQ, schema, keyword, blog CTA or `llms.txt` line may offer it; saying a town requires a certified tester is fine.

## Adding a new service page

`npm run new-service -- <slug> "<Service name>"` writes a draft `page.tsx` built from the shared components (PageBanner → answer-first overview with side card → steps beside a photo → DefinitionList → city links → FaqList → Testimonials → CTAStrip) with every line marked TODO. `docs/SERVICE_PAGE_TEMPLATE.md` is the spec: the sections, the facts to collect first, the copy rules, and where to register the page. `/spring-turn-on` is the exemplar (approved Nov 4 2026): PHOTO banner, answer-first opening with a full-column cream "At a glance" panel beside it (price in display face, facts dl, Book Online on desktop; a photo and a small floating card there were both rejected), five steps beside a second photo, reviews tagged `turn-on`, terms as plain text (no boxes), the drawn `ServiceAreaMap`, FAQ, CTA. Service pages keep their photo banner (Hannah reverted a navy-banner version: "I liked the image"). Repair, blowout and installation moved onto it Nov 4 2026 (Hannah: "lock in that template, then do the others").

## Adding a new city page

`npm run new-city -- <slug> "<Name>" "<County>"` writes a draft `CITY_DATA` entry with every field marked TODO to `.local-data/city-drafts/`. `docs/CITY_PAGE_TEMPLATE.md` is the spec: what each section reads, what to collect, the copy rules, and the after-ship steps. Never ship a city half-filled.

## Adding a new city to the Rachio funnel

Edit `src/lib/rachio-data.ts` → `CITY_RACHIO` array → add a new entry. The city page generates statically; sitemap auto-includes it. Verify the rebate amount is sourced from the city's published page before shipping (no fabrication — see `/smart-controllers/[city]` disclaimer).
