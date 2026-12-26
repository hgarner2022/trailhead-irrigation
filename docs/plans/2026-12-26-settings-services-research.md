# Settings, Services: research and redesign (Dec 26 2026)

Hannah, looking at the live Settings, Services: "I think we should clean this up too. Make sure everything's there. I don't understand what active and online and all
these things are." Then: "we should be able to add another service ... or delete a service", "No idea what this means" (the Season Pass timing block), and
"These are line items, right?". Later the same day: "make all these changes and merge please then review", so this is built on the live page, not only in Storybook.

## 0. Two short answers first

**"These are line items, right?"** Almost. A service is the menu entry (its name, what's included, its price). When a job is sold, the service is copied onto the job
as a line item, and the line keeps what it was sold at; editing the service later never rewrites an old job or invoice.

**What the Season Pass timing does.** When someone buys a Season Pass, each visit either gets an exact day and time right away, or only a Preference (Early season,
Our recommended, Late season) with the day set later. "Pick a day within 14 days" is the cut-off: a visit that can be booked now, or within 14 days, gets its exact day at
purchase; anything further away gets a Preference. "Our recommended from / to" (May 1 to May 15) says which spring turn-on days count as "Our recommended"; the days
before are Early season and the days after are Late season.

## 1. What each field is, and where it is read

One plain sentence each, then every place the value is used. "Row" means the service's row in the database, which is what this screen edits.

| Field (old label) | What it is | Where it is read |
|---|---|---|
| Name | What the office calls the service. | Settings; the office's New job list; Add a line; new quotes and requests; `services.list`. **Not** the booking form (it has its own fixed name per service), **not** a booked job's line for the main kinds (a repair's line is always "Repair"), **not** emails and texts (they say "repair", "spring turn-on"), **not** the website. |
| What's included | A few sentences on what the visit covers, with no price in it. | The booking form's card and the account's offer cards (sentences about quotes or return visits are left out there); the office's New job; copied onto the line at the sale, and that copy shows on the customer's visit page, pass page, pay page and approved quotes. Not in emails, not on the website (its pages are typed). |
| Price | What it costs, in whole dollars. | Booking form; account offers; New job; Add a line; the sale; the Season Pass's visit prices; the website's prices, `/pricing.md` and `/llms.txt`; the public agent endpoint. |
| Fixed / Hourly | Whether the price is for the visit or for each hour. | How the price reads everywhere ("$145 an hour"); the website's hourly rate. It never changes how a line's money is added up: hours and parts are lines the office adds. |
| Included zones, Per extra zone | The zones the price covers, and the price of each zone past them. | Same places as Price. |
| Minutes | How long a visit takes up on the schedule. | The times offered to customers and the office; the visit's length when it is made; New job. **Customers see it** on the booking form's card ("$145 an hour · 2 hr", "About 2 hours") and through the public endpoint; the website states it for the turn-on only. Never said in emails or the account. |
| Online (Book a day / We quote / Off) | Whether a customer can book it online, can only ask for a quote, or cannot see it. | The booking form's two lists; `bookings.create`; the days offered; the customer's own Reschedule. |
| Active | Whether the service is offered at all. Off: nobody can book it or add it to a new job; old jobs keep it. | Dropped from every customer catalogue; New job; refused by lines, jobs, quotes, requests, visits and bookings. |
| Bookable from / to | The dates in the year a visit may fall in (they repeat every year). | Days offered; the office's "outside its dates" warning; booking refusal; account offers; the Season Pass's seasons. |
| Taxable | Whether sales tax applies to it. | Copied onto each line; tax is only added when Billing collects sales tax. Season Pass lines are never taxed. |
| Checklist | What the crew ticks off on each visit. | Copied to each visit the first time its checklist opens or at Mark complete. |
| Season Pass timing (3 values) | See section 0. | The booking form's pass path, Add July inspection, the scheduler. |

### "Make sure everything's there": used somewhere, but NOT editable here

1. **The name customers see on the booking form**, each service's **photo**, its **place in the list**, whether it asks for zones and its extra questions. They are a
   fixed list in code (`PRESENTATION`, `src/lib/booking/services.ts`). Renaming a service in Settings does not rename it for customers.
2. **The line name** on a job and invoice for the main kinds ("Repair", "Spring turn-on", "Fall blowout", "Installation": `LINE_NAMES`, `src/lib/jobs/lines.ts`) and the
   **words in emails and texts** ("your spring turn-on", `KIND_NAME`).
3. **Whether a customer is shown the length.** There is no switch. Hannah asked for repair to show no length: today the booking card still says "2 hr" for repair. See
   the open questions.
4. **Zone bands** (which zone counts a row covers) and a service's **kind** (turn-on, repair, ...). Kinds are a closed list in the database.
5. **The order** of services in the office's New job list.
6. The Season Pass's **fall blowout "Our recommended" days** and the day **next season opens**: saved values with no box on any screen.
7. **The website's wording** about each service (typed on the pages); only its prices come from here.
8. Per-person **"Most per day, by kind"** is editable, but under People, not here.

### Editable here, but with less effect than it looks

1. **Name**, for the reasons in point 1 and 2 above.
2. **Checklist on "Water efficiency and drip" and "Larger sprinkler repair".** A visit takes its checklist by kind, so these two are never used on a visit (a water
   efficiency visit takes the consultation's list, a larger repair the repair's). This is a bug to fix separately (`visit.service_id` is never written).
3. **Price on a "We quote" service** (water efficiency, $145): customers never see it; only the office does.

## 2. What the three products do

Read from their public help pages on Dec 26 2026 (URLs at the end). "Not confirmed" means the page did not say.

- **Jobber (Pricebook, formerly Products & Services).** A compact table; you select a row to open one item. A service has Name, Description, an image, cost and price,
  "Exempt from tax". Online booking is its own switch inside the service ("Online booking", "Service duration"). Customers see an "estimated price and duration".
  Hourly work is a separate Labor list. Work that needs a quote goes through a request form or an "assessment" booking. Delete is in the row's menu, and Jobber says:
  "Editing or deleting an item doesn't change line items already on quotes, jobs, or invoices." Whether Jobber has an archive is not confirmed.
- **Housecall Pro (Price Book).** Categories, then services; Edit opens the full form. Fields: Service Name, Description, Unit (per hour, per job, ...), Service Price,
  Taxable, an "Online Booking" switch, Service Duration, and "Book This Service As" Job or Estimate. Showing prices online is one switch for the whole account. Delete
  exists; deactivate is not mentioned.
- **ServiceTitan (Pricebook).** A dense table with a full edit form. Has an "Active" switch and **no delete**: "Items aren't typically deleted in ServiceTitan for
  historical reporting purposes." Online booking is set up somewhere else entirely.

What they share: a **compact list, one item opened at a time**; "offered online" is **one plain switch**; "we quote this" is a **way of booking**, not a price of 0;
and old jobs are never changed by editing or removing a service.

One honest difference from this design: all three keep "online" and "active/deleted" as separate controls. Jobber and Housecall Pro can, because their second control is
Delete. We keep history by never deleting a used service, so our second control would be the "Active" box Hannah could not read. One choice with four plain answers
covers both, with no change to the data. If she prefers two controls, the alternative is a switch "Offered" plus the online choice; the data is the same either way.

## 3. What was wrong with the live screen

1. **Two overlapping switches.** "Online" (Book a day / We quote / Off) and "Active" both answer "where can someone get this?". A service could be Online: Off and
   Active: on (office only), or Active: off (nowhere), and the screen did not say which was which.
2. **Every service was an open form at once.** A dozen services of a dozen fields each: a very long page, worse on a phone.
3. **Jargon.** "A service with zone bands is one row; an edit changes every band." "How long a visit holds the day." "Both open is all year; an end before the start
   wraps New Year." "A visit whose window is open now or opens within this many days takes an exact day. Any other takes a timing preference."
4. **"Price 0 / Fixed"** on a service with no price (Core aeration): it read as free.
5. **The hourly price** was a small unlabeled select beside the price box.
6. **No sign of what a customer will see.**
7. **No way to add or remove a service.**
8. **The Changes list showed other entries' changes** (a People line under Services). A plain bug: see section 7.

## 4. The design (built)

- **A short list.** One line a service: its name, then the price in words, the length and its dates ("$145 up to 8 zones, then $10 a zone · 1 hr to 2 hr · Apr 15 to May
  31"), and where it is offered at the right. Tap a line to open that service; opening another closes it. (All three products do this.)
- **One choice, "Where it is offered"**, in place of Online and Active:

  | The choice | Means | `active` | `bookable` | `quote_only` | Old screen |
  |---|---|---|---|---|---|
  | Customers book it online | On the booking form with its price; a customer picks a day and time | true | true | false | Online: Book a day, Active on |
  | Customers ask for a quote online | A customer can ask; nothing is booked until a quote is sent | true | false | true | Online: We quote, Active on |
  | Office only | Not online; the office can still add it to a job or quote | true | false | false | Online: Off, Active on |
  | Not offered | Nobody can book it or add it to a new job; past jobs keep it | false | (the API sets false) | left as it is | Active off |

  No data changes: the choice writes the same two fields through the same save. Combinations that do not map cleanly: (a) an old row with **both** `bookable` and
  `quote_only` on reads as "Customers ask for a quote online" (the API has refused to create that state for some time; this is how the booking form already reads
  it); (b) a row that is not active reads "Not offered" whatever its other two flags hold, and choosing another answer sets them. Turning a service back on from
  "Not offered" needs the choice made again, because switching off has always cleared `bookable` (unchanged behaviour).
- **Plain headings inside the open service:** Name and what's included (Name, What's included, and "On the booking form": what the booking form shows for the service as
  edited), Where it is offered, Price, Time on the schedule, When it can be booked, Crew checklist, Remove service.
- **Price.** "Fixed / Hourly" is a labeled two-way switch ("Charged"), and the box is named "Price an hour" when hourly. A service with no price shows an empty box and
  "No price yet. Customers see 'Price set at the visit'." (the booking form's existing words), never 0. A quoted service with no price shows "Quoted. Each job gets its
  own price."
- **Season Pass** is its own titled list under the services, in plain words (strings below).
- **Add a service** and **Remove service** (section 6).
- Every field the old row had is still here. The saved change log is not rewritten; lines that were stored as "X online" and "X active" are shown as "X offered online"
  and "X offered".
- One block does the list: `SettingsList` gained an opt-in "one row open at a time" mode (`openId`, `onOpenChange`, `summary`, `quiet`). Nothing else was added to the
  library.

## 5. Strings that are new or changed (for Hannah's approval)

| Where | Was | Now |
|---|---|---|
| Entry's line | What each visit includes, costs and holds on the schedule. A service with zone bands is one row; an edit changes every band. | What you sell: the price, how long a visit takes, and where customers can get it. |
| Button | (none) | Add a service |
| Row status | (none; "Not active" in the quiet line) | Book online · Quote online · Office only · Not offered |
| Headings | (none) | Name and what's included · Where it is offered · Price · Time on the schedule · When it can be booked · Crew checklist |
| Choice label | Online; Active | Offered |
| Choice answers | Book a day · We quote · Off; Active box | Customers book it online · Customers ask for a quote online · Office only · Not offered |
| Under the choice | A day to book, a quote, or not offered online; Off, and it is offered nowhere | It is on the booking form with its price. A customer picks a day and time. / A customer can ask for it online. Nothing is booked until you send a quote. / Customers do not see it online. You can still add it to a job or a quote. / Nobody can book it or add it to a new job. Past jobs and invoices keep it. |
| Preview | (none) | On the booking form · Customers do not see this service online. · The booking form has no card for this service yet. · Listed under "Need a quote? Request one", with no price and no length. |
| Price | Price; unlabeled Fixed/Hourly select | Charged: Fixed / Hourly · Price / Price an hour · You add the hours and parts to the job · No price yet. Customers see "Price set at the visit". · Quoted. Each job gets its own price. |
| Taxable hint | (none) | Sales tax is added only when Billing collects it |
| Minutes hint | How long a visit holds the day | How long a visit takes on the schedule. Customers see "About 2 hours". |
| Dates hint | Visits fall between these dates every year. Both open is all year; an end before the start wraps New Year. | The dates repeat every year. Leave both open and it can be booked all year. |
| Checklist hint | What the crew ticks off on each visit. Each visit gets its own copy, so changing it leaves past visits as they were | What the crew ticks off on each visit. Changing it leaves past visits as they were. |
| Remove | (none) | Remove service · Remove {name}? · If it has been on a job, a quote or a request, it is kept and set to Not offered, so past jobs and invoices still name it. If it has never been used, it is deleted. · {name} deleted. · {name} has been used, so it is kept and set to Not offered. · Save or discard your changes first. · {name} has not been saved yet. It leaves the list. |
| Empty list | Services come from the catalogue the site sells; none have been loaded. | Add the first thing you sell. |
| Season Pass title | Season Pass timing · When a pass visit takes a day and when a preference | Season Pass · How a customer who buys a Season Pass gets a day for each visit. |
| Season Pass, days | Pick a day within [14] days · A visit whose window is open now or opens within this many days takes an exact day. Any other takes a timing preference. | Picking the day · Customer picks the day [14] days ahead · A visit that can be booked now, or within this many days, gets its exact day and time picked when the pass is bought. A visit further away gets a Preference instead, and we set the day about two weeks before. |
| Season Pass, span | Our recommended from / Our recommended to · The turn-on's recommended days. The days before are Early season, the days after Late season. | Spring turn-on Preference · The three choices a customer sees: Early season, Our recommended, Late season · Our recommended starts / Our recommended ends · The days before are Early season. The days after are Late season. |
| Change log | {name} online from Off to Book a day · {name} active from Yes to No | {name} offered online from No to Customers book it · {name} offered from Yes to No |
| Empty Changes list (every entry) | Every edit to the people, services, billing and messages is listed here with who made it. | Every edit made here is listed with who made it. |
| A text about a visit of an added service | "your other" | "your visit" |

Kept as they were: Name, What's included, Included zones, Per extra zone, Minutes, Bookable from, Bookable to, Taxable, Fixed, Hourly, Quoted, Our recommended, Early
season, Late season, Preference.

## 6. Add and remove a service

**What Jobber does:** "Create Service" adds one; Delete is in the row's menu and never changes lines already on quotes, jobs or invoices. ServiceTitan has no delete at
all, only Active off.

**What existed:** `services.create` (API only, no screen), `services.update`, `services.deactivate` (switch off). No delete.

**Built in this PR, limited to what is safe:**

- **Add a service** puts a new service on the screen (name, what's included, price and Fixed or Hourly, minutes, dates, taxable, checklist) and Save creates it through
  `services.create`. It is always kind **"other"**, the one kind with no season, no zone bands and no fixed line name, so nothing keyed on a kind reads it (the Season
  Pass prices, the website's prices and the booking form's cards are untouched). Its key is made from its name. It can be **Office only** or **Not offered**: the
  office can add it to a job, a line or a quote, and it is scheduled like any visit (it counts against each person's "other visits" per day).
- A job sold from an added service is named by the service ("Drip check"), not "Other" (`lineNameOf`), and Reports names it the same way. A text about its visit says
  "your visit" instead of "your other".
- **Remove service**: a new handler, `services.delete` (`DELETE /services/{id}/row`, admin only, a tech is refused). It deletes a service **only** when no line, visit,
  request or quote names it **and** it is not one of the built-in services the code reads by key. Otherwise the screen switches it to Not offered (the existing
  `services.deactivate`). The dialog says both outcomes before, and the bar says which happened. Both add and delete write a change log line.
- **No migration.** No existing row is altered.

**Not built, and why:**

1. **An added service cannot be offered online.** The booking form shows a fixed list of cards (name, photo, questions) written in code. To let a new service be
   booked or quoted online, those card facts must become data on the service (an additive migration: booking name, photo, asks-for-zones, order) and the form must read
   them. Medium: about 2 to 3 days with the booking form's tests and end-to-end walk.
2. **A new kind, zone pricing or zone bands for an added service.** Kinds are a closed list in the database (a migration to add one) and are wired into per-person
   daily limits, the season dates, line names and message words. An added service has one price (fixed or hourly). Large; only worth it if she needs a new seasonal,
   per-zone service.
3. **Deleting a built-in service.** They can only be set to Not offered, because the pass, the website prices and the booking form read them by key.
4. **Showing no length to customers for one service** (her repair request): needs one additive column (`show_length`) or a decision that no length is ever shown.
   Small, about half a day, once she answers question 2 below.
5. **Editing the customer-facing name, photo and order** (section 1, "not editable here"): the same work as point 1.

## 7. Service area, and the Changes list

- **Several ZIP codes in one box.** A town's box takes several ZIP codes separated by commas (or spaces), and the screen gives no hint of it: the entry deliberately has
  no helper line ("those words are the owner's to give", `settings-tabs/ServiceArea.tsx`). Proposed hint, for her approval: "Separate ZIP codes with commas."
- **Towns cannot be added.** The six towns are a fixed list in code (`TOWN_NAMES`), also used by the address check, the city pages and the map. The screen does not say
  so. Proposed line: "To add a town, ask us: it also needs its page on the website." Not built: adding a town is a data change plus a website page.
- **The Changes list was a bug, now fixed** (its own commit). Every entry was handed the whole change log (`changes={state.changes}` in each tab), so People lines
  showed under Services and Service area. The log row has no column saying which entry it belongs to, so the fix reads it from the line's words
  (`settings-tabs/change-entry.ts`, with tests): each entry now lists only its own. Lines about settings that have no entry on this screen (old buffer and town-order
  lines, booking limits) are no longer listed anywhere on the screen; they are still in the database and in `GET /api/v1/settings/changes`.

## 8. Open questions for Hannah

1. **One choice or two?** We merged "Online" and "Active" into one question with four answers. The other products use two switches. Keep the one choice?
2. **Should customers ever see how long a visit takes?** Today the booking form shows it for every bookable service (repair says "2 hr"). You asked for repair to show
   none. Hide it for repair only, or for every service?
3. **Should a service you add be bookable online?** Today an added service is for the office only. If yes, we need a photo and a customer-facing name for each, and
   that is the next piece of work.
4. **Are the new words right?** Section 5 lists every one.

## Sources

Fetched Dec 26 2026:
- Jobber: https://help.getjobber.com/hc/en-us/articles/115009735848-Products-Services-List · https://help.getjobber.com/en/articles/pricebook/ ·
  https://help.getjobber.com/hc/en-us/articles/13808363916951-Online-Booking
- Housecall Pro: https://help.housecallpro.com/en/articles/5090568-price-book-services-guide · https://help.housecallpro.com/en/articles/8330061-online-booking-faqs ·
  https://help.housecallpro.com/en/articles/11473210-getting-started-with-online-booking
- ServiceTitan: https://help.servicetitan.com/docs/add-services-to-your-pricebook · https://help.servicetitan.com/v1/docs/edit-pricebook-items

Search snippets only (not opened): Jobber Business Hours, Housecall Pro Materials guide, ServiceTitan Scheduling Pro and Manage bookings. The pages were read through a
summariser, so quoted labels are as it reported them. Not confirmed from any page: whether Jobber has an archive, whether a used item can be deleted in Housecall Pro
without effect on old jobs, and whether any of the three can hide the price of one service.
