# Job and Customer: from side panels to full pages (plan, Nov 30 2026)

Status: plan approved with the three recommended decisions (Hannah, Nov 30 2026). Step 1 (the Storybook gaps) is built; see "Step 1 status" at the end. Nothing is wired.

**The decision this carries out (Hannah, Nov 25 2026):** job, customer, invoice, quote and request are full pages with their own address. A visit never gets a page; it stays a non-modal peek. The panel is only a peek from the Schedule or Home. This plan covers the two records that ship today as panels, Job and Customer. Invoice, quote and request have no live screen yet and will be born as pages.

**Read for this plan:** `docs/DESIGN.md` (Navigation, Getting back, Record titles, Links, the recipe), `CLAUDE.md` (RecordHost, Step 1b, Step 2, Jobs, the link diet), `docs/plans/2026-11-25-admin-ux-best-practices-research.md` sections 2, 8 and 9, `docs/audit/2026-11-30/ux-patterns-admin.md` section 11, the shipped `_screens/JobPanel.tsx`, `CustomerPanel.tsx`, `CustomerPanelHost.tsx`, `VisitPanel.tsx`, `RecordHost.tsx`, `use-record.ts`, `JobsScreen.tsx`, `CustomersScreen.tsx`, `src/lib/admin/links.ts`, `record-url.ts`, and the prototype pages `_screens/design/JobPage.tsx`, `JobPageTrips.tsx`, `JobPageParts.tsx`, `CustomerPage.tsx`, `src/components/blocks/RecordPage.tsx`, `walkthrough/routes.ts`.

"Inference" marks what I reasoned but did not confirm by running anything.

## 1. What each side does today, so nothing is lost

### Customer

| Section | Shipped panel (`CustomerPanel`) | Prototype page (`CustomerPage`) | In the move |
|---|---|---|---|
| Header | Name, street as the subtitle, the pass pill | Name (`customerHeading`), customer status pill (`customerStatusOf`), other pills, Do not service tag, Archived banner with Unarchive | Page header. The status pill needs `customerStatusOf` on live facts (inference: the facts exist; archive does not) |
| Facts | Phone (a `tel:` link), Email, Job (link to newest open job), Next, Scheduled, **Last visit**, Unpaid, Card (`CustomerCardLine`), **Marketing** | Band: Next visit, Unpaid, Season Pass, Card on file (each scrolls to its section). Contact card in the aside | Band plus the Contact card. **Last visit** has no place on the page: add it to the band's Next visit sub-line or the Jobs card. Marketing moves into the Consent card |
| Season Pass | `PassSeasonView` with earlier seasons folded | `PassSeason` card with renewed from/as and earlier seasons | Same block, page card |
| Jobs | `CustomerJobsSection`: each job opens to its visits inline | `JobsTable`: one row per job, the name is the one link | Table. The visits move to the job page (agreed rule: a visit lives in its job) |
| Invoices and money | `CustomerBills` (not for a tech) | `CustomerBilling`: card row, Payments (Refund), Invoices (Remind) | Billing card. Refund and Remind call the live `payments.refund` and `invoices.remind` |
| Property | `PropertyBlock`, edited in place (`properties.update`); a tech never sees gate code, access note or contact phone | Property card with Edit (dialog) | Card plus the same `PropertyFields` form in a dialog. Keep the tech gate (`gateYard`) |
| Notes and history | `PanelNotes` (Add note, a tech may add) | `NotesAndHistory` card | Same block, page card |
| Consent | Consent history list | `ConsentCard` (opt-in and history dialogs) | Card. **Record phone opt-out** (live, `recordMarketingOptOut`) must become an action inside it |
| Messages | `MessageThread` plus **Check delivery** | `MessagesTable` | Table. Keep **Check delivery** (`messages.refreshDelivery`) as the card's action |
| Photos | None | Photos from the customer | Page only. Needs a by-customer read (inference: `photos.listForJob` exists, a by-customer list does not) |
| Quotes | None | `CustomerQuotes` | Hidden until quotes are live (decision 2) |
| Footer actions | New job (sheet), Send a text, Call; More: Open job, Send pass offer (catalog only), Record phone opt-out. A tech: Open job only | New job, Send a message, Collect payment (when unpaid); More: Edit, New quote, Sell a Season Pass, Send card link, Merge, Archive; Delete while untouched | Header actions. Live today: New job, Send a message, Send card link, Edit (`customers.update`). Not live: Collect on a customer, New quote, Merge, Archive, Delete (decision 2) |

### Job

| Section | Shipped panel (`JobPanel`) | Prototype page (`JobPage`, `TripsPage`) | In the move |
|---|---|---|---|
| Title | The customer's name, "what the job is" under it | The service, "for Andrea Dalton · Added Nov 18" (`jobHeading`); a pass is "Season Pass 2027" | Prototype rule (already Hannah's) |
| Pills | Stage, pass status, money | One or two `StatusPill size="lg"` with a note ("On my way sent 9:12 am") | Prototype |
| Facts | Customer (link), Property, Total, Paid, Unpaid, Next | Band: When (or Next visit), Who, Where, Total with its money word. Customer once, in the aside's `CustomerCard` | Band plus `CustomerCard` |
| Lines | `JobLinesSection`: add, edit, cancel a line (`lines.*`), tax shown | "What's included" (`LineItemList`) with an Edit link that does nothing yet | **Gap**: the page needs the live line editing. Prototype the add, edit and cancel line dialog first |
| Visits | List, each row opens the visit panel | One visit: the visit is the page (its actions in the header). Several: Visits card, a `TripRow` per visit with Move or Mark done on the row | Prototype. The actions call the live visit set (`visit-action-set.ts`) |
| Season Pass | `PassSeasonView`, `ChangePassDialog`, `CancelDialog` | Season Pass card, Change the pass, Add July, Cancel pass | Same dialogs, page buttons |
| Photos | `JobPhotos`, one group per visit, no Add | `JobPhotos` | Same |
| Money | `JobMoneySection`: payments, the invoice, Send an invoice, Remind | `BillingCard`: facts, Payments (Refund), Invoices (Remind) | Billing card on live rows |
| Notes and history | `PanelNotes` | Aside card | Same |
| Messages | **None** | `MessagesCard` | New on the page: filter `data.messages` by the job's visits (inference) |
| Property, past visits | Property section | Aside: Property, "Past visits at 480 Briggs St" | Aside. Past visits is a read over the customer's other jobs |
| Checklist | None | `Checklist` | Hidden until it has a store (decision 2) |
| Footer actions | `footerPlan`/`jobBar`: Add a line, Open visit, Collect $N, New visit; Change the pass; More: Collect payment, New visit, Send card link, Resend confirmation, Open in Stripe; Cancel pass or Cancel job | One visit: the visit's own bar (Schedule or Move, On my way, Mark done, Collect payment, Undo done, Refund, Send a message, Edit, Add a note, Cancel job). Several: Add a return visit, Send a message, Edit, Add a note, Cancel job. Pass: Change the pass, Add July, More, Cancel pass | Prototype. "Open visit" disappears (the visit is on the page). A tech gets no buttons except what `canCollect` allows (Mark done, Collect) |

## 2. Addresses and links

| Today | After |
|---|---|
| `/admin/jobs?job=<id>` (a panel over Jobs) | `/admin/jobs/<id>`; the old form redirects (server `redirect` in `jobs/page.tsx`) and keeps `?visit=` |
| `/admin/customers?customer=<id>` | `/admin/customers/<id>`; the old form redirects |
| `?job=` or `?customer=` on Home or the Schedule | Redirect to the page (a stale link or bookmark still lands) |
| `?visit=` on Home and the Schedule | Unchanged: the peek |
| `?visit=` on Jobs or Customers | Redirect to `/admin/jobs/<jobId>?visit=<id>`: the job page with that visit in focus (the walkthrough's `route.visit` already does this) |
| `/admin/passes?pass=<id>` | Redirects to `/admin/jobs/<jobId>`; the new route also resolves a `legacy_pass_id` through `jobIdOfPass` and redirects to the job id |

- **Helpers.** `jobUrl` and `customerUrl` in `links.ts` and `recordHref.job`/`.customer` in `record-preview-model.ts` change once; every row, chip, Cmd+K hit and Home row that uses them follows. `ADMIN_ROUTES` and `nav-audit.test.tsx` must accept `/admin/jobs/<id>` and `/admin/customers/<id>` as patterns.
- **RecordHost** keeps only the visit. `RecordLink kind="job" | "customer"` becomes a plain link to the page (no interception); `useOpenRecord().open("job", …)` becomes `router.push(jobUrl(id))`. `record-url.ts` keeps parsing `job`/`customer` only to redirect. Its `trFrom`/`trDepth` chain retires with the panels.
- **The Back step.** "‹ Andrea Reyes" goes. The page crumb is `listCrumb("jobs")` or `listCrumb("customers")`, as the prototype does; the browser's Back steps back one record. The peek has Close (X, Esc) and Open job, no crumb.
- **Cmd+K.** `record-search.ts` hits get the page hrefs; a job or customer hit navigates; a visit hit ("Days") keeps opening the Schedule; an invoice hit opens its job page until the invoice page exists.
- **Phone cards.** `DataGridCard` opens what the row's name link opens, so it follows the new href with no change of its own (inference, from `rowOpens`).
- **Notification and text links.** Customer texts go to the portal (`visitLinkUrl`) and are untouched. Staff alerts carry an admin `path`: `purchase.ts` sends `/admin/jobs?job=`, the quote-decided email `jobPath`; card-declined and customer-change alerts use `/admin/schedule?visit=`. Change the senders to the new form; the redirects keep every email already sent working, so they stay forever.
- **Home Needs action.** `attentionRecord` in `NeedsAttention.tsx` opens a job or customer row on its page; visit rows stay peeks.

## 3. How a page reads its data

Today every admin page calls `getAdminData("live")` (the whole organisation, the newest 5,000 events) and the panel derives one record from it with pure models (`jobFacts`, `customerRows`, `propertiesOf`, `cardOf`, `jobRows`). The prototype pages take fixture props (`JobPageData`, `MultiTripData`, `CustomerPageData`); the walkthrough builds them from its own world (`customer-build.ts`, `jobs-data.ts`).

**Step one keeps `getAdminData`.** The new `jobs/[id]/page.tsx` and `customers/[id]/page.tsx` are server components: `requireAdmin`, `getAdminData("live")`, `notFound()` for an unknown id, `generateMetadata` for the tab title from `record-title.ts`. That reuses every tested model and the action sets unchanged; `act.ts` already revalidates `/admin` as a layout, so the new routes refresh after an action.

**Adapters, not a second component.** Write `customerPageOf(data, id, today)` → `CustomerPageData` and `jobPageOf(data, id, today)` → `JobPageData | MultiTripData`, pure and unit-tested against the snapshot. The prototype components gain an optional `actions` prop (the live server actions) and `readOnly`; with no `actions` they behave as today (toasts), so every story keeps working on its fixtures. Add stories that feed the adapters the snapshot (`getAdminData("fixtures")`), as `JobsScreen.stories` does.

**Later, not now:** a per-record loader (`customers.get` already returns jobs with lines, payments, money and the newest 50 events; a `jobs.get` handler does not exist) so a page stops reading the whole organisation. Do it when a page is measured as slow.

## 4. What the visit peek keeps

From Home and the Schedule a visit opens in place, non-modal from 768, full height on a phone, addressed by `?visit=`, with Open job going to `/admin/jobs/<jobId>?visit=<id>`. Two versions exist: the shipped `VisitPanel` (facts, Move, Mark done, How is this paid?, On my way, Send a text, Edit, Photos, Notes and history, Messages, the job's other visits) and the prototype `VisitPeek` (facts, Edit visit, Mark done, Open job). This plan does not change the visit panel: it keeps every action while Job and Customer move. Slimming it is decision 1 and waits for the scheduler reconciliation (the scheduler files are frozen).

## 5. Order of work

Each step ships alone, behind nothing, with the tests named. Sizes are agent days including the 375 and 1280 look.

| # | Step | Files | Tests | Risk | Size |
|---|---|---|---|---|---|
| 0 | Storybook gaps (section 6), Hannah reviews | `_screens/design/*` stories | `design.test.tsx`, `customer.test.tsx`, axe | Low | M (2) |
| 1 | Customer adapter and live props on `CustomerPage` | `design/customer-from-admin.ts` (new), `CustomerPage.tsx`, `ConsentCard.tsx`, stories | adapter unit tests on the snapshot; every field in table 1 present | Hidden facts lost (Last visit, Check delivery, opt-out) | M (2) |
| 2 | Customer route and links | `(shell)/customers/[id]/page.tsx` (new), `customers/page.tsx` redirect, `links.ts`, `record-preview-model.ts`, `RecordHost.tsx` (drop customer), `NeedsAttention.tsx`, `record-search.ts`, `nav-audit.test.tsx` | `navigation.test`, `CustomersScreen.test`, `NeedsAttention.test`, `record-search.test`, `record-url.test`, page test for redirect and tech | Back from a page loses the list's search (put search in the address) | M (2) |
| 3 | Job adapter and live props on `JobPage`/`TripsPage`, including lines editing and the visit actions on the page | `design/job-from-admin.ts` (new), `JobPage*.tsx`, `JobPageParts.tsx`, `BillingCard.tsx`, reuse `visit-bar-model.ts`, `JobLinesSection` dialog | adapter tests for one visit, several, pass, canceled, needs a quote; footer parity with `job-footer-model.test` | Largest step; two action sets on one page | L (4) |
| 4 | Job route and links | `(shell)/jobs/[id]/page.tsx` (new, legacy pass id), `jobs/page.tsx` and `passes/page.tsx` redirects, `links.ts`, `RecordHost.tsx` (drop job), `purchase.ts` alert path, quote-decided `jobPath` | `JobsScreen.test`, `actions.test`, `page.test`, nav audit | Old alert links: covered by redirects | M (2) |
| 5 | Retire the panels | delete `JobPanel`, `CustomerPanel`, `CustomerPanelHost`, `JobFooter` if unused, the `back` crumb path in `RecordHost`/`SidePanel`/`record-url`; update `DESIGN.md` Navigation and `CLAUDE.md` | full `npm test`, `test:stories`, `check:design` | Dead imports in stories | S (1) |
| 6 | Visit peek (after decision 1 and the scheduler reconciliation) | `VisitPanel` or `VisitPeek` | scheduler tests | Frozen files | M, separate plan |

Customer goes first: it has fewer actions, no visit bar and no money writes of its own, so it proves the route, redirects and adapter pattern cheaply. Each step merges into `review-prototypes`, then a live run after deploy.

## 6. Storybook before wiring

**Already prototyped:** `Admin/Job page` (one visit, every state), `Admin/Job page, Season Pass and return visit`, the customer page states (`CustomerPage.stories.tsx`), the walkthrough that routes between pages with parent-list crumbs, and `VisitPeek` on the Schedule prototype.

**Still to prototype for her review:** (1) a technician's read-only job and customer page; (2) adding, editing and canceling a line on the job page (the Edit link is a stub); (3) the live-only pieces in place: Last visit, Check delivery, Record phone opt-out, Call; (4) a page for an id that does not exist and a page loading; (5) a job opened with a visit in focus (`?visit=`); (6) the peek opened from Home, with Open job; (7) both pages at 375 with the tab bar and the pinned action bar.

## 7. Risks

- **Losing your place.** A panel kept the list under it; a page does not. Jobs and Customers filters are partly in the address, the search box is not (inference). Put both in the address before step 2.
- **Feedback.** Panels show a result line; pages use toasts. The three toast components are not folded yet (audit fix 8). Use the one `useToast` on the pages.
- **Words.** "Record the payment" and "Collect payment" must become one word before the job page ships (audit section 12).
- **Weight.** Each page loads the whole organisation. Fine at today's size; measure before step 4 (inference).
- **Two generations in between.** After step 2 the job panel's Customer link goes to a page: correct, but the panel and the page sit side by side for a few days.
- **Production.** No migration is needed; a push still runs the seed on the shared database, so every step is code only.

## 8. Three decisions for Hannah

1. **What the visit peek holds.** Keep today's full visit panel (Mark done, How is this paid?, photos, notes, messages) as the peek, or slim it to the prototype peek (facts, Edit visit, Mark done, Open job) with the rest on the job page? Recommended: slim, after the scheduler is reconciled, because Ryan's history and money then live in one place.
2. **Prototype features with no backend yet** (Archive, Merge, Delete customer, Do not service, Quotes on the customer, Collect from the customer page, the job Checklist, customer Photos). Ship the pages with them hidden and add each when its handler exists, or wait for all? Recommended: hidden, so the pages ship this month.
3. **A job or customer clicked from Home or the Schedule.** Go to its page (one rule everywhere), or open a peek with an Open button (the research allowed "any record" to peek there)? Recommended: go to the page; only a visit peeks.

## Step 1 status (Nov 30 2026, branch `panels-to-pages-step1`)

The decisions are final: (1) the visit peek is slimmed to the Schedule prototype's peek; (2) the unbuilt prototype features are hidden until built; (3) a job or customer clicked from Home or the Schedule goes to its page, only a visit peeks. A tech sees only their own visits (the server rule is merged).

Built, Storybook and pure models only (no route, no shipped panel, `RecordHost` or live screen changed). Every story is in the review guide, Part 7.

| Gap (section 6) | Where | Notes |
|---|---|---|
| Unbuilt features hidden | `design/record-page-model.ts` (`UNBUILT_FEATURES`, `withoutUnbuilt`), `design/customer-page-actions.ts` (`customerHeader`), `JobPage` and `CustomerPage` `unbuilt` (default off), `EditDetailsDialog` `dnsField` | `record-pages.test.tsx` proves none is drawn by default and all come back with `unbuilt`. The older prototype stories, `customer.test.tsx` and the walkthrough pass `unbuilt`, so they still show the future |
| Last visit, Check delivery, Record phone opt-out, Call | `CustomerPage` (`lastVisit` at the top of Jobs as the panel's fact, `onCheckDelivery` on Messages through the shipped `CheckDeliveryButton`, `onOptOut` in `ConsentCard`, Call beside Send a message) | The shipped words: "Last visit", "Check delivery", "Record phone opt-out", "Marketing opt-out recorded.", "Call". Collect payment from the customer is unbuilt, so Call takes its place |
| Line editing | `design/PageLines.tsx`, `PageLineDialogs.tsx`, `linesRule`, `changeLines`; `JobPage` and `TripsPage` take `included` | The panel's rule and words; the refusals are the API's sentences. The dialogs repeat `JobLinesSection`'s (not exported, and the shipped panel is not touched): fold them into one in step 3 |
| A visit's actions on the job page | `design/JobPageVisit.tsx`, `visitPagePlan` over the shipped `visitBar` | Edit and Not done open the panel's own `EditDialog` and `NotDoneDialog`. **For Hannah:** the shipped bar puts Mark done first today (Move and Not done beside it, On my way under More); the older job-page fixtures put On my way first and use Skip on a late visit. Step 3 should pick one |
| A technician's pages | `JobPage` and `CustomerPage` `readOnly`, `techPlan`, `TECH_HIDDEN_FACTS`; stories in Admin / Records as pages, tech | Own visit: Mark done, On my way on the day, Collect payment; gate code shown. Customer page: no actions, Billing, Consent or gate code. Someone else's job is the not-found page |
| Not found and loading | `design/RecordStates.tsx` (`RecordNotFound`, `RecordPageLoading`) | PROPOSAL: "Back to Jobs" and "Back to Customers" (the title is the admin's "That page is not here.") |
| A job opened on one visit | `TripsPage` `defaultOpen` now scrolls the open visit into view | The walkthrough already passes `?visit=` as `defaultOpen` |
| The peek from Home | `design/walkthrough/WalkHome.tsx` | Home's stop opens `VisitPeek` (Edit, Mark done, Open job); Open job and Edit go to the job page. PROPOSAL: Edit from Home goes to the job page, since the Schedule dialog lives on the Schedule |
| 375 and 1280 with the crumb | Admin / Records as pages and its tech twin | Every page has a phone story; the crumb is `listCrumb` |

**Left for steps 2 to 6:** the adapters from live data (`customerPageOf`, `jobPageOf` over `getAdminData`), the `actions` props wired to the server actions, the routes and redirects, `RecordHost` keeping only the visit, retiring the panels, the per-record loader, and one word for "Record the payment" and "Collect payment". The walkthrough's Needs action rows still open through the shipped `RecordHost` (step 2 changes `attentionRecord`).
