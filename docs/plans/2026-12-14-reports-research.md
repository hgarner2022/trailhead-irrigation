# Reports: research against Jobber and the other tools (Dec 14 2026)

Research only. No code changed. Written to answer one request from the owner: look at what Jobber, Housecall Pro and ServiceTitan do for reports before we invent anything, then recommend a short list for a two-truck, six-town, seasonal shop.

How to read this. Part 1 is what Reports is today. Part 2 is what the other tools have. Part 3 is the recommendation and the questions you need to answer before a design. Anything I could not confirm is marked **unverified**. The web tool returns summaries, so the wording of the vendors' pages is paraphrased, not quoted.

---

## Part 1. What Reports is today

There is one page, `/admin/reports` (`src/app/(admin)/admin/(shell)/reports/page.tsx`). It is admin only; a tech is sent Home (`docs/ROLES.md`). `/admin/revenue` just redirects to it. The screen is `ReportsScreen.tsx` with `RevenueScreen.tsx` stacked under it. It reads the same `getAdminData("live")` snapshot every other screen uses. It has **no date range, no filters, no per-person or per-service view, and no CSV export or email**. Every number is "as of now".

### Every figure on the page, and where it comes from

| # | What the screen shows | Where the number comes from |
|---|---|---|
| 1 | **Revenue this month** tile, with a change against the same month last year and a 12-month sparkline | `monthTotals` (`shape.ts`, `monthTotals()`): paid invoices from the old Jobber mirror (counted in the month the invoice was **issued**) plus the app's own succeeded payment rows in the `charge` table (counted in the month the money arrived, `paid_on`, refunds counting against). `monthComparison()` in `metrics.ts` does the year-on-year step. |
| 2 | **Passes sold** tile | Count of passes with status active (`data.passes`). Links to Customers. |
| 3 | **Quotes awaiting, $** tile | `quotesAwaiting()` over `data.quotes`. Only drawn when quotes exist. This reads the older `Quote` shape (status awaiting), not the new `quote` table with Draft, Sent, Approved. Whether live data fills it is **unverified**. |
| 4 | **Invoices past due, $** tile | `billsOverdue()` over jobs that have an open invoice whose `dueOn` is before today. Its "vs last month" change is always empty (the code passes `value: null`). |
| 5 | **Unscheduled jobs**, **Charges that didn't go through**, **Late jobs**, **Passes not yet paid** tiles | `jobCounts()` in `src/lib/admin/jobs.ts`. Each links to the Schedule list with a filter. |
| 6 | **Season 2027** chart ("SeasonLine"), committed pass revenue by month, with "charged so far" | `committedByMonth()`: every visit amount on active passes, placed in the month of its scheduled day (else the first month named in its window). The season number is a fixed constant, `SEASON = 2027`, in `home-model.ts`. |
| 7 | **Committed this season** and **Paid so far** tiles | `committedRevenue()` and `chargedSoFar()` over pass visits and their payment rows. |
| 8 | **Outstanding, N jobs** tile (only when something is owed) | `outstanding()` in `revenue-model.ts`: open invoices at their total, plus finished one-off jobs that still owe money. Its link, `?money=owed,bill-sent`, uses the retired words "owed" and "bill"; whether that filter still works is **unverified**. |
| 9 | **Revenue by month**, grouped bars, this year solid and last year dashed | Same `monthTotals` as row 1. The caption says "by issue month", which is true of the Jobber history and not of the app's own payments (by day paid). That mismatch is worth fixing in the design. |
| 10 | **Upcoming charges**, the next 10 pass visits booked and not yet paid | `upcomingCharges()` over active passes. |
| 11 | **Renewals** (only once a pass from an earlier season exists): Renewed, Expired, Not yet asked, with the "not yet asked" names | `renewals()` in `revenue-model.ts`, by comparing the customer's pass of an earlier season with one for this season. |

`monthTotals` also carries a `visits` count (completed visits per month). Nothing on Reports draws it.

### Charts and design rules (`docs/DESIGN.md`, "Charts")

Two shapes only: grouped bars by month (this year in orange `chart-1`, last year in navy `chart-2`, dashed) and a single line. No pies, donuts or gauges. Colour highlights and never encodes size. Tooltips carry exact numbers formatted like the tiles. Tiles always name their baseline in words ("vs October 2025") and colour the change by whether it is good for the business. `DataGrid` already exports CSV for any list ("writes every row that matches the current search and filters, in the visible columns"), so the export machinery exists for tables; Reports does not use it.

### What this tells us

- Reports today is Home's old money strip plus the old Revenue page. It answers "how much money came in by month" and "how are pass commitments going". It does not answer which services earn, which towns, which person, how quotes convert, who owes us and for how long, or who we have lost.
- There is no way to pick a date range, so it cannot answer "last season" or "this week".
- The money behind it is partly Jobber history and partly the new app, measured two different ways (row 1 and row 9).

---

## Part 2. What the other tools have

### Jobber

Sources: [Reports basics](https://help.getjobber.com/en/articles/reports-basics/), [Invoice and payment reports](https://help.getjobber.com/en/articles/invoice-and-payment-reports/), [Business health topic list](https://help.getjobber.com/en/topics/business-health/), and the individual report pages linked in the table. Reports live under Insights > Reports in three groups: financial, work and client. All plans include reports; some reports and columns need a higher plan (the page does not say which). Access is for admins or people with the Reports permission.

**How Jobber's reports behave (the common pattern).** A date-range filter (presets plus custom range), a **Columns** button to add or hide columns, and sorting. Most have a small overview strip at the top you can click to filter the list. Export is **by email**: Export sends a CSV (all or selected columns) to the address you sign in with; some older ones say "Receive Excel Copy". The Report Scheduler app in the marketplace can email reports on a schedule. A few reports cannot be exported at all: Taxation, GPS waypoints, Job follow-ups, and the Team productivity report.

#### Financial reports

| Report | What it shows | Notes on filters, columns, export |
|---|---|---|
| Transaction list ([source](https://help.getjobber.com/en/articles/invoice-and-payment-reports/)) | Invoices and successful payments in a date range; failed payments left out; a total at the bottom | "Paid or Deposited" switch shows payments only; Columns; emailed Excel copy |
| Invoices ([source](https://help.getjobber.com/en/articles/invoice-and-payment-reports/)) | Itemised list of invoices and total invoiced | Filter by type (Draft, Awaiting payment) and date; custom invoice fields as columns; export not stated |
| Bad debt | The Invoices report limited to invoices marked bad debt | Details not stated |
| Aged receivables | Overdue invoices grouped by how late ("less than 30 days" and so on) | Click a band to list its invoices; client email and phone as optional columns; export not stated |
| Projected income ([source](https://help.getjobber.com/en/articles/projected-income-report/)) | Invoices awaiting payment grouped by due date, late ones on top; a forecast by invoice send and due dates | Click a group to filter; Columns; sortable; emailed Excel copy |
| Client balance summary | Which clients owe a balance and which have a credit | Details not stated; CSV per the basics page |
| Taxation | Taxable amount and tax collected for each tax rate over a range | No export |
| Payments reports (Jobber Payments) | Payments, deposits, refunds and payouts through Jobber Payments | Details not fetched (**unverified**) |

#### Work reports

| Report | What it shows | Filters and columns, export |
|---|---|---|
| Visits ([source](https://help.getjobber.com/en/articles/visits-report/)) | Visits starting in a range, with the person, client contact, address and each visit's dollar value; totals for one-off jobs, per-visit recurring jobs, and combined | Date (or "no date yet"), client, line items from the price list, completed or not, assigned to (or unassigned). Columns include job number, status, line items, dollar values, scheduled duration, time tracked, job type. CSV by email |
| One-off jobs ([source](https://help.getjobber.com/en/articles/one-off-jobs-report/)) | One-off jobs; charts of job revenue and number scheduled; revenue against costs by month if job costing is on | Filters: client and one of five date types (scheduled visits within, scheduled start, created, closed, unscheduled). Columns include revenue, discount, tax, invoice and quote numbers, online booking status; with job costing: expenses, time, labour cost, profit and profit percent (Grow or Plus plan). CSV by email |
| Recurring jobs ([source](https://help.getjobber.com/en/articles/recurring-jobs-report/)) | Recurring jobs with key details | Filters: client, billing type, active or closed, start date. Columns: visit frequency, billing frequency, completed visits, revenue, number of invoices, start and end dates. No job costing. CSV by email |
| Requests ([source](https://help.getjobber.com/en/articles/requests-report/)) | Online requests and their progress | Filters: client, created within, assessment within. Columns: requested on, contact, address, title, assessment date, assigned to, the quote and job numbers it became, status, the form's questions. CSV by email |
| Quotes ([source](https://help.getjobber.com/en/articles/quotes-report/)) | All quotes; **quote conversion rate by month** (sent against converted), **value sent and converted by month**, a status overview | Filters: client, salesperson, and a date by drafted, sent, approved or converted. Columns: totals, discount, deposits, linked job numbers, the date of each status, last time the client viewed it. CSV by email. Jobber's own formula: quotes with a converted date divided by all quotes |
| Products and services ([source](https://help.getjobber.com/en/articles/products-and-services-report/)) | How often each product or service appears on quotes, jobs and invoices, with the dollar value quoted, scheduled and invoiced | Date range; Columns; emailed Excel copy. This is Jobber's closest thing to "revenue by service" |
| Checklists | What your team recorded on submitted checklists | CSV |
| Timesheets | Team time entries | CSV (details not fetched, **unverified**) |
| GPS waypoints | Where team members were when they clocked in or took an action | No export |
| Team productivity ([source](https://help.getjobber.com/en/articles/team-productivity-report/)) | Per person: visits, job revenue, time on jobs, general time, total time, **revenue per job hour**, revenue per total hour | Date presets (last week, last 30 days, last month, this year, last 12 months, all time, custom). **Cannot be exported.** Needs admin or Reports, pricing, jobs and timesheets permissions |

#### Client reports

| Report | What it shows | Filters and columns, export |
|---|---|---|
| Client communications | Every email and text sent to clients | CSV |
| Client re-engagement ([source](https://help.getjobber.com/en/articles/client-re-engagement-report/)) | Clients with no job closed in the last 12 months | Columns: name, phone, billing address, last closed job. No filters stated, no export stated |
| Clients report ([source](https://help.getjobber.com/en/articles/clients-report/)) | Where clients come from: lead source, UTM tags, quotes sent and their value, jobs and value, invoices sent and value, conversion rate, whether a card is on file | Filters: lead, active or both; has a lead source or not; created date. CSV by email |
| Lead source ([source](https://help.getjobber.com/en/articles/lead-source-report/)) | Leads and the **first** invoice value by marketing channel | Filter by lead created date; Columns; CSV by email |
| Delete log | Records deleted outright (quotes, jobs, invoices) | Listed in the help centre; details not fetched |

(Jobber's older "legacy" versions of client balance and payouts still exist, and Jobber also has an AI "custom report" builder, listed as a Plus-plan feature in a community thread, **unverified**.)

#### Jobber's Insights dashboard ([source](https://help.getjobber.com/en/articles/insights-dashboard/))

One page, on all plans, filtered by what each person's permissions allow. Widgets:

- **Overview:** new leads, new requests, converted quotes, new one-off jobs, new recurring jobs, each against last year. Month to date, last month, year to date or custom range.
- **Revenue:** a chart (sent invoices, after discounts, before tax) with presets from 12 weeks to 3 years; revenue by lead source; a revenue heat map by service address.
- **Profit and loss:** recent one-off jobs with profit percent (completed) or costs so far (active); jobs under a chosen margin are highlighted. Needs job costing.
- **Cash flow:** receivables (clients with balances, total, top three), payouts in transit, invoices due in the next 7 days, how long invoices take to be paid, a payment-methods chart.
- **Lead conversion:** time to convert a lead, time to approve a quote (last 30 days), a lead funnel (last 90 days).
- **Jobs:** value of scheduled jobs (next 14 days, 4 weeks or 4 months), recurring against one-off, average job value, monthly recurring value, top three team members.
- No export on the dashboard; each widget has "View report" links into the reports above.

#### Jobber job costing ([search summary](https://help.getjobber.com/es/articles/job-costing/))

Profit margin is profit divided by the job's pre-tax line-item total, excluding discounts; profit is revenue minus costs. Completed jobs show profit percent; jobs in progress show costs so far. Job costing is on the Grow and Plus plans; profit alerts (flag a job under a chosen percent) are Plus. It needs expenses and tracked labour to mean anything. Jobber warns costs can be double counted if entered both on line items and as labour or expenses. (Read from a search summary, not the full article: **partly unverified**.)

### Housecall Pro

Sources: [Business Insights](https://help.housecallpro.com/en/articles/8265223-reporting-business-insights), [Tech leaderboard](https://help.housecallpro.com/en/articles/16771982-tech-leaderboard), [Dashboard reports overview](https://help.housecallpro.com/en/articles/690728-dashboard-reports-overview), [Job costing reports](https://help.housecallpro.com/en/articles/6596631-job-costing-reports). Only what Jobber lacks and a small seasonal shop could use:

- **A goal and pace card.** A 12-month revenue goal split into weekly, monthly, quarterly and yearly targets; "Target", "Ahead / Behind / On track", "Completed revenue", "Scheduled revenue", and a **revenue gap** (goal minus completed minus scheduled). It also does the same for job count. That is a good fit for a seasonal shop that wants to know "am I on pace for the season". Range: this week, month, quarter, year, including future dates.
- **Average job size** (completed revenue divided by completed jobs) against a target.
- **Jobs report grouped by job type, employee, business unit, tag or lead source**, with job count, revenue, average job size and profit margin as columns. This is the "revenue by service" Jobber only half has.
- **Tech leaderboard:** per technician revenue (completed jobs), job count, average ticket and **conversion rate** (estimates presented that were approved). Revenue split across techs on multi-tech jobs (a July 2026 feature per a search summary, **unverified**). Needs a higher plan.
- **Membership metrics:** net new plans sold after cancellations and **retention rate** (the share of plans active at the start of the month still active). Reading from a search summary, **partly unverified**.
- **Benchmarks:** your revenue and average job size against similar businesses by region and size. Not something we can build; noted only.
- Coach AI and weekly progress email: noted, not recommended.

### ServiceTitan

Sources: [Technician scorecards](https://help.servicetitan.com/docs/technician-scorecards), [Measure performance](https://help.servicetitan.com/docs/measure-performance-make-decisions-1). ServiceTitan is built for much larger shops, so only three ideas carry over:

- **Technician scorecards:** Overview (revenue, conversion, customer satisfaction), Productivity (efficiency and **recall jobs**, meaning a tech had to go back), Sales, **Memberships** (membership sales and conversion). The individual KPIs on Productivity and Memberships are not named on the page I read (**unverified**).
- **Conversion rates:** total, "opportunity" conversion (recommended by ServiceTitan) and close rate, where a job counts as sold only when its invoice reaches a threshold set per job type (search summary, **unverified**).
- **Revenue by business unit** (for us, the equivalent is by service). Also, the note that revenue only appears once invoices are posted is a reminder that a report must say what moment it counts.

Skip: business-unit dashboards, dispatch pro, pricebook margin, payroll, call tracking. They solve problems of 20-truck shops.

### Independent guidance on the weekly numbers

I found little that is truly independent and specific to a small service shop. What there is:

- **Cash and money owed.** SCORE (a US small-business nonprofit) advises a weekly look at cash in and out, a weekly debtor list ("all customer orders owed and how long they are open"), an **aging schedule** starting with the largest amounts and then anything over 60 days, and the average collection period. Sources: [Track your cash flow weekly](https://midlands.score.org/blog/track-your-cash-flow-weekly), [Cleveland chapter on cash flow](https://cleveland.score.org/blog/strategies-improve-cash-flow), [How to collect money you are owed](https://www.score.org/naples/resource/article/how-collect-money-you-are-owed). These are assembled from several chapter pages; there is no single SCORE checklist for service trades.
- **Vendor guides (not independent).** Housecall Pro's [KPI guide](https://help.housecallpro.com/en/articles/9715404-utilizing-kpis-for-operational-efficiency-in-home-services-businesses) lists ten weekly KPIs: revenue and profit margin, customer acquisition cost, retention, job completion rate, employee productivity, service quality scores, inventory turnover, average job size, ROI and conversion rate. Search summaries of other guides add close rate (jobs sold over estimates given; one warns a very high rate may mean prices are too low) and repeat or referral jobs over total jobs. These agree with each other and with what Jobber and Housecall Pro put on their own dashboards, but they are all written by sellers of software, so treat them as consensus, not proof.
- **Nothing independent was found** on which numbers a two-truck seasonal irrigation business specifically uses. Anything below that depends on seasonality is my reasoning, marked as such.

### What the tools agree on (the safe core)

Every tool has: money in (by day paid), money owed with age, a quote conversion view, revenue by service or job type, a list of work by date and person, client lists with last-job date for win-back, and a CSV out. Only the big ones add scorecards, goals and membership retention.

---

## Part 3. Recommendation

### What the app already stores that reports can read

Customers (with `lead_source`), properties (town, zones), jobs (source, season, sold on, cancelled), **line items** (service name, quantity, price, taxable, cancelled; the truth for money), visits (kind, person, scheduled day, start time, duration, status, completed on, not-done reason in events), payments in `charge` (amount, method, paid on, failed, refund rows), invoices (sent, due, paid, cancelled), requests (source, received, archived reason, became quote or job), quotes (created, sent, decided, outcome, total), people, events (one dotted row per happening: `quote.sent`, `visit.done`, `invoice.reminded` and so on), and `message_log` (what we sent, delivery status).

**What the app does not store, so no report can show it:** costs (materials, labour, fuel, expenses), clock in and out (so no timesheets and no true hours), customer feedback scores, a reason for a declined quote, a visit's travel time, and any goal or target. The Jobber history is only in the old mirror tables.

### The proposed list

Each report lists: the question in your words, the figures, the filters, and whether the data is ready today. All of them should carry a date range and a CSV button (the `DataGrid` export already does this for lists); anything not said below is "yes, ready".

#### Money

1. **"How much did we earn, and is money coming in?"** Money in by month or week, this year against last, split by how it was paid (card, check, Venmo, cash, invoice). *Figures:* collected, refunds, net. *Filters:* date range, month or week, method. *Ready:* yes from `charge` (use `paid_on`). Gap: the Jobber history is counted by invoice date, not paid date; decide whether to restate it (question 5).
2. **"Who owes us, and how late?"** Unpaid invoices and finished-but-unbilled jobs, grouped by age (not yet due, 1 to 30, 31 to 60, over 60 days), largest first, with the customer's phone and a Remind button. *Filters:* age band, town, customer. *Ready:* yes (invoices, due dates, job money). This is the one report every source agrees on (Jobber's aged receivables; SCORE's debtor list).
3. **"What is coming in over the next few weeks?"** Open invoices by due date, plus the next pass visits already booked and not yet paid (what the screen calls Upcoming charges). *Figures:* due this week, next 7 to 30 days, late. *Ready:* yes.

#### Work

4. **"What kind of work earns the money?"** Revenue, number of visits and average per visit by service (turn-on, repair, blowout, inspection, install, other), and by town. *Filters:* date range, service, town, Season Pass or one-off. *Ready:* yes from line items and visits (revenue counted when the visit is complete; say so on screen). Gap: no cost, so this is revenue, not profit.
5. **"What is on the books and what is left to schedule?"** Visits by status and week: scheduled, complete, late, unscheduled; the value still ahead this season. A pace line against last year at the same date. *Ready:* yes. (A goal or "on pace" target is **not** stored; see question 3.)
6. **"What did we do, visit by visit?"** The plain list (Jobber's Visits report): date, customer, street, service, person, status, price, paid. *Ready:* yes; mostly exists as the Schedule's List view, so this may only need a Reports door and an export.

#### Customers

7. **"Are quotes and requests turning into work?"** Requests received, answered, turned into quotes or jobs, archived and why; quotes sent, approved, declined, open, with conversion rate and dollars sent against dollars approved by month; average days to a decision. *Filters:* date range, source (booking form, contact form), service. *Ready:* yes from `request`, `quote` and events. Gap: no reason for a decline.
8. **"Which customers should we call?"** Customers with no completed job in the last 12 months (Jobber's re-engagement), with last service, last visit, street, phone. Also customers with a failed card or no card. *Ready:* yes.
9. **"Where do customers come from?"** Customers and first-invoice dollars by lead source. *Ready:* **no, in effect.** `customer.lead_source` exists and the booking, pass-sale and office paths set it, but how reliably it is filled is unverified; the website form does not collect a "how did you hear about us". Do not build until a real source is being captured.

#### Season Pass

10. **"How is the Season Pass doing?"** Passes sold this season against last, committed dollars, collected so far, cards that failed, passes cancelled, and **renewal**: of last season's passes, how many renewed, expired, not yet asked (what Renewals does today). Housecall Pro's membership retention is the same idea. *Ready:* yes from pass jobs, lines and payments. Note the app does not auto-renew on its own (see `CLAUDE.md`, Season Pass), so "not yet asked" must stay meaningful.
11. **"Which pass visits are still unplaced?"** Visits waiting on a day or a timing preference, by window. *Ready:* yes; overlaps with Schedule, so likely a tile and a link, not a report.

#### Team

12. **"How is each truck doing?"** Per person: visits completed, revenue on those visits, average per visit, visits not done and why, late visits. *Filters:* date range, person. *Ready:* yes for visits and revenue. **Not ready for hours or revenue per hour:** there is no clock in and out. Housecall Pro and ServiceTitan also show conversion and recalls; we have no recall flag (**missing**). Admin only; keep the owner-only rule from `docs/ROLES.md`.

#### Not recommended now

Profit and job costing (no costs stored; Jobber needs expenses and tracked labour for it too), timesheets and GPS (no clock), customer satisfaction scores (no feedback stored), taxation report (matters only when sales tax is on; `settings.billing.collectsSalesTax` exists, so add later only if she turns it on), benchmarks, AI custom reports, a revenue heat map, and Jobber's delete log.

### The five that matter most, and why

1. **Who owes us, and how late (report 2).** Money you have earned and not collected is the one number every source puts on the weekly list: SCORE's debtor list and aging schedule, and Jobber's aged receivables and cash flow widget. For a business that invoices after the visit and offers check and Venmo, this is where cash leaks. Data is ready.
2. **Money in by month, this year against last (report 1).** It is the number she looks at today, every vendor guide lists weekly revenue first, and it must be made right (one clock for "when money counts") before anything else is trusted.
3. **What kind of work earns the money (report 4).** The question a seasonal shop acts on: which of turn-ons, repairs, blowouts and installs, and which towns, are worth chasing. Housecall Pro's job-type grouping and Jobber's products and services report both exist for this reason. Ready from line items.
4. **Quotes and requests turning into work (report 7).** Installs are the highest-ticket service and go through quotes. Jobber's Quotes report puts the conversion rate at the top; the vendor KPI guides list close rate and conversion. The app's new quote and request tables were built for this and the data is ready.
5. **How the Season Pass is doing, including renewal (report 10).** It is the one thing this business sells that the other tools treat as "memberships", where Housecall Pro tracks net new and retention. It is your recurring revenue and it is already half on screen. Ready.

Close behind: the customer call list (report 8, cheap and pays back), and the per-person list (report 12). Lead source (report 9) waits for data.

### How it could be laid out (for her to react to, not decided)

A home page of Reports with the current tiles trimmed to the money-and-owed story, then a short list of reports (Money, Work, Customers, Season Pass, Team) each opening to a table with a date range at the top, a few filters, a total row and an **Export CSV** button. Jobber emails its CSV; the app already downloads one from lists. Scheduled email of a report is optional and later.

---

## The questions to answer before a design (six, one at a time)

1. **When does a dollar count?** Jobber counts revenue at invoice sent; this app's `charge` rows count at the day money arrived; Housecall Pro's "completed revenue" counts when the job is marked complete. *Recommended answer:* money in is counted the day it is paid; work done is counted the day the visit is completed; the two are shown as separate numbers and never mixed in one bar. The old Jobber history is labelled as invoiced, or restated to paid date if the data allows.
2. **Who looks at Reports, and when?** Today it is admin only. *Recommended:* keep it admin only; one weekly look (Monday) and a season-end look, so the page opens on "this week and this season", not "this month".
3. **Do you want a goal?** Housecall Pro's pace card needs a revenue target. *Recommended:* yes but later; first show last year's same-date pace as the target, so nothing needs to be typed in or invented.
4. **Do you want costs and profit?** No costs are stored. *Recommended:* not now. Revenue by service, with line prices only, and revisit when you decide to enter materials and hours. Do you track materials and labour somewhere else?
5. **Do we restate the Jobber history?** Last year's bars come from the Jobber mirror (by invoice month). *Recommended:* keep it, labelled "from Jobber, by invoice date" until the mirror is retired, and do not compare it to the app's paid-date figures without saying so.
6. **Export and email: how?** *Recommended:* a CSV button on every report table that downloads at once (the existing list export), with no emailed copies or schedules at first. Ask whether you want a Monday morning summary email later.

(Not asked, but a separate small decision: whether the "how did you hear about us" question goes on the booking form, since lead-source reporting depends on it.)

---

## Sources

- Jobber: [Reports basics](https://help.getjobber.com/en/articles/reports-basics/), [Invoice and payment reports](https://help.getjobber.com/en/articles/invoice-and-payment-reports/), [Projected income](https://help.getjobber.com/en/articles/projected-income-report/), [Visits](https://help.getjobber.com/en/articles/visits-report/), [One-off jobs](https://help.getjobber.com/en/articles/one-off-jobs-report/), [Recurring jobs](https://help.getjobber.com/en/articles/recurring-jobs-report/), [Requests](https://help.getjobber.com/en/articles/requests-report/), [Quotes](https://help.getjobber.com/en/articles/quotes-report/), [Products and services](https://help.getjobber.com/en/articles/products-and-services-report/), [Team productivity](https://help.getjobber.com/en/articles/team-productivity-report/), [Clients](https://help.getjobber.com/en/articles/clients-report/), [Lead source](https://help.getjobber.com/en/articles/lead-source-report/), [Client re-engagement](https://help.getjobber.com/en/articles/client-re-engagement-report/), [Insights dashboard](https://help.getjobber.com/en/articles/insights-dashboard/), [Business health topic](https://help.getjobber.com/en/topics/business-health/), [Job costing](https://help.getjobber.com/es/articles/job-costing/).
- Housecall Pro: [Business Insights](https://help.housecallpro.com/en/articles/8265223-reporting-business-insights), [Tech leaderboard](https://help.housecallpro.com/en/articles/16771982-tech-leaderboard), [Dashboard reports overview](https://help.housecallpro.com/en/articles/690728-dashboard-reports-overview), [Job costing reports](https://help.housecallpro.com/en/articles/6596631-job-costing-reports), [KPI guide](https://help.housecallpro.com/en/articles/9715404-utilizing-kpis-for-operational-efficiency-in-home-services-businesses).
- ServiceTitan: [Technician scorecards](https://help.servicetitan.com/docs/technician-scorecards), [Measure performance](https://help.servicetitan.com/docs/measure-performance-make-decisions-1).
- SCORE: [Track your cash flow weekly](https://midlands.score.org/blog/track-your-cash-flow-weekly), [Cash flow strategies](https://cleveland.score.org/blog/strategies-improve-cash-flow), [Collecting money you are owed](https://www.score.org/naples/resource/article/how-collect-money-you-are-owed).
- In this repo: `src/app/(admin)/admin/_screens/ReportsScreen.tsx`, `RevenueScreen.tsx`, `revenue-model.ts`, `home-model.ts`, `src/lib/admin/metrics.ts`, `src/lib/admin/shape.ts`, `src/db/schema.ts`, `docs/DATA_MODEL.md`, `docs/DESIGN.md` ("Charts", "Tables"), `docs/ROLES.md`.

Not verified: any Jobber, Housecall Pro or ServiceTitan page not named in the source list; plan tiers (the pages say "some reports need a higher plan" without naming them); the Housecall Pro and ServiceTitan details that came from search summaries only; whether the live data fills the old `Quote` tile.

---

## Decided Dec 16 2026 (from Jobber and the research; the owner delegated)

The owner's answer to the six questions was "I dunno, look at Jobber", so these follow Jobber and the recommended answers above. They are what the Storybook prototype (`Admin/Reports`, `src/app/(admin)/admin/_screens/design/reports/`) is built on. Nothing is wired.

1. **When a dollar counts.** Money in is counted the day it is paid. Work done is counted the day the visit is complete. The two are never mixed in one figure or one bar, and every report page says in one line how it counts.
2. **Who sees Reports.** Admin only, as today. A tech has no Reports.
3. **No goal or target.** "Pace" is this year against last year at the same date.
4. **No costs or profit.** Work by service and town is revenue, never profit.
5. **Jobber-era history stays**, labelled as from Jobber by invoice date, and is never silently compared: the Money in page names Jobber's months in a notice and in a "Counted by" column, and the home chart says it under the bars.
6. **Every report table** has a date range, the Columns control and an Export button that downloads a CSV at once (the existing `DataGrid` export). No emailed or scheduled reports.
7. **First report to build for real:** "Who owes us" (Jobber's Aged receivables).

Added the same day, the owner: **"I like seeing money month over month."** So the Reports home leads with a month-by-month money chart (the last 12 months, each beside the same month a year earlier, the month in progress marked "so far"), its heading is the link to Money in, and Money in opens By month with each month's change against the month before and against the same month last year.

Also settled by the product since this research was written: a Season Pass carries on by itself once its visits are finished (Dec 16 2026), so the Season Pass report has no renewal offer and no "not yet asked". A pass of last season carried on, has a visit still ahead, or was canceled.

### What the prototype had to choose (for the owner to approve)

- **Report names:** Money in; Who owes us; Work by service and town; Quotes and requests; Season Pass. Groups: Money, Work, Customers, Season Pass (Team has no report designed, so it is not listed).
- **Age bands:** Not yet due; 1 to 30 days; 31 to 60 days; Over 60 days. A complete job with no invoice has no due day, so it sits in Not yet due and reads "No invoice".
- **Who owes us has no date range:** it is "as of today", as Jobber's Aged receivables is. The Season Pass report compares seasons, not dates.
- **A month that is not over** is never given a percent: it reads "so far" and "Month not over".

### After the owner's review (Dec 16 2026, the same day)

- She approved the pictures of the Reports home, the money report and the unpaid report, and said yes to printing the dollar amount above each bar (this year's bars only).
- **She rejected the report names above and asked for Jobber's own.** Groups: Financial reports, Work reports, Client reports. "Money in" is **Revenue**, "Who owes us" is **Aged receivables**, "Work by service and town" is **Products and services** (the By town switch stays), "Quotes and requests" is **Quotes**, Season Pass stays (under Work reports).
- Built for real: the Reports home, Revenue and Aged receivables (`/admin/reports`, `/admin/reports/revenue`, `/admin/reports/aged-receivables`). Products and services, Quotes and Season Pass stay Storybook prototypes until she has reviewed their pictures.
