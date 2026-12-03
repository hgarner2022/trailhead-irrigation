# Press-through record, Dec 2 2026

Playwright pressed through the team phone app in Storybook (`node scripts/field-press-through.mjs <ryan|tech> <width> <height>`), one screenshot per step. Ryan and the tech, at 375x812 and 1440x900 (the app is a centred phone frame at 1440), and again at 320x640. Nothing was edited between steps; a step is PASS when the thing pressed did what the design says. N/A is a step the role does not have (a tech has no Jobs tab, no people control). Data is the office sample world; nothing is sent.

## ryan-375

| # | Step | Pressed | Seen | Result | Screenshot |
|---|---|---|---|---|---|
| 1 | home | Open the app (Ryan) | Home: Today's money, the next-visit card with On my way inside it, People, Needs action | PASS | [01-home.png](ryan-375/01-home.png) |
| 2 | on-my-way | On my way (in the card) | The stop opened with the Active pill and Mark done | PASS | [02-on-my-way.png](ryan-375/02-on-my-way.png) |
| 3 | stop | (nothing: the stop) | Street, customer, service, Active, Directions, Call, Text, gate code line | PASS | [03-stop.png](ryan-375/03-stop.png) |
| 4 | mark-done | Mark done | How is this paid?: amount, method rows, pinned Charge | PASS | [04-mark-done.png](ryan-375/04-mark-done.png) |
| 5 | charge | Charge $95 | $95 paid Card. Receipt texted to Christopher. New job New quote Next visit 100 Briggs St | PASS | [05-charge.png](ryan-375/05-charge.png) |
| 6 | paid | (nothing: Paid) | Paid: $95 paid, method, receipt, next visit, New job / New quote offered | PASS | [06-paid.png](ryan-375/06-paid.png) |
| 7 | new-job-for-customer | New job (on Paid) | New job sheet with Christopher Bishop and 206 Coal Creek Dr already chosen, no customer step | PASS | [07-new-job-for-customer.png](ryan-375/07-new-job-for-customer.png) |
| 8 | back-to-paid | Close the sheet (Escape) | Back on Paid | PASS | [08-back-to-paid.png](ryan-375/08-back-to-paid.png) |
| 9 | next-visit | Next visit: street | The next stop opened | PASS | [09-next-visit.png](ryan-375/09-next-visit.png) |
| 10 | not-done | Not done | Reason rows | PASS | [10-not-done.png](ryan-375/10-not-done.png) |
| 11 | not-done-pick-day | Could not get in, then Pick a new day | Calendar on the soonest open day with times; Move and text | PASS | [11-not-done-pick-day.png](ryan-375/11-not-done-pick-day.png) |
| 12 | not-done-moved | Move and text | Schedule Thursday, November 12, 2 of 5 complete Today Fri 13 Sat 14 Sun 15 Mon 16 Tue 17 W | PASS | [12-not-done-moved.png](ryan-375/12-not-done-moved.png) |
| 13 | needs-action | Needs action tab | Sections with counts and chips | PASS | [13-needs-action.png](ryan-375/13-needs-action.png) |
| 14 | needs-action-row-action | A row's action | One worded action per row (9 rows); pressed "Mark done" | PASS | [14-needs-action-row-action.png](ryan-375/14-needs-action-row-action.png) |
| 15 | messages-thread | Messages: a conversation | Thread: messages with delivery words, Send a message | PASS | [15-messages-thread.png](ryan-375/15-messages-thread.png) |
| 16 | thread-text | Send a message | The office's composer opened inside the app | PASS | [16-thread-text.png](ryan-375/16-thread-text.png) |
| 17 | search | Search, type Christopher | Customer first, with Call on the row | PASS | [17-search.png](ryan-375/17-search.png) |
| 18 | search-customer | The customer result | Customer page: Call, Text, Directions | PASS | [18-search-customer.png](ryan-375/18-search-customer.png) |
| 19 | call | (Call is a tel: link) | Call is tel:+119705551074 (the phone's dialler); no new window | PASS | [19-call.png](ryan-375/19-call.png) |
| 20 | jobs | Jobs tab | Jobs: title and summary, search, Filter, cards | PASS | [20-jobs.png](ryan-375/20-jobs.png) |
| 21 | job-page | A job card | ‹ Jobs Sprinkler repair Unscheduled for Andrea Dalton · Added Nov 18 Directions Call Text Schedule W | PASS | [21-job-page.png](ryan-375/21-job-page.png) |
| 22 | more-quotes | More, Quotes | Quotes: summary, search, Filter, cards, Remind inside the card; no stat tiles | PASS | [22-more-quotes.png](ryan-375/22-more-quotes.png) |
| 23 | quote-page | A quote card | ‹ Quotes Q-2026-0004 Draft Larger sprinkler repair for Dana Cho · From a request Send a quote Create | PASS | [23-quote-page.png](ryan-375/23-quote-page.png) |
| 24 | schedule-for-directions | Schedule tab | Schedule Thursday, November 12, 2 of 5 complete Today Fri 13 Sat 14 Sun 15 Mon 1 | PASS | [24-schedule-for-directions.png](ryan-375/24-schedule-for-directions.png) |
| 25 | open-a-stop | A visit row | A stop | PASS | [25-open-a-stop.png](ryan-375/25-open-a-stop.png) |
| 26 | directions | Directions | Directions stayed in the app: Schedule 1 to 3 pm 312 Cherry Ave Paul Anderson · Fall blowout Directi | PASS | [26-directions.png](ryan-375/26-directions.png) |
| 27 | people-control | Schedule, People, Everyone | One people control: Me, a person, Everyone | PASS | [27-people-control.png](ryan-375/27-people-control.png) |

## ryan-1440

| # | Step | Pressed | Seen | Result | Screenshot |
|---|---|---|---|---|---|
| 1 | home | Open the app (Ryan) | Home: Today's money, the next-visit card with On my way inside it, People, Needs action | PASS | [01-home.png](ryan-1440/01-home.png) |
| 2 | on-my-way | On my way (in the card) | The stop opened with the Active pill and Mark done | PASS | [02-on-my-way.png](ryan-1440/02-on-my-way.png) |
| 3 | stop | (nothing: the stop) | Street, customer, service, Active, Directions, Call, Text, gate code line | PASS | [03-stop.png](ryan-1440/03-stop.png) |
| 4 | mark-done | Mark done | How is this paid?: amount, method rows, pinned Charge | PASS | [04-mark-done.png](ryan-1440/04-mark-done.png) |
| 5 | charge | Charge $95 | $95 paid Card. Receipt texted to Christopher. New job New quote Next visit 100 Briggs St | PASS | [05-charge.png](ryan-1440/05-charge.png) |
| 6 | paid | (nothing: Paid) | Paid: $95 paid, method, receipt, next visit, New job / New quote offered | PASS | [06-paid.png](ryan-1440/06-paid.png) |
| 7 | new-job-for-customer | New job (on Paid) | New job sheet with Christopher Bishop and 206 Coal Creek Dr already chosen, no customer step | PASS | [07-new-job-for-customer.png](ryan-1440/07-new-job-for-customer.png) |
| 8 | back-to-paid | Close the sheet (Escape) | Back on Paid | PASS | [08-back-to-paid.png](ryan-1440/08-back-to-paid.png) |
| 9 | next-visit | Next visit: street | The next stop opened | PASS | [09-next-visit.png](ryan-1440/09-next-visit.png) |
| 10 | not-done | Not done | Reason rows | PASS | [10-not-done.png](ryan-1440/10-not-done.png) |
| 11 | not-done-pick-day | Could not get in, then Pick a new day | Calendar on the soonest open day with times; Move and text | PASS | [11-not-done-pick-day.png](ryan-1440/11-not-done-pick-day.png) |
| 12 | not-done-moved | Move and text | Schedule Thursday, November 12, 2 of 5 complete Today Fri 13 Sat 14 Sun 15 Mon 16 Tue 17 W | PASS | [12-not-done-moved.png](ryan-1440/12-not-done-moved.png) |
| 13 | needs-action | Needs action tab | Sections with counts and chips | PASS | [13-needs-action.png](ryan-1440/13-needs-action.png) |
| 14 | needs-action-row-action | A row's action | One worded action per row (9 rows); pressed "Mark done" | PASS | [14-needs-action-row-action.png](ryan-1440/14-needs-action-row-action.png) |
| 15 | messages-thread | Messages: a conversation | Thread: messages with delivery words, Send a message | PASS | [15-messages-thread.png](ryan-1440/15-messages-thread.png) |
| 16 | thread-text | Send a message | The office's composer opened inside the app | PASS | [16-thread-text.png](ryan-1440/16-thread-text.png) |
| 17 | search | Search, type Christopher | Customer first, with Call on the row | PASS | [17-search.png](ryan-1440/17-search.png) |
| 18 | search-customer | The customer result | Customer page: Call, Text, Directions | PASS | [18-search-customer.png](ryan-1440/18-search-customer.png) |
| 19 | call | (Call is a tel: link) | Call is tel:+119705551074 (the phone's dialler); no new window | PASS | [19-call.png](ryan-1440/19-call.png) |
| 20 | jobs | Jobs tab | Jobs: title and summary, search, Filter, cards | PASS | [20-jobs.png](ryan-1440/20-jobs.png) |
| 21 | job-page | A job card | ‹ Jobs Sprinkler repair Unscheduled for Andrea Dalton · Added Nov 18 Directions Call Text Schedule W | PASS | [21-job-page.png](ryan-1440/21-job-page.png) |
| 22 | more-quotes | More, Quotes | Quotes: summary, search, Filter, cards, Remind inside the card; no stat tiles | PASS | [22-more-quotes.png](ryan-1440/22-more-quotes.png) |
| 23 | quote-page | A quote card | ‹ Quotes Q-2026-0004 Draft Larger sprinkler repair for Dana Cho · From a request Send a quote Create | PASS | [23-quote-page.png](ryan-1440/23-quote-page.png) |
| 24 | schedule-for-directions | Schedule tab | Schedule Thursday, November 12, 2 of 5 complete Today Fri 13 Sat 14 Sun 15 Mon 1 | PASS | [24-schedule-for-directions.png](ryan-1440/24-schedule-for-directions.png) |
| 25 | open-a-stop | A visit row | A stop | PASS | [25-open-a-stop.png](ryan-1440/25-open-a-stop.png) |
| 26 | directions | Directions | Directions stayed in the app: Schedule 1 to 3 pm 312 Cherry Ave Paul Anderson · Fall blowout Directi | PASS | [26-directions.png](ryan-1440/26-directions.png) |
| 27 | people-control | Schedule, People, Everyone | One people control: Me, a person, Everyone | PASS | [27-people-control.png](ryan-1440/27-people-control.png) |

## tech-375

| # | Step | Pressed | Seen | Result | Screenshot |
|---|---|---|---|---|---|
| 1 | schedule | Open the app (tech) | Schedule: next visit card, day strip | PASS | [01-schedule.png](tech-375/01-schedule.png) |
| 2 | on-my-way | On my way (pinned) | The stop opened with the Active pill | PASS | [02-on-my-way.png](tech-375/02-on-my-way.png) |
| 3 | stop | (nothing: the stop) | Street, customer, service, Active, Directions, Call, Text, gate code line | PASS | [03-stop.png](tech-375/03-stop.png) |
| 4 | mark-done | Mark done | How is this paid?: amount, method rows, pinned Charge | PASS | [04-mark-done.png](tech-375/04-mark-done.png) |
| 5 | charge | Charge $95 | $95 paid Card. Receipt texted to Christopher. New job New quote Next visit 153 Weld Coun | PASS | [05-charge.png](tech-375/05-charge.png) |
| 6 | paid | (nothing: Paid) | Paid: $95 paid, method, receipt, next visit, New job / New quote offered | PASS | [06-paid.png](tech-375/06-paid.png) |
| 7 | new-job-for-customer | New job (on Paid) | New job sheet with Christopher Bishop and 206 Coal Creek Dr already chosen, no customer step | PASS | [07-new-job-for-customer.png](tech-375/07-new-job-for-customer.png) |
| 8 | back-to-paid | Close the sheet (Escape) | Back on Paid | PASS | [08-back-to-paid.png](tech-375/08-back-to-paid.png) |
| 9 | next-visit | Next visit: street | The next stop opened | PASS | [09-next-visit.png](tech-375/09-next-visit.png) |
| 10 | not-done | Not done | Reason rows | PASS | [10-not-done.png](tech-375/10-not-done.png) |
| 11 | not-done-pick-day | Could not get in, then Pick a new day | Calendar on the soonest open day with times; Move and text | PASS | [11-not-done-pick-day.png](tech-375/11-not-done-pick-day.png) |
| 12 | not-done-moved | Move and text | Schedule Thursday, November 12, 2 of 4 complete AL Today Fri 13 Sat 14 Sun 15 Mon 16 Tue 1 | PASS | [12-not-done-moved.png](tech-375/12-not-done-moved.png) |
| 13 | needs-action | Needs action tab | Sections with counts and chips | PASS | [13-needs-action.png](tech-375/13-needs-action.png) |
| 14 | needs-action-row-action | A row's action | A tech's rows have no button (read-only); the row opened its record: AL Schedule Any time 153 Weld County Rd 5 Nick Larson · Repa | PASS | [14-needs-action-row-action.png](tech-375/14-needs-action-row-action.png) |
| 15 | messages-thread | Messages: a conversation | Thread: messages with delivery words, Send a message | PASS | [15-messages-thread.png](tech-375/15-messages-thread.png) |
| 16 | thread-text | Send a message | The office's composer opened inside the app | PASS | [16-thread-text.png](tech-375/16-thread-text.png) |
| 17 | search | Search, type Christopher | Customer first, with Call on the row | PASS | [17-search.png](tech-375/17-search.png) |
| 18 | search-customer | The customer result | Customer page: Call, Text, Directions | PASS | [18-search-customer.png](tech-375/18-search-customer.png) |
| 19 | call | (Call is a tel: link) | Call is tel:+119705551074 (the phone's dialler); no new window | PASS | [19-call.png](tech-375/19-call.png) |
| 20 | jobs | Jobs (a tech has no Jobs tab) | N/A: a tech's bar is Schedule and Needs action only | N/A | [20-jobs.png](tech-375/20-jobs.png) |
| 21 | schedule-for-directions | Schedule tab | Schedule Thursday, November 12, 2 of 4 complete AL Today Fri 13 Sat 14 Sun 15 Mo | PASS | [21-schedule-for-directions.png](tech-375/21-schedule-for-directions.png) |
| 22 | open-a-stop | A visit row | A stop | PASS | [22-open-a-stop.png](tech-375/22-open-a-stop.png) |
| 23 | directions | Directions | Directions stayed in the app: AL Schedule 3 to 5 pm 365 Pine St Cory Hayes · Fall blowout Directions | PASS | [23-directions.png](tech-375/23-directions.png) |
| 24 | people-control | (a tech has no people control) | N/A: a tech sees only his own schedule | N/A | [24-people-control.png](tech-375/24-people-control.png) |

## tech-1440

| # | Step | Pressed | Seen | Result | Screenshot |
|---|---|---|---|---|---|
| 1 | schedule | Open the app (tech) | Schedule: next visit card, day strip | PASS | [01-schedule.png](tech-1440/01-schedule.png) |
| 2 | on-my-way | On my way (pinned) | The stop opened with the Active pill | PASS | [02-on-my-way.png](tech-1440/02-on-my-way.png) |
| 3 | stop | (nothing: the stop) | Street, customer, service, Active, Directions, Call, Text, gate code line | PASS | [03-stop.png](tech-1440/03-stop.png) |
| 4 | mark-done | Mark done | How is this paid?: amount, method rows, pinned Charge | PASS | [04-mark-done.png](tech-1440/04-mark-done.png) |
| 5 | charge | Charge $95 | $95 paid Card. Receipt texted to Christopher. New job New quote Next visit 153 Weld Coun | PASS | [05-charge.png](tech-1440/05-charge.png) |
| 6 | paid | (nothing: Paid) | Paid: $95 paid, method, receipt, next visit, New job / New quote offered | PASS | [06-paid.png](tech-1440/06-paid.png) |
| 7 | new-job-for-customer | New job (on Paid) | New job sheet with Christopher Bishop and 206 Coal Creek Dr already chosen, no customer step | PASS | [07-new-job-for-customer.png](tech-1440/07-new-job-for-customer.png) |
| 8 | back-to-paid | Close the sheet (Escape) | Back on Paid | PASS | [08-back-to-paid.png](tech-1440/08-back-to-paid.png) |
| 9 | next-visit | Next visit: street | The next stop opened | PASS | [09-next-visit.png](tech-1440/09-next-visit.png) |
| 10 | not-done | Not done | Reason rows | PASS | [10-not-done.png](tech-1440/10-not-done.png) |
| 11 | not-done-pick-day | Could not get in, then Pick a new day | Calendar on the soonest open day with times; Move and text | PASS | [11-not-done-pick-day.png](tech-1440/11-not-done-pick-day.png) |
| 12 | not-done-moved | Move and text | Schedule Thursday, November 12, 2 of 4 complete AL Today Fri 13 Sat 14 Sun 15 Mon 16 Tue 1 | PASS | [12-not-done-moved.png](tech-1440/12-not-done-moved.png) |
| 13 | needs-action | Needs action tab | Sections with counts and chips | PASS | [13-needs-action.png](tech-1440/13-needs-action.png) |
| 14 | needs-action-row-action | A row's action | A tech's rows have no button (read-only); the row opened its record: AL Schedule Any time 153 Weld County Rd 5 Nick Larson · Repa | PASS | [14-needs-action-row-action.png](tech-1440/14-needs-action-row-action.png) |
| 15 | messages-thread | Messages: a conversation | Thread: messages with delivery words, Send a message | PASS | [15-messages-thread.png](tech-1440/15-messages-thread.png) |
| 16 | thread-text | Send a message | The office's composer opened inside the app | PASS | [16-thread-text.png](tech-1440/16-thread-text.png) |
| 17 | search | Search, type Christopher | Customer first, with Call on the row | PASS | [17-search.png](tech-1440/17-search.png) |
| 18 | search-customer | The customer result | Customer page: Call, Text, Directions | PASS | [18-search-customer.png](tech-1440/18-search-customer.png) |
| 19 | call | (Call is a tel: link) | Call is tel:+119705551074 (the phone's dialler); no new window | PASS | [19-call.png](tech-1440/19-call.png) |
| 20 | jobs | Jobs (a tech has no Jobs tab) | N/A: a tech's bar is Schedule and Needs action only | N/A | [20-jobs.png](tech-1440/20-jobs.png) |
| 21 | schedule-for-directions | Schedule tab | Schedule Thursday, November 12, 2 of 4 complete AL Today Fri 13 Sat 14 Sun 15 Mo | PASS | [21-schedule-for-directions.png](tech-1440/21-schedule-for-directions.png) |
| 22 | open-a-stop | A visit row | A stop | PASS | [22-open-a-stop.png](tech-1440/22-open-a-stop.png) |
| 23 | directions | Directions | Directions stayed in the app: AL Schedule 3 to 5 pm 365 Pine St Cory Hayes · Fall blowout Directions | PASS | [23-directions.png](tech-1440/23-directions.png) |
| 24 | people-control | (a tech has no people control) | N/A: a tech sees only his own schedule | N/A | [24-people-control.png](tech-1440/24-people-control.png) |

## ryan-320

| # | Step | Pressed | Seen | Result | Screenshot |
|---|---|---|---|---|---|
| 1 | home | Open the app (Ryan) | Home: Today's money, the next-visit card with On my way inside it, People, Needs action | PASS | [01-home.png](ryan-320/01-home.png) |
| 2 | on-my-way | On my way (in the card) | The stop opened with the Active pill and Mark done | PASS | [02-on-my-way.png](ryan-320/02-on-my-way.png) |
| 3 | stop | (nothing: the stop) | Street, customer, service, Active, Directions, Call, Text, gate code line | PASS | [03-stop.png](ryan-320/03-stop.png) |
| 4 | mark-done | Mark done | How is this paid?: amount, method rows, pinned Charge | PASS | [04-mark-done.png](ryan-320/04-mark-done.png) |
| 5 | charge | Charge $95 | $95 paid Card. Receipt texted to Christopher. New job New quote Next visit 100 Briggs St | PASS | [05-charge.png](ryan-320/05-charge.png) |
| 6 | paid | (nothing: Paid) | Paid: $95 paid, method, receipt, next visit, New job / New quote offered | PASS | [06-paid.png](ryan-320/06-paid.png) |
| 7 | new-job-for-customer | New job (on Paid) | New job sheet with Christopher Bishop and 206 Coal Creek Dr already chosen, no customer step | PASS | [07-new-job-for-customer.png](ryan-320/07-new-job-for-customer.png) |
| 8 | back-to-paid | Close the sheet (Escape) | Back on Paid | PASS | [08-back-to-paid.png](ryan-320/08-back-to-paid.png) |
| 9 | next-visit | Next visit: street | The next stop opened | PASS | [09-next-visit.png](ryan-320/09-next-visit.png) |
| 10 | not-done | Not done | Reason rows | PASS | [10-not-done.png](ryan-320/10-not-done.png) |
| 11 | not-done-pick-day | Could not get in, then Pick a new day | Calendar on the soonest open day with times; Move and text | PASS | [11-not-done-pick-day.png](ryan-320/11-not-done-pick-day.png) |
| 12 | not-done-moved | Move and text | Schedule Thursday, November 12, 2 of 5 complete Today Fri 13 Sat 14 Sun 15 Mon 16 Tue 17 W | PASS | [12-not-done-moved.png](ryan-320/12-not-done-moved.png) |
| 13 | needs-action | Needs action tab | Sections with counts and chips | PASS | [13-needs-action.png](ryan-320/13-needs-action.png) |
| 14 | needs-action-row-action | A row's action | One worded action per row (9 rows); pressed "Mark done" | PASS | [14-needs-action-row-action.png](ryan-320/14-needs-action-row-action.png) |
| 15 | messages-thread | Messages: a conversation | Thread: messages with delivery words, Send a message | PASS | [15-messages-thread.png](ryan-320/15-messages-thread.png) |
| 16 | thread-text | Send a message | The office's composer opened inside the app | PASS | [16-thread-text.png](ryan-320/16-thread-text.png) |
| 17 | search | Search, type Christopher | Customer first, with Call on the row | PASS | [17-search.png](ryan-320/17-search.png) |
| 18 | search-customer | The customer result | Customer page: Call, Text, Directions | PASS | [18-search-customer.png](ryan-320/18-search-customer.png) |
| 19 | call | (Call is a tel: link) | Call is tel:+119705551074 (the phone's dialler); no new window | PASS | [19-call.png](ryan-320/19-call.png) |
| 20 | jobs | Jobs tab | Jobs: title and summary, search, Filter, cards | PASS | [20-jobs.png](ryan-320/20-jobs.png) |
| 21 | job-page | A job card | ‹ Jobs Sprinkler repair Unscheduled for Andrea Dalton · Added Nov 18 Directions Call Text Schedule W | PASS | [21-job-page.png](ryan-320/21-job-page.png) |
| 22 | more-quotes | More, Quotes | Quotes: summary, search, Filter, cards, Remind inside the card; no stat tiles | PASS | [22-more-quotes.png](ryan-320/22-more-quotes.png) |
| 23 | quote-page | A quote card | ‹ Quotes Q-2026-0004 Draft Larger sprinkler repair for Dana Cho · From a request Send a quote Create | PASS | [23-quote-page.png](ryan-320/23-quote-page.png) |
| 24 | schedule-for-directions | Schedule tab | Schedule Thursday, November 12, 2 of 5 complete Today Fri 13 Sat 14 Sun 15 Mon 1 | PASS | [24-schedule-for-directions.png](ryan-320/24-schedule-for-directions.png) |
| 25 | open-a-stop | A visit row | A stop | PASS | [25-open-a-stop.png](ryan-320/25-open-a-stop.png) |
| 26 | directions | Directions | Directions stayed in the app: Schedule 1 to 3 pm 312 Cherry Ave Paul Anderson · Fall blowout Directi | PASS | [26-directions.png](ryan-320/26-directions.png) |
| 27 | people-control | Schedule, People, Everyone | One people control: Me, a person, Everyone | PASS | [27-people-control.png](ryan-320/27-people-control.png) |

## tech-320

| # | Step | Pressed | Seen | Result | Screenshot |
|---|---|---|---|---|---|
| 1 | schedule | Open the app (tech) | Schedule: next visit card, day strip | PASS | [01-schedule.png](tech-320/01-schedule.png) |
| 2 | on-my-way | On my way (pinned) | The stop opened with the Active pill | PASS | [02-on-my-way.png](tech-320/02-on-my-way.png) |
| 3 | stop | (nothing: the stop) | Street, customer, service, Active, Directions, Call, Text, gate code line | PASS | [03-stop.png](tech-320/03-stop.png) |
| 4 | mark-done | Mark done | How is this paid?: amount, method rows, pinned Charge | PASS | [04-mark-done.png](tech-320/04-mark-done.png) |
| 5 | charge | Charge $95 | $95 paid Card. Receipt texted to Christopher. New job New quote Next visit 153 Weld Coun | PASS | [05-charge.png](tech-320/05-charge.png) |
| 6 | paid | (nothing: Paid) | Paid: $95 paid, method, receipt, next visit, New job / New quote offered | PASS | [06-paid.png](tech-320/06-paid.png) |
| 7 | new-job-for-customer | New job (on Paid) | New job sheet with Christopher Bishop and 206 Coal Creek Dr already chosen, no customer step | PASS | [07-new-job-for-customer.png](tech-320/07-new-job-for-customer.png) |
| 8 | back-to-paid | Close the sheet (Escape) | Back on Paid | PASS | [08-back-to-paid.png](tech-320/08-back-to-paid.png) |
| 9 | next-visit | Next visit: street | The next stop opened | PASS | [09-next-visit.png](tech-320/09-next-visit.png) |
| 10 | not-done | Not done | Reason rows | PASS | [10-not-done.png](tech-320/10-not-done.png) |
| 11 | not-done-pick-day | Could not get in, then Pick a new day | Calendar on the soonest open day with times; Move and text | PASS | [11-not-done-pick-day.png](tech-320/11-not-done-pick-day.png) |
| 12 | not-done-moved | Move and text | Schedule Thursday, November 12, 2 of 4 complete AL Today Fri 13 Sat 14 Sun 15 Mon 16 Tue 1 | PASS | [12-not-done-moved.png](tech-320/12-not-done-moved.png) |
| 13 | needs-action | Needs action tab | Sections with counts and chips | PASS | [13-needs-action.png](tech-320/13-needs-action.png) |
| 14 | needs-action-row-action | A row's action | A tech's rows have no button (read-only); the row opened its record: AL Schedule Any time 153 Weld County Rd 5 Nick Larson · Repa | PASS | [14-needs-action-row-action.png](tech-320/14-needs-action-row-action.png) |
| 15 | messages-thread | Messages: a conversation | Thread: messages with delivery words, Send a message | PASS | [15-messages-thread.png](tech-320/15-messages-thread.png) |
| 16 | thread-text | Send a message | The office's composer opened inside the app | PASS | [16-thread-text.png](tech-320/16-thread-text.png) |
| 17 | search | Search, type Christopher | Customer first, with Call on the row | PASS | [17-search.png](tech-320/17-search.png) |
| 18 | search-customer | The customer result | Customer page: Call, Text, Directions | PASS | [18-search-customer.png](tech-320/18-search-customer.png) |
| 19 | call | (Call is a tel: link) | Call is tel:+119705551074 (the phone's dialler); no new window | PASS | [19-call.png](tech-320/19-call.png) |
| 20 | jobs | Jobs (a tech has no Jobs tab) | N/A: a tech's bar is Schedule and Needs action only | N/A | [20-jobs.png](tech-320/20-jobs.png) |
| 21 | schedule-for-directions | Schedule tab | Schedule Thursday, November 12, 2 of 4 complete AL Today Fri 13 Sat 14 Sun 15 Mo | PASS | [21-schedule-for-directions.png](tech-320/21-schedule-for-directions.png) |
| 22 | open-a-stop | A visit row | A stop | PASS | [22-open-a-stop.png](tech-320/22-open-a-stop.png) |
| 23 | directions | Directions | Directions stayed in the app: AL Schedule 3 to 5 pm 365 Pine St Cory Hayes · Fall blowout Directions | PASS | [23-directions.png](tech-320/23-directions.png) |
| 24 | people-control | (a tech has no people control) | N/A: a tech sees only his own schedule | N/A | [24-people-control.png](tech-320/24-people-control.png) |

## Hannah's complaints of Dec 2

| Complaint | Status | Where to look |
|---|---|---|
| A wide window shows the office rail | FIXED | [ryan-1440/01-home.png](ryan-1440/01-home.png), [tech-1440/01-schedule.png](tech-1440/01-schedule.png): a centred phone frame labelled "Team phone app", the phone's tab bar, no rail |
| Directions / Text leave the app | FIXED | [ryan-375/26-directions.png](ryan-375/26-directions.png) (Directions opens a stand-in sheet and stays on the stop; no new window), [ryan-375/16-thread-text.png](ryan-375/16-thread-text.png) (Text opens the in-app thread and composer), [ryan-375/19-call.png](ryan-375/19-call.png) (Call is a `tel:` link to the dialler) |
| "On my way sent" instead of Active | FIXED | [ryan-375/02-on-my-way.png](ryan-375/02-on-my-way.png), [ryan-375/03-stop.png](ryan-375/03-stop.png): the pill is Active |
| Gate code on every stop | FIXED | [ryan-375/03-stop.png](ryan-375/03-stop.png) has the day's one gate code; [ryan-375/09-next-visit.png](ryan-375/09-next-visit.png) has none and no gap |
| "Any time" as the hero | PARTLY | The Home hero and next card always have a window ([ryan-375/01-home.png](ryan-375/01-home.png)). NOT FIXED: the office's Move calendar preselects "Any time" ([ryan-375/11-not-done-pick-day.png](ryan-375/11-not-done-pick-day.png)), so a visit moved with the default reads Any time afterwards |
| Own made-up data | PARTLY | Customers, streets, people are the office snapshot (`field-data.test.ts`). NOT FIXED: Needs action rows name Marcus Bell, Rosa Delgado and Andrea Dalton from the office prototype's own world, not in the snapshot; the search result shows a raw `+1970...` number |
| Flat, unorganised Inbox with no filters | FIXED | [ryan-375/13-needs-action.png](ryan-375/13-needs-action.png): Visits, Customers, Money sections with counts, chips, one action per row ([14](ryan-375/14-needs-action-row-action.png)), Messages as a section ([15](ryan-375/15-messages-thread.png)) |
| Quotes list is the desktop page | FIXED | [ryan-375/22-more-quotes.png](ryan-375/22-more-quotes.png): summary line, search, Filter, cards, Remind inside the card, no stat tiles or tab strip |
| Not fitted / day strip clipped | PARTLY | Day strip and chips fade and snap; chips wrap so none is clipped ([ryan-320/13-needs-action.png](ryan-320/13-needs-action.png)). NOT FIXED: the Undo toast shortens its words with an ellipsis at 320 ([ryan-320/03-stop.png](ryan-320/03-stop.png)); the stop is still long |
| No Home with revenue for Ryan | FIXED | [ryan-375/01-home.png](ryan-375/01-home.png): Today, Done, Ahead, Unpaid first, then the next-visit card |
| No Jobs tab | FIXED | [ryan-375/20-jobs.png](ryan-375/20-jobs.png), [21-job-page.png](ryan-375/21-job-page.png) |
| Team line that does not scale | FIXED (checked with two people) | [ryan-375/01-home.png](ryan-375/01-home.png) (People: one line, top three, Everyone), [ryan-375/27-people-control.png](ryan-375/27-people-control.png) (one control: Me, a person, Everyone). A 25-person team was not walked here |
| Selling at the door buried | FIXED | [ryan-375/06-paid.png](ryan-375/06-paid.png) and [07-new-job-for-customer.png](ryan-375/07-new-job-for-customer.png): New job / New quote on the stop and on Paid, the customer and address already chosen |
| Made-up words | PARTLY | `field-words.test.ts` keeps the retired words out. NOT FIXED: "Texted X: Ryan is on the way.", "Will text ... when there is signal", "No signal. N waiting to send.", "Prototype: the real app opens ..." stand-in line (story chrome) remain; they are listed in `docs/plans/2026-12-02-field-words-for-hannah.md` |

## Totals

Steps: 147 PASS, 0 FAIL, 6 N/A.
