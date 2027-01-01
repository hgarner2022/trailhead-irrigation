# Trailhead Lawn & Irrigation LLC

The marketing website for Trailhead Lawn & Irrigation (sprinkler service in Northern Colorado), and the app behind it: the office admin (`/admin`), the customer's account (`/account`), the booking form (`/booking`), the pay, quote and unsubscribe pages, and an open API. It should feel professional, trustworthy and grounded.

**Stack:** Next.js (App Router), TypeScript, Tailwind CSS v4, shadcn/Radix, Drizzle on Neon Postgres, Stripe, Twilio, Resend, Vercel. Storybook is the catalog and the approval surface.

## How this file works

This file holds the RULES. How each part of the system works is in `docs/notes/`, one file per area. **Before changing an area, read its note** (each opens with a list of what is in it):

| Working on | Read |
|---|---|
| A marketing page, the nav, site copy, shared sections, a new service or city page | `docs/notes/marketing-site.md` |
| File map, component patterns, the token table, installed skills | `docs/notes/project-basics.md` |
| Jobs, visits, lines, customers, properties, events, visit states | `docs/notes/data-model-and-jobs.md` |
| Payments, invoices, the pay page, prices, reports | `docs/notes/money-and-reports.md` |
| Texts, emails, the Messages screen, delivery, short links | `docs/notes/messages-texts-and-emails.md` |
| The booking form, the Season Pass, season dates, Preferences, booking buttons, the public endpoint | `docs/notes/booking-and-season-pass.md` |
| The Schedule, the offer rule, Find a time, Move, Unscheduled, time off, Mapbox, Jev | `docs/notes/schedule.md` |
| The admin recipe, navigation, Home, Settings, Customers, roles, the phone app | `docs/notes/admin-screens.md` |
| Requests, quotes, deposits, photos, the visit checklist, "What we did" | `docs/notes/requests-quotes-photos-checklist.md` |
| The customer's account, visit page, pass page | `docs/notes/customer-account.md` |
| Company details, service area, what the site reads from Settings | `docs/notes/settings-data.md` |
| Checks, crons, Sentry, practice mode, end to end | `docs/notes/operations.md` |

The standing references: `docs/DATA_MODEL.md` (every field), `docs/DESIGN.md` (the design contract), `docs/UX_WRITING.md` (the words; it wins over any older note), `docs/ROLES.md`, `docs/database.md`, `docs/CHECKS.md`, `docs/CRONS.md`, `docs/MAPBOX.md`, `docs/JEV.md`, `docs/PRACTICE_MODE.md`, `docs/ERROR_REPORTING.md`, `docs/SERVICE_PAGE_TEMPLATE.md`, `docs/CITY_PAGE_TEMPLATE.md`. Research and decisions are dated files in `docs/plans/`.

**Keeping it this way.** When a feature ships, its note goes in the matching `docs/notes/` file (dated, added at the end, with its title in the list at the top). This file changes only when a RULE changes, and a rule is one or two lines. `scripts/claude-md-size.test.mjs` fails when this file grows past its limit.

## Where things are

```
src/app/(site)/        the marketing site            src/app/(admin)/admin/   the office admin (_screens/, (shell)/ pages and actions)
src/app/(booking)/     the booking form              src/app/(account)/       the customer's account
src/app/(checkout)/    pay, quote, unsubscribe       src/app/api/             routes, webhooks, crons
src/api/               the open API: core/, v1/<resource>/, public/          src/db/   schema, seed; migrations in drizzle/
src/components/ui/     primitives    sections/  marketing sections    blocks/  composed app pieces (never imported by marketing)
src/lib/               the rules, one folder per area (admin, booking, scheduling, money, messaging, settings, site, ...)
src/emails/ src/sms/   the words that are sent       e2e/  the browser walks       scripts/design-gate/  the design gate
```

## Rules for every change

**How work goes.** Research and a written doc first, then Hannah's answers, then a Storybook prototype she reviews, then the build. A go-ahead to build never covers a new screen, new customer words or new automatic behaviour. Look at every changed screen at 375 and 1280 before handing it over.

**Never invent.** No promise, price, timeframe, length of visit, or fact about what a visit includes unless Hannah or Ryan said it. When a fact is not known, ask. Words a customer reads are approved words: find them in `docs/UX_WRITING.md` or the note, or ask.

**Anything that can change is Settings data**, never typed in code: prices, lengths, hourly or fixed, cut-offs, season dates, the phone, the address, ZIP codes, limits. Tests named `*-literals.test.ts` and `season-callers.test.ts` fail when one is typed.

**One reader per rule.** A rule lives in one function and everything calls it; a test usually holds that. Find the function in the area's note before writing a second copy. The ones met most: money words (`src/lib/money/words.ts`), a job's stage (`stageOf`) and a visit's state (`statesOf`), season dates (`seasonTiming`), a price in words (`priceRuleWords`), a line's name (`lineNameOf`), the customer's cut-off (`src/lib/portal/change-day.ts`), who may see what (`src/api/v1/visible.ts`).

**The API is the one door.** Every screen, action and agent calls a handler through `callApi`; marketing never imports `src/api`. Every new handler declares its `tech` policy, adds its row to `docs/plans/2026-12-02-tech-scope.md` and its attempt to the sweep in `src/api/v1/tech-scope.test.ts`. A customer-scoped or public answer never carries staff data (`customer-scope.test.ts`).

**Data.** Every field has a row in `docs/DATA_MODEL.md`; a change to a field is not done until its row and every surface in it are updated. Every table has `organization_id` and every query is scoped by it. Money is whole dollars. A payment or an event is never deleted: a mistake is corrected by a new row.

**Database.** Migrations are additive and never edited once merged; `src/db/migration-order.test.ts` guards the order. Only a production deploy touches the live database; a preview uses its own test database (`docs/database.md`).

**Outside services have one door each,** and a sweep test fails on a second: Twilio, Resend and Stripe (practice mode, `CONTACT_NOBODY`), Mapbox, the model behind Jev, the photo store.

**Switches** (off unless set): `APP_BOOKING_FORM`, `APP_BOOKING_LINKS`, `APP_PUBLIC_API`, `APP_JEV`, `MAPBOX_TOKEN`, `TEXTS_PAUSED`, `CONTACT_NOBODY`. A switched-off feature must leave the rendered site and the API exactly as they were.

## Rules for customers and the office

- **A visit with a day has an exact time**, shown at once. Never a range ("between 8 and 10"), never "we'll text you the time" for a time somebody chose (`src/lib/no-time-ranges.test.tsx`).
- **Nothing texts or emails a customer unless a button that says so is pressed.** Moves are quiet by default; a cancel tells no one unless asked.
- **Nothing schedules a visit by itself.** A person presses Schedule. Never build or propose "Schedule all".
- **No consent checkbox anywhere.** The terms are agreed by pressing Continue, said in one line (`TermsLine`).
- **A customer never reads** "job", "line", "stage", "request", "Late", "Active", a reason for a recommended time, or anything from notes and events. Those are staff only.
- **The address alone decides the property**, and so the customer. Nothing personal is shown for an address alone.
- **A tech** does what an admin does, only on the records they see. Settings, People, Reports and API keys are an admin's.
- **One word each** (the table is `docs/UX_WRITING.md`): Unscheduled, Scheduled, Late, Active, Complete (never Done on team screens); Preference; visit (never trip or stop); city in words; booked (never confirmed); canceled; invoice, unpaid, past due; Book Online; Request a quote. Never paraphrase a state word.
- **Staff alerts** are a Home row and an email, never a text.
- **The Terms page's sentence about the pass not renewing is the owner's to rewrite.** Do not edit it.

## Rules for screens

- **Library first.** Look in `src/components/sections/`, then `blocks/`, then `ui/`; add a primitive with `npx shadcn@latest add <name>`; build new only when nothing fits. One component per pattern: when one changes, check the others that use it.
- **Every value is a token** in `src/app/tokens.css` (the theme layer, never the map, never a component): colour, font, type role, radius, shadow, spacing, control height, motion. A new token gets a group on Design system / Foundations. The theme is Slate with Outfit over Inter. Never propose green. Do not raise a type size without Hannah.
- **Type by role** (`type-title`, `type-heading`, `type-body`, ...), layout by `Grid` and `Stack`, buttons by `Button` (five sizes; a hand-made `<button>` fails the gate), class merging by `cn()`, money lists by `PriceLines`, days by `DayCalendar`, times by `TimeChips`. No `<input type="date">` or `type="time"`.
- **The design gate** (`npm run check:design`) enforces this. Its allow lists only shrink: never add to one.
- **No extra spacing:** no loose gap around a link, no doubled padding, no empty hole beside a card.
- **An admin record** is a `RecordPage` or `RecordPanel` with one primary action; a list row has one link and `rowOpens`; a confirm is `ConfirmDialog`; a label is `FormRow`. The recipe is in `docs/DESIGN.md`.
- **A story and the live page are the same component.** Screens are designed in Storybook, and the live page feeds the same component real data through one translator.
- Server components by default; `"use client"` only when needed. Semantic HTML. `next/image` with real `alt` text. Mobile first; a touch target is 44px.

## Rules for the marketing site

- **It stays static.** It reads prices and the company's details only through `loadSiteFacts()` (`src/lib/site/facts.ts`), never a session or the database directly. Its month words and seasonal switches are typed on purpose and do not follow saved dates.
- **Navigation is `src/lib/nav.ts`** and nothing else; the footer lists every link flat and is never trimmed. One Book Online on screen, never two; every booking link goes through `bookLink` (`src/lib/booking-links.ts`).
- **Shared sections, always:** `SectionHeader` for every section heading, `SplitSection` for a photo beside text (text first on a phone), `AtAGlance` for the service card, `FaqList`, `CheckList`, `StepList`, `DefinitionList`, `PageBanner`, `CTAStrip`. Reviews sit directly above the FAQ. Section backgrounds alternate, never two alike in a row. Cards and photos are `rounded-lg`.
- **Voice:** warm, positive, plain, true. No fear framing in a heading. Say what the customer gets, never what is left out. No fragment drumbeats, no "not X, it's Y", no negation lists, no em dashes, no stock lines. Do not lean on price.
- **Facts:** sprinkler repair is $145 an hour plus parts, never "a visit". Page headings say Northern Colorado; search titles say Erie, CO. Never hard-code the review count. Trailhead does not do backflow testing. Never lead the Season Pass with "no discount". A savings claim is sourced or absent.
- **A new section:** library check, tokens only, `section-padding-y` and `container-padding-x`, `aria-labelledby`, and a CTA goes to `/book` or the phone link so it is tracked.
- **A new service page:** `npm run new-service -- <slug> "<Name>"`. **A new city:** `npm run new-city -- <slug> "<Name>" "<County>"`. Never ship one half filled.
- Vercel redirects www to the apex at the edge: do NOT add a redirect in `next.config.ts` (it looped).

## After publishing a page or post (required, unasked)

After the push to `main`, once Vercel has deployed:

```bash
npm run indexnow -- https://www.trailheadirrigation.com/<the-changed-path>
```

```bash
npm run indexnow -- --all
```

IndexNow pushes the address to Bing, which ChatGPT search reads. It does not help Google: request that in Search Console.

## Checks

`npx tsc --noEmit`, `npm run lint` (with the design gate), `npm test` (unit), `npm run test:stories` (every story, with axe), `npm run test:gate`, `npm run test:e2e` (the browser walks; a change to a screen a walk uses is not done until it passes). All of them run on every pull request. What each is and what to do when one fails: `docs/CHECKS.md`.

Review screenshots and captures are saved outside the repo, never under `docs/review/`.
