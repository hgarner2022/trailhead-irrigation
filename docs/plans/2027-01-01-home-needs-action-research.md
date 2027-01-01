# Home's Needs action: research and a design to review

January 1, 2027. Hannah approved the split the same day ("Sure. Sounds good.", then "Yes, build it" on the pictures) and it is live on Home: website bookings are news. Still not built from section 4: reading only open alerts, and a dismissed Late row coming back.

## The problem, in numbers

On the simulated season (211 Season Pass customers, one year), Home's Needs action held **353 rows** on November 2:

| Row | Count | Why it is there |
|---|---|---|
| New Season Pass | 211 | One per pass sold. Nothing clears it but Dismiss, one at a time. |
| Customer change (booked, moved, canceled) | 43 | News. Nothing clears it but Dismiss. |
| Card failed | 34 | 17 customers, shown twice each (this year's pass and next year's). |
| Complete, unpaid | 27 | Real work. Leaves when paid. |
| Card not charged | 21 | Real work. Leaves when charged. |
| Card expiring | 12 | Real work. Always says "just now", so it sits on top. |
| Invoice past due | 5 | Real work. Leaves when paid. |

So 254 of 353 rows (72 percent) are news, not work. The 99 real ones are buried under them.

## How it works today (read from the code)

- One flat list, newest first. No sections, no counts, no limit, no "clear all".
- **Rows that leave by themselves** when the fact changes: Late, Unscheduled, Complete unpaid, Card not charged, Invoice past due, Card failed, Card expiring, Waiting on customer, Quote request, Customer text, Time off request.
- **Rows that leave only on Dismiss:** New Season Pass, Customer change (every website booking, every move, every cancel), Quote decided, Deposit, Pass canceled, Text not delivered.
- Only Late ages out (14 days).
- `docs/UX_PATTERNS.md` already says Home should fit one laptop screen and be ordered by what is due first. The live list does neither.

## What Jobber and Housecall Pro do

**Jobber's Home "To do"** is a short list of *types*, not records: New requests, Assessment completed, Changes requested, Approved quotes, Action required jobs, Requires invoicing jobs, Awaiting payment invoices, Past due invoices. Tapping one "opens the list of work items that fall into that status". Urgent ones are "highlighted and moved to the top". There is **no dismiss**: an item leaves when the work moves on ("Creating an invoice for this job will remove it from this status").

**News is somewhere else in Jobber.** A new booking, a client message, a saved card and a payment go to the **Activity feed** behind the bell, and to notifications. They are never To do items.

**Housecall Pro's homepage "Open items"** is the same idea: Open estimates, Open invoices, Unscheduled jobs, each a count with a dollar total, each opening its list.

We already made this decision once, for the phone app (settled Dec 2, 2026, `docs/plans/2026-12-02-field-app-holistic-design.md`): one line per kind with its count, urgent first, opening the list. The office Home never got it.

## The design

### 1. Needs action is one line per kind

Each line is the kind, how many, and the money where there is money. Most urgent on top. A line opens to its rows in place, and each row keeps the one button it has today.

```
Needs action
  Card failed            17 customers   $1,840    ›
  Card not charged       21 visits      $2,265    ›
  Complete, unpaid       27 visits      $2,910    ›
  Invoice past due        5 invoices      $640    ›
  Card expiring          12 customers             ›
```

The counts are the simulation's; the dollar figures in this sketch are examples only.

A kind with nothing in it is not shown. With nothing at all: "Nothing needs you." as today. Inside a kind, the longest waiting is first.

Order, top to bottom: Customer text, Late, Card failed, Invoice past due, Card not charged, Complete unpaid, Waiting on customer, Quote request, Time off request, Unscheduled, Card expiring, then the system rows (texts paused, a task needs a retry).

### 2. News moves to "Updates"

New Season Pass, a customer booked, moved or canceled, a quote approved or declined, and a pass canceled are news. They move out of Needs action into a second, folded list under it:

```
Updates   12 new                                   ›
```

Opened, it is the same rows as today, newest first, each opening its record. Nothing to dismiss: an update is "new" until the list has been opened, and it drops off after 14 days (the number Late already uses; it would be a setting). This is Jobber's Activity feed, kept on Home so nothing is hidden behind a new icon.

### 3. Dismiss mostly goes away

A work row leaves when the work is done, as in Jobber. Dismiss stays only on the two rows nothing else can clear: Text not delivered and the Deposit to refund by hand.

### 4. Small fixes that ride along

- **One Card failed row per customer**, not one per pass (17 rows, not 34).
- **Card failed and Card expiring name the customer**, not the pass number ("Devon Hale's card didn't go through").
- **Card expiring shows no "just now"**, and sorts by how soon the card expires.
- **A dismissed Late row comes back** if the visit is moved and goes late again. Today it never returns.
- **Bug:** the Open customer button on two rows goes to the Schedule. (The row itself opens the customer.)
- **Speed:** Home reads every alert ever dismissed, forever. Reading only the open ones, and the last 14 days of updates, stops that growing.

## What this changes that was decided before

- Nov 18, 2026 (`admin-holistic-design.md` 5.1) asked for "a row for every online booking" in Needs action. Here a booking is an Update instead.
- Nov 14, 2026 (`jobs-to-be-done.md`) said every row has a Dismiss. Here almost none do.

## Questions for Hannah

1. **Should news leave Needs action and sit in a folded Updates list?** This is the big one. My recommendation is yes: it is what Jobber does and it takes the list from 353 rows to 5 lines.
2. **Is a website booking news, or work?** If Ryan must look at every online booking before the day, it could stay a Needs action line ("New bookings 3") that clears when the visit is opened. My recommendation: news, because the visit is already on the Schedule with its time.

## After her answers

A Storybook prototype of Home at 1280 and 375 on the simulated year's data, for her review, before anything is wired.

## Sources

- Jobber, Home in the Jobber app: https://help.getjobber.com/en/articles/home-in-the-jobber-app/
- Jobber, Navigating Jobber: https://help.getjobber.com/en/articles/navigating-jobber/
- Jobber, Jobs list page and key metrics: https://help.getjobber.com/en/articles/jobs-list-page-and-key-metrics/
- Housecall Pro, Homepage overview and FAQ: https://help.housecallpro.com/en/articles/6974306-homepage-overview-and-faq
- Our own: `docs/plans/2026-12-02-field-inbox-research.md`, `docs/plans/2026-12-02-field-app-holistic-design.md`, `docs/UX_PATTERNS.md` "Home", `docs/plans/2026-12-31-season-simulation.md`
