# Project basics: file map, component patterns, design tokens, skills

Moved out of `CLAUDE.md` on Jan 1 2027, word for word, in the order they were written. Each note carries its date: when two disagree, the newer one is the rule, and the code is the truth over both.

---

## File Structure
```
src/
  app/                          # Next.js App Router; shared files stay here, pages live in route groups
    (site)/                     # The marketing site, every page below lives in here
      layout.tsx                # Its root layout (metadata, schema, GA4, conversion tracking)
      page.tsx                  # Homepage
    (admin)/ (checkout)/ (account)/ (booking)/  # App route groups, each with its own root layout on app.css
    sitemap.ts                  # Dynamic sitemap (static pages + cities + blog + smart-controllers)
    globals.css                 # Tailwind base + custom properties
    services/                   # /services + /services/[city] (6 cities)
    sprinkler-installation/     # Installation landing page (highest-ticket service)
    sprinkler-blowout/          # Winterization landing page (seasonal, peaks October)
    pricing/                    # /pricing
    smart-controllers/          # Rachio funnel: hub + /[city] + /water-savings-calculator
    water-rebates/              # Per-city utility rebate pages
    water-efficiency/           # Water efficiency upgrades
    blog/                       # 15 blog posts
    about/, contact/, book/     # Standard
    api/contact/                # Contact form POST handler
    (admin)/admin/_screens/     # Admin dashboard screens (Home, Schedule, Jobs, Customers, Reports, Settings; the visit grid is the Schedule's List view) as Storybook stories; served live by the pages in (admin)/admin/(shell)/ (page per section, layout = AdminShell, actions.ts = every manager action through callApi; a tech gets readOnly)
    (checkout)/season-pass/checkout/_screens/  # LEGACY since Dec 1 2026 (the booking form's pass path replaced it; stories hidden, code kept): seven-step Season Pass checkout (CheckoutFlow): address type-ahead, zones, July add-on, your days (three open days per visit from `schedule.offerDays`, first selected), contact, card, done; five steps for a renewal (`?renew=<passId>`)
    (account)/account/pass/                    # Customer pass page: page.tsx (guarded, reads through the API), actions.ts, pass-from-api.ts; _screens/ holds PassPageScreen
  lib/nav.ts                    # ONE source of truth for navigation: SERVICE_GROUPS, CITY_LINKS, PRIMARY_LINKS, getSeasonalPromo()
  lib/season-pass.ts            # Season Pass per-zone pricing (must match /pricing + /pricing.md)
  components/
    ui/                         # Small primitives (shadcn/Radix based; add new ones with `npx shadcn@latest add`)
    sections/                   # Page sections (Hero, ServicesOverview, StatsStrip, …)
    ConversionTracking.tsx      # GA4 click delegation for tel: + /book + form events
    blocks/                     # Composed app pieces (StatTile, SeasonLine, PassCard, DataGrid, SidePanel, AdminShell, AddressSearch, TimingChoice, and the admin recipe: RecordPanel, RecordFooter, ConfirmDialog, SplitButton, SegmentedControl, StatusPill, MoneyCell, FormRow, SectionHeading, …), each with a story; never imported by marketing
  api/                          # The open API: core/ (handler shape, ctx, callApi, route wrapper, idempotency, pagination), v1/<resource>/ (schemas, handlers, tests; registry in v1/index.ts), openapi.ts, mcp.ts. Every screen and agent calls handlers through callApi; marketing never imports it
  lib/admin/api-ctx.ts          # ctxFromSession() for pages and actions, ctxForJob(org) for queue handlers and crons
  lib/places/                   # Address type-ahead: PlaceProvider, serviceability (six towns by name, then zip), the fixture provider; Google Places when wired
  lib/email-check.ts            # Email shape check + the common-domain slip suggestion
  lib/
    seo.ts                      # JSON-LD helpers + siteConfig + sameAs profiles
    blog.ts                     # BLOG_POSTS data
    city-data.ts                # CITY_DATA for /services/[city]
    rachio-data.ts              # CITY_RACHIO + RACHIO_PRICING + estimateNetCost
    rebate-data.ts              # CITIES rebate program data
    reviews.ts                  # REVIEWS — real Google reviews used in schema + Testimonials
    seo.ts                      # All schema generators
    admin/                      # App data layer: screen-facing types, Jobber-shaped fixtures, getAdminData(), metrics, format helpers

scripts/design-gate/            # The design gate's rules (colours, stories, imports, marketing CSS, file size); run by npm run check:design
.storybook/                     # Storybook (nextjs-vite): brand fonts, the four viewports, axe violations as errors

public/
  robots.txt                    # Explicit AI bot allow list
  images/                       # Site images
```

---

## Library-First Rule (READ THIS FIRST)

Before creating ANY new component or page section, look in this order and use what exists:

1. **`src/components/sections/`**: Trailhead's shared page sections (SectionHeader, FaqList, DefinitionList, ServicePriceCard, StatsStrip, HowItWorks, CompatibleBrands, PageBanner, CTAStrip, SplitSection, CheckList, StepList and the rest; the table "Trailhead's own shared sections" below lists them).
2. **`src/components/blocks/`**: composed app pieces (StatTile, PassCard, DataGrid, SidePanel, AdminShell, DayCalendar, RecordPanel, SettingsList and the rest), each with a story; never imported by marketing.
3. **`src/components/ui/`**: the primitive layer, shadcn/Radix based and wired to Trailhead's tokens (badge, button, card, carousel, checkbox, command, dialog, dropdown-menu, input, select, textarea and so on; `ls` it).
4. **A new primitive:** `npx shadcn@latest add <name>` (it writes to `src/components/ui/` with the `@/lib/utils` import), then adapt the styling to Trailhead's tokens (`bg-primary`, `text-foreground`, `border-border`, `bg-cream`) and run `npx tsc --noEmit`.
5. **A new section:** build a Trailhead-native one in `src/components/sections/<Name>.tsx` with our tokens, the `bg-cream section-padding-y` wrapper pattern, primitives from `@/components/ui/...` and `SectionHeader` for the tagline, title and description block. Only build from scratch when nothing above fits, and follow the existing patterns.

The Appy.AI reference libraries (`ui/` and `pro-blocks/`) are not part of this repository (they are in `.gitignore`); nothing here may import from them. If you need an Appy.AI pattern, ask Hannah for it, do not recreate those folders.

### Component patterns to follow
1. **Radix UI + Tailwind + CVA**: components wrap Radix primitives, style with Tailwind and manage variants with `class-variance-authority`.
2. **`cn()`** from `@/lib/utils` for every class merge, never string concatenation.
3. **Props pattern**: extend native HTML props plus CVA `VariantProps`; support `asChild` through Radix Slot where it fits.
4. **Compound components**: Card = Card + CardHeader + CardTitle + CardContent + CardFooter.
5. **`data-slot` attributes** on primitives for identification.
6. **Semantic colour tokens** (`bg-card`, `text-foreground`, `border-border`), never hardcoded hex.
7. **Accessibility** is in the component: ARIA attributes, keyboard navigation, focus rings (Radix gives most of it).

## Coding Rules
- Prefer server components by default; add `"use client"` only when needed
- Keep components small and flat — no deep nesting
- Use semantic HTML (`<section>`, `<nav>`, `<main>`, `<footer>`)
- Images: use `next/image` with proper `alt` text
- No unnecessary abstractions — this is a simple marketing site
- Mobile-first responsive design
- **Always use `cn()` for class merging** — never string concatenation
- **Always use semantic color tokens** — never hardcode hex in components
- **Check `src/components/sections`, `blocks` and `ui` before building** — reuse and adapt existing patterns, don't start from scratch

## Design Tokens

### Brand Colors (from logo)
| Token | Hex | Usage |
|-------|-----|-------|
| `--primary` | `#D97706` | Orange — CTAs, accents, highlights (from logo sun/subtext) |
| `--primary-dark` | `#B45309` | Resting background of the primary button (Nov 12 2026, WCAG AA); hover for other orange elements |
| `--primary-deep` | `#92400E` | Hover for buttons resting on primary-dark |
| `--primary-light` | `#F59E0B` | Light accent variant |
| `--navy` | `#1E293B` | Dark slate: headers, hero backgrounds, the rail (the Slate theme, Dec 27 2026) |
| `--navy-light` | `#334155` | Lighter slate for secondary text |
| `--charcoal` | `#0F172A` | Darkest shade: footer, body ink |
| `--white` | `#FFFFFF` | Backgrounds, text on dark |
| `--cream` | `#F8FAFC` | Off-white section backgrounds |
| `--stone` | `#F1F5F9` | Subtle background alternation |
| `--border` | `#E2E8F0` | Borders, dividers |
| `--muted-ink` | `#64748B` | A grey mark (a done visit's edge, an off switch); `--muted` is a quiet surface (= stone), as in shadcn; grey text is `text-muted-foreground` |
| `--success` | `#16A34A` | Green accents (lawn health, check marks) |

App surfaces (admin dashboard, Season Pass checkout, customer pass page) follow `docs/DESIGN.md`.

**Where a value lives (Dec 27 2026, `docs/plans/2026-12-27-design-tokens-research.md`).** `src/app/tokens.css` has two layers: the THEME (plain variables under `:root`, shadcn's and tweakcn's names plus ours, each value typed once; a name that equals another points at it with `var()` in the `:root, [data-theme]` block) and the MAP (`@theme inline`, which only hands the theme to Tailwind and holds no value). To change a colour or the corner size, change the theme layer, never the map and never a component. **The theme is Slate with Outfit over Inter (Hannah, Dec 27 2026: "I like a slate outfit. It's the best, and I locked that one in"; she hates green, never propose it).** Colours that cannot read the tokens are copied in `src/lib/field/tokens.ts`, `src/emails/layout.ts`, `src/app/manifest.ts` and `src/lib/messaging/pass-image.tsx`: change them with the theme. `src/app/themes.test.ts` fails when the map holds a value, a hex is typed twice, or the theme drops below the contrast floors. **Type sizes came down a step the same day ("our font sizing is too big"):** the sizes are in that doc, section 7; do not raise a heading size without her. **Everything is a token (Hannah, Dec 27 2026: "I want everything to be tokenized. Fonts, sizing, everything."):** colour, the two fonts, the type ladder and the type roles, weights, letter spacing, the one `--radius`, five shadows, the one `--spacing` with the section padding and gutter, the control heights (`h-(--control)`, `-sm`, `-compact`, `-touch`, `-lg`, `-xl`; Button, Input, the native `SelectField`, Command, Sheet, Table and Tabs read them; a touch target is `min-h-(--control-touch)`, never `min-h-11`) (Button has five sizes and no more, `sm`, `default`, `lg`, `xl`, `icon`; 44 on a phone or a touch screen is the one `app-btn` rule in `app.css`, never a size or a typed `min-h-11`; a hand-made `<button>` fails the gate, rule `raw-button`) and motion all live in layer 1 of `tokens.css`, under Tailwind's and tweakcn's own names where one exists; `base.css` holds rules and no values. A new value goes into `tokens.css` first, never into a component or `base.css`, and gets a group on **Design system / Foundations** (Storybook; it reads `tokens.css` and draws every token, and its story test fails on a token with no group). Screens that still type a raw size, height or shadow are debt listed in that doc's section 5; moving them changes how they look, so each stage is shown to her first.

### Typography
- **Headings**: Outfit (`font-display`); **body**: Inter (the Slate theme, Hannah's pick Dec 27 2026). Both through `next/font` in `src/lib/fonts.ts`
- **Marketing sizes**: headings by role: `type-site-title` (a page banner's h1, the closing strip), `type-site-heading` (every section h2, through `SectionHeader`), `type-site-lead`, `type-site-hero`; the ladder's top three steps are 40, 48, 56. Smaller text still uses `text-sm` to `text-xl`
- **Customer screens** (booking form, account, pay, quote, Season Pass checkout) set type by ROLE, never by size: `type-title` (30), `type-heading` (20, a section label), `type-option` (18), `type-body`, `type-item` and `type-value` (a line item's name and value), `type-label`, `type-meta`, `type-caption`, `type-figure` (the one total). They live at the top of `src/app/base.css`; the table is in `docs/DESIGN.md` "The customer type scale". A heading is never smaller than what is under it; every list of money is the `PriceLines` block (name regular at the left, value heavier at the right, tabular, one baseline) with `PriceTotal` for the total (Hannah, Nov 25 2026)
- Keep it simple — no more than 2 font weights on a page

### Spacing & Layout
- Base spacing: Tailwind defaults (4px grid)
- Max content width: `max-w-7xl` (1280px)
- Section padding: `py-16 md:py-24` (consistent vertical rhythm)
- Border radius: `rounded-lg` (8px) for cards, photos AND buttons (Hannah chose slightly rounded corners over pills, Nov 5 2026); `rounded-full` only for icon circles and chips like `SeasonalPill`

### Logo Files
The site serves its logos from `public/images` (the header uses `logo-horizontal-trim.png`). The root `Assets/` folder of source originals (logos, Ryan's family photos, stock) was removed from git on Dec 7 2026 and is kept in `~/Documents/Trailhead archive 2026-12-07/Assets-originals/`.

## Tone & Content Guidelines
- Professional but not corporate — approachable expert
- Short, clear sentences. No jargon.
- Focus on trust signals: experience, reliability, local
- CTAs: "Get a Free Quote", "Schedule Service", "Call Now"

## Skills & Plugins

### `/frontend-design` — Distinctive UI Generation (installed)

Invoke with `/frontend-design` when building any page, component, or interface. This skill enforces high design quality and avoids generic AI aesthetics.

**When to use**: Building new pages, components, sections, or any visual interface work.

**What it does**:
- Forces a bold aesthetic direction before coding (not generic templates)
- Prioritizes distinctive typography, strong color use, meaningful motion, and spatial composition
- Produces production-grade, working code — not mockups
- Avoids AI slop: no Inter/Roboto defaults, no purple-gradient-on-white, no cookie-cutter layouts

**Design rules it enforces**:
1. Pick a clear aesthetic tone before writing code (for this project: professional, grounded, trustworthy — earthy outdoor feel matching the Trailhead brand)
2. Use distinctive font pairings, not system defaults
3. Dominant brand colors (navy + orange) with sharp accents — not timid even palettes
4. Meaningful animations at key moments (page load staggered reveals, hover states)
5. Atmospheric backgrounds and textures — not flat solid colors everywhere
6. Asymmetric layouts, generous negative space, grid-breaking where appropriate

**RULE**: When building any new page or section, invoke `/frontend-design` to get the design thinking phase right before jumping into code.

### Superpowers — Structured Development Workflow (needs install)

**Install with**:
```
/plugin marketplace add obra/superpowers-marketplace
/plugin install superpowers@superpowers-marketplace
```

Provides 14 composable skills for structured software development:

| Skill | What it does |
|-------|-------------|
| `brainstorming` | Socratic design refinement before coding |
| `writing-plans` | Detailed task-based implementation plans |
| `executing-plans` | Step-by-step plan execution |
| `test-driven-development` | RED-GREEN-REFACTOR TDD workflow |
| `systematic-debugging` | 4-phase debugging methodology |
| `subagent-driven-development` | Parallel agent execution for larger tasks |
| `dispatching-parallel-agents` | Coordinating multiple subagents |
| `requesting-code-review` | Automated code review process |
| `receiving-code-review` | Acting on review feedback |
| `finishing-a-development-branch` | Clean branch completion workflow |
| `using-git-worktrees` | Isolated branch development |
| `verification-before-completion` | Verify before claiming done |
| `using-superpowers` | Meta: how to use the framework |
| `writing-skills` | Author new custom skills |

**When to use**: Any non-trivial development task. Superpowers enforces a "think before you code" workflow — brainstorm, plan, then execute with TDD and code review.

**RULE**: For features that touch multiple files or involve new page builds, use the superpowers planning + execution flow rather than ad-hoc coding.

---
