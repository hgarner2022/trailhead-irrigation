# Service catalogue: one record, reflected everywhere? (audit, Nov 30 2026)

Repo: `.claude/worktrees/review-view` (read-only). Paths are relative to it.

**Short answer:** the `service` **table** has every field the owner listed. But nothing a customer sees reads the table. The booking form, the Season Pass checkout and its charges, `/pricing`, the service pages, `pricing.md`, `llms.txt` and JSON-LD all read **code constants** (`SERVICE_LIST`, `SEASON_PASS_VISITS`, `RACHIO_PRICING`) or hand-typed numbers. Only the admin (Settings, New job, `jobs.create`) and the API read the table. Once Hannah saves a price in Settings › Services, the two halves disagree.

---

## 1. The owner's data points

| Data point | In the schema (`src/db/schema.ts`) | Editable in | Booking form | Season Pass checkout and charges | Marketing pages | Quotes and invoices (lines) |
|---|---|---|---|---|---|---|
| name | `name` :172 | Settings › Services (`Services.tsx:36`) | **No.** Hard-coded `PRESENTATION` names (`src/lib/booking/services.ts:86-98`) | No (`season-pass.ts:16,23,30`) | Hand-typed | `LINE_NAMES` constant (`src/lib/jobs/lines.ts`), not the row |
| description | `description` :174 | Settings (`Services.tsx:48`) | Static code copy from `SERVICE_LIST` (`booking/services.ts:148`), trimmed by `includedWords` | n/a | Hand-typed | Copied from the row at sale (`api/v1/jobs/handlers.ts:105`) |
| included zones | `included_zones` :182 | Settings (`Services.tsx:58`) | Static code (`serviceCost` over `SERVICE_LIST`, :138) | **`SEASON_PASS_VISITS.includedZones`** (`season-pass.ts:19,26,33`) | Hand-typed "up to 8/6 zones" | Pass lines use `season-pass.ts` (`lines.ts:5,55`) |
| base price | `price` :183 | Settings (`Services.tsx:52`) | Static code | **`season-pass.ts:18,25,32`** | Hand-typed `$145/$95` (pricing page :108-144, every service page) | One-off: the row (`jobs/handlers.ts:106`). Pass: the constant |
| per extra zone | `extra_zone_price` :184 | Settings (`Services.tsx:61`) | Static code | **`EXTRA_ZONE_PRICE = 10`** (`season-pass.ts:37`) | Hand-typed `+$10` | Pass: the constant |
| minutes | `slot_minutes` :185 | Settings (`Services.tsx:66`) | Static code (`booking/services.ts:147,150`) | n/a | Hand-typed, and different (see §2) | n/a |
| active | `active` :179 | Settings (`Services.tsx:98`) | **Not read** (see §4) | n/a | n/a | Office pickers filter it (`NewJob.tsx:62`) |
| book vs quote | `bookable` :175 + `quote_only` :188 (two booleans) | Settings › Online select (`settings-model.ts:167-170`) | Static code, via `onlineOfRow` (`booking/services.ts:127`) | The pass is always bookable (no row) | `/book` is the Jobber iframe | `jobs.create needsQuote` |
| taxable | `taxable` :177 | Settings (`Services.tsx:95`) | n/a | Pass lines are always untaxed (by design) | n/a | Copied from the row (`jobs/handlers.ts:106`) |
| bookable from / to | `bookable_from/to` :187-188 | Settings (`Services.tsx:89-93`), mirrored into `settings.windows` | **No.** `WINDOWS` comes from `defaultWindows` (`src/lib/booking/pass-visits.ts:19`) | No. `WINDOW_CLOSES` comes from `defaultWindows` (`season-pass.ts:66`) | Hand-typed ("late April", "through November") | n/a |
| display order | **missing** | none | `PRESENTATION` order in code | n/a | n/a | n/a |
| photo / booking name | **missing** | none | In code (`booking/services.ts:88-97`) | n/a | n/a | n/a |

Every field the owner listed exists. Display order is the one missing field. The Season Pass has no row at all (`booking/services.ts:87`, `serviceKeys: []`).

---

## 2. Duplicate and hard-coded copies (drift risk)

**Prices in code that the table never feeds back into. All of these drift the moment Settings changes a price:**

| Copy | Where | What it holds |
|---|---|---|
| `SEASON_PASS_VISITS` | `src/lib/season-pass.ts:13-37` | Turn-on, inspection and blowout base price, included zones, `EXTRA_ZONE_PRICE`. Drives the checkout, `SeasonPassCalculator`, `/season-pass`, the `SEASON_PASS_TABLE` and **the charged lines** (`lines.ts:55`, `pass/server/rows.ts:94`, `passes/handlers.ts:388,393`) |
| `SERVICE_LIST` | `src/lib/services.ts:84-138` | Seeds the table (`src/db/seed.ts:78-94`, `onConflictDoNothing`), and is **also read live** by the booking form (`booking/services.ts:6,133`), `service-card-model.ts:18`, `lines.ts:47` (`serviceFor` prices pass and office lines) and the admin fallbacks (`NewJob.tsx:62`, `SettingsScreen.tsx:71`, `jobs-model.ts:103`) |
| `REPAIR_VISIT_PRICE`, `WATER_EFFICIENCY_PRICE` | `services.ts:57-58` | $145 and $145 |
| `RACHIO_PRICING` | `src/lib/rachio-data.ts:7-10` | $350 / $420. Shared by the services rows and the smart-controller pages, so this copy is consistent |
| `/pricing` | `src/app/(site)/pricing/page.tsx:27,32,41,108-144,190` | "$145", "$95", "+$10" typed as strings. `SEASON_PASS_FROM` (:12,170) is the only value it imports |
| Service pages | `spring-turn-on/page.tsx:20,84,170,175`; `sprinkler-blowout/page.tsx:90,97,211,216`; `sprinkler-repair/page.tsx:20,82,175,180` | Price and zone rule typed as strings |
| `public/pricing.md` | :17-32, :42 | Every price, plus the whole Season Pass table (:28-32) typed by hand. The table is correct today |
| `public/llms.txt` | :12, :15-17, :37-38, :55-56 | Every price |
| JSON-LD | `src/lib/seo.ts:74,171-174,192-195,216-219` | "95" and "145" with their zone rule as strings |
| Emails | `src/emails/format.ts:119,124` | Only in doc comments. The sent emails read lines, so this copy is safe |

**Minutes and dates already drift today:**

| Fact | Table / code | Marketing says |
|---|---|---|
| Turn-on length | 60 / 90 / 120 min by band (`services.ts:62-64`) | "About 45 minutes to an hour" (`spring-turn-on/page.tsx:84,176`; `llms.txt:17`) |
| Repair length | 120 min (`services.ts:60`) | "About 45 minutes to an hour" (`sprinkler-repair/page.tsx:82,181`) |
| Blowout length | 30 min (`services.ts:99`) | "30 to 60 minutes" (`llms.txt:12`) |
| Turn-on window | Apr 15 to May 31 (`settings/defaults.ts:24`) | "late April through May" (`llms.txt:17`) |
| Blowout window | Oct 1 to Nov 15 (`defaults.ts:26`); the snapshot says Oct 31 | "through the end of November" (`llms.txt:12`); "late September and October" (`pricing.md:82`) |

**Names: one service has five names.** The turn-on is "Spring turn-on & system check" (`season-pass.ts:16`), "…, up to 8 zones" (the row, `services.ts:70`), "Spring turn-on" (the booking form `:88` and `LINE_NAMES`), "Spring Turn-On + System Check" (`pricing.md:17`), and "Spring: Turn On and Tune Up" (nav). The band names "up to 12 zones" and "up to 16 zones" describe **slot length**, not price. They are easy to misread as price bands, because the price rule is "8 included".

---

## 3. Each service against the owner's rules

| Service | What code says | Verdict |
|---|---|---|
| Spring turn-on | $145, 8 included, +$10 (`season-pass.ts:18-19,37`). Pages and `pricing.md:17` say the same | Correct everywhere. Three band rows share one price rule (`services.ts:67-82`) |
| Blowout | $95, 6 included, +$10 (`season-pass.ts:32-33`). One row, 1-16 zones (`services.ts:88-101`) | Correct. The 16-zone cap (`services.ts:95`, API zod `max(16)`, `services/handlers.ts:27`) blocks larger yards, and the booking form offers "More than 12" with a number box |
| Inspection | $145, 8 included, +$10. Bookable as a single service in the booking form (`booking/services.ts:90`) | Prices are correct. Check with Hannah: the rule is "July is an add-on, never three visits", yet it is a standalone bookable card |
| Repair | Row: $145 visit, 120 min. `repair-large` is quoted with no price (`services.ts:102,134`) | The **$145/hr rate is stored nowhere**. It lives only in copy (`sprinkler-repair/page.tsx:162,180`; `pricing.md:42`). `pricing.md:86` contradicts :42 ("We provide a quote…" vs "$145 visit"). JSON-LD has no repair Service with a price (`seo.ts`). The table has no unit/hourly field |
| Installation | `quoteOnly: true`, no price (`services.ts:133`). Booking presentation `kind: "day"` with install details (`booking/services.ts:94`) resolves to "quote" | Correct (quote). `pricing.md:66` still offers "a free consultation", but `consult` is off (`services.ts:104`) |
| Water efficiency | Row `bookable: true`, $145, 90 min, `quoteOnly: false`, **kind `consult`** (`services.ts:106`). Booking: "Book a day" | Owner says it is often a quote, but it is bookable in both places today, per the Nov 22 note. The `/water-efficiency` page shows only the Rachio $350/$420 (:94,98) and five buttons to `/book`. It never states $145 or "quote". Sharing kind `consult` with the off "Free consultation" means `serviceFor`/`lineForVisitKind("consult")` (`lines.ts:46-47,66-68`) can resolve to the wrong row. **Recommend:** set Online = We quote in Settings if that is the rule, and give it its own kind. |
| Rachio install | $350 / $420 from `RACHIO_PRICING` | Consistent. The 8-zone and 16-zone rows have no zone rule, which is correct |
| Season Pass | Has no `service` row. Priced as the sum of the two rows, via `season-pass.ts` | The pass price cannot be edited in Settings, and **pass charges ignore the table** (§2) |

---

## 4. How "bookable vs quote" is decided

- **The booking form** (`booking/services.ts:127,136,169-172`): `onlineOfRow` gives `bookable ? "bookable" : quoteOnly ? "quote" : "off"`, read from **static `SERVICE_LIST`**. Settings can reach it only through `bookingCatalogue(overrides)`, and nothing calls that with database values. `BookingForm` defaults to `CATALOGUE` (`BookingForm.tsx:14,50`).
- **Settings** (`settings-model.ts:132`): `onlineOf` gives `quoteOnly ? "quote" : bookable === false ? "off" : "book"`. **The precedence is the opposite of the booking form's.** A row with both flags true reads "We quote" in Settings and "Book a day" on the form. The schema allows that state (two booleans, `schema.ts:175,188`), and so does `services.create` (`handlers.ts:26-32`).
- **`active` is ignored by the booking form.** `services.deactivate`/`update` set `bookable=false` but leave `quote_only` alone (`services/handlers.ts:104,118`), so a deactivated quote service (install, lights, larger repair) would still be on the request path (`onlineOfRow`).
- **`bookable_from/to` are ignored by the form.** It uses `defaultWindows` (`pass-visits.ts:19`).
- **Can it render "request a quote" with no code change?** The *mechanics* exist: any entry whose `online` is "quote" goes to `quotableOf`. But only for services already in `PRESENTATION`, and only once the form is fed database rows. A new service added in Settings never appears (`PRESENTATION` is closed). Today a Settings change reaches the form only after a code deploy, because the form reads code.

---

## 5. Linking to a pre-selected service

- **Live `/book` is the Jobber iframe** (`src/app/(site)/book/page.tsx:3,46`, `JobberEmbed` takes no service). The app booking form has **no route**: `src/app/(booking)` has only `layout.tsx`, its comment says "empty until the app form replaces the Jobber iframe", and the form lives only in Storybook.
- `BookingForm` already accepts `initial.service` (a catalogue key such as `spring-turn-on`, `fall-blowout`, `season-pass`) and `initial.step` (`BookingForm.tsx:53,60`). The capability exists. The wiring does not.
- Only one page passes a parameter: `/book?service=winterization` (`sprinkler-blowout/page.tsx:230`). **That key matches nothing** (the catalogue key is `fall-blowout`, the row key `blowout`), and Jobber ignores it anyway. Every other page links bare `/book` (`spring-turn-on:188`, `sprinkler-repair:193`, `water-efficiency:107,141,162,183,204`, `smart-controllers:300,319`, `pricing:206`, …).
- The Season Pass goes to a **separate** checkout (`season-pass/page.tsx:142` gives `/season-pass/checkout?zones=N` behind the flag), while the booking form also sells the pass (`PRESENTATION` `season-pass`). That makes two purchase flows for one product.

**Needed:** (a) a `src/app/(booking)/booking/page.tsx` (or `/book` once the form replaces Jobber) that reads `?service=<catalogue key>&zones=N` and passes `initial={{ service, step: "address" }}`, falling back to the list for an unknown key; (b) one `bookHref(key)` helper in `src/lib/nav.ts` used by every service page; fix `winterization` to `fall-blowout`; (c) decide whether `/season-pass` opens `?service=season-pass` in the booking form or stays on the checkout, and retire the other flow; (d) `ConversionTracking.tsx:50` already counts `/book?…`.

---

## 6. Other data-model consistency problems

| # | Problem | Where |
|---|---|---|
| a | DATA_MODEL says "**The customer booking form reads these rows**". It reads the code list, not the table | `docs/DATA_MODEL.md:160` vs `booking/services.ts:6,133` |
| b | DATA_MODEL says "nowhere on an admin screen yet (Settings › Services is Task 2.6)". That is stale | `DATA_MODEL.md:160` |
| c | DATA_MODEL says "/pricing and pricing.md carry the same numbers from the modules". Both are hand-typed | `DATA_MODEL.md:161` vs `pricing/page.tsx:108-144`, `pricing.md` |
| d | The DATA_MODEL `line_item.unit_price` row describes pass lines priced "from the per-zone price table", i.e. the code constant, not the service row. So a Settings price edit changes office jobs but not pass sales | `DATA_MODEL.md:174`, `lines.ts:55` |
| e | Server fallback price ignores zones: `visits.create` without `price` uses `service.price` (the base). A 10-zone turn-on by API is $145, not $165. The admin sheet computes `serviceCost` client-side | `src/api/v1/visits/office.ts:228` vs `NewJobService.tsx:69` |
| f | **Preference words vs days.** "Early May" (`format.ts:29-33`) labels turn-on `earlier`, but the scheduler maps it to **Apr 15-30** (`timing.ts:19`, `defaults.ts:34`). The blowout has no span, so thirds of Oct 1-Nov 15 give "Mid" = about Oct 16-31 and "Late October" = Nov 1-15. `TimingChoice` says "Mid October means the second week of October" (`TimingChoice.tsx:20`). Three vocabularies for one value: "Earlier/Recommended/Later" (`TimingChoice.tsx:16`), "Early season/Our recommended/Late season" (`preference-words.ts:22`), "Early/Mid/Late + month" (`format.ts:33`) | as cited |
| g | Window year drift: `bookable_from/to` (MM-DD) is mirrored into `settings.windows` (has a year). Marketing and `pass-visits.ts` read `defaultWindows`, not either one. That is three truths for one date | `services-window.ts`, `pass-visits.ts:19`, `season-pass.ts:66` |
| h | Consent: the enum has `checkout, booking, admin, reply` but no source for the account's "Tips and offers by email" switch or the unsubscribe link (CLAUDE.md says withdrawal is a consent event). The booking form records `TERMS_VERSION` from the **Season Pass** terms for a one-off booking | `schema.ts:85`; `BookingForm.tsx:12`, `booking-form-types.ts:34` |
| i | Kind collision: `water-efficiency` and `consult` are both kind `consult`; Rachio is `rachio-install`; LINE_NAMES keys by kind | `services.ts:104,106` |
| j | Seed is `onConflictDoNothing`, so the live row for `water-efficiency` / `consult` holds whatever was first seeded. Code changes to `SERVICE_LIST` (e.g. the Nov 22 flip) never reach production rows, while the booking form reads the new code. Live database and form can already disagree | `seed.ts:94` |

---

## 7. Minimal changes, in priority order (no backend rewrite)

1. **One read path for customers.** Add a server loader `loadCatalogue(org)` that reads `services.list?active=true` and maps the rows to `ServiceDef`. Make `bookingCatalogue(rows, overrides)` take rows instead of importing `SERVICE_LIST`, and drop `active=false` rows before `onlineOfRow`. The booking page and the checkout pass the result in.
2. **Make `online` one column.** Replace `bookable` + `quote_only` with `online enum('book','quote','off')` (additive migration, backfill with Settings' precedence, keep the booleans as derived outputs for one season). Until then, make `onlineOfRow` use Settings' precedence (`quoteOnly` first) and refuse both-true in `services.create/update`.
3. **Price the pass from the rows.** `linesForPassVisits`, `visitPrice`, `seasonPassPrice` and `SEASON_PASS_TABLE` take the turn-on, inspection and blowout rows' `price/included_zones/extra_zone_price` (passed in), with `season-pass.ts` kept only as the seed default. Then a Settings price edit reaches the checkout, the charges and the calculator together.
4. **Marketing reads the same module.** Server-rendered pages (`/pricing`, the four service pages, `/season-pass`, `seo.ts`) render their price strings from one `priceWords(serviceKey)` helper fed by the catalogue loader (ISR daily is enough). Generate `public/pricing.md` and the price lines of `llms.txt` from it in a build script, or serve them from a route. Remove the minutes claims, or render them from `slot_minutes`.
5. **Add `sort_order int` and `online_name text`** (booking name) to `service`, so the form's list and order come from Settings and the hard-coded `PRESENTATION` keeps only details-questions and photos.
6. **Deep link.** Create the booking route reading `?service=&zones=`, add `bookHref(key)` in `nav.ts`, fix `?service=winterization`, and point every service page's Book Online at its key (`season-pass` for the pass page, if Hannah picks the booking form over the checkout).
7. **Decide water efficiency.** Ask Hannah whether it is Book ($145) or We quote. Set it in Settings, give it its own kind, and state it on `/water-efficiency`. Store the repair hourly rate (`hourly_price` on `repair-large`) so "$145 an hour" stops living in copy. Fix `pricing.md:66,86`.
8. **Clean the docs and words.** Correct `DATA_MODEL.md:160,161,174`. Line the preference labels up with `timingRanges` (or give the blowout a span) and pick one vocabulary. Add a consent source for account/unsubscribe and a booking terms version.
