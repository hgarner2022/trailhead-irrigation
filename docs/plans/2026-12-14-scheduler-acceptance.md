# The scheduler: what each person must be able to do, and how we prove it

Dec 14 2026. For Hannah. This is the test the scheduler build is held to. It adds nothing new: the jobs are the ones written on Nov 25 (`2026-11-25-scheduler-research.md`, section 2), your answers are in section 8 of that document, and the design is `2026-11-25-scheduler-design.md`. What is new here is the honest status of each job today, which build piece closes it, and the walk-through that proves it.

**The rule for "done":** a job is done only when I have done it myself on the test copy, as that person, on a phone and a laptop, from start to end, and an automated walk-through does the same on every change.

Research this stands on: Jobber's Find a Time, time off, real road times and "Notify client?" (checked against Jobber's help pages Dec 14, sources in the review); Housecall Pro's "Save and notify / Save and don't notify"; the Nov 25 research on how the proven tools rank slots.

## The customer

| # | The job | Today | Closed by |
|---|---|---|---|
| C1 | See when someone can come and take a time that suits me, in a minute | Works for a single service (day and exact time, held while I finish). No Recommended time. Not for a Season Pass in the real form. | Piece 1 (Recommended), later the pass path |
| C2 | Know exactly what was promised: a day and an exact time | Works. | |
| C3 | Change or cancel it myself | Works, with a day and an exact time. The server would still accept a day with no time. | Piece 1 (refuse day-only) |
| C4 | Be told the day before, when and who | Works, but the text goes at about 5 am. | Piece 5 |
| C5 | If Ryan moves me, be told once in plain words | Only if Ryan presses a button, and then he types it himself. | Piece 4 (ready-written message with the visit link) |
| C6 | Never be told why a time is offered ("already in Erie") | Screens do not show it; the data still carries it. | Piece 1 |
| C7 | A far Season Pass visit: get my day and exact time about two weeks before | Not built. The old run gives a day and a stacked time. | Piece 6 |

## Ryan on the phone with a caller

| # | The job | Today | Closed by |
|---|---|---|---|
| P1 | Type the address and service, see the best few times with what each adds to the drive | Not built. Plain day picker. | Pieces 1 and 3 (Find a time) |
| P2 | "I can only do Thursday": see Thursday's gaps and what breaks if I force one | Calendar shows open times; forcing is warned in the browser and sometimes refused by the server. | Pieces 1 and 4 |
| P3 | Not sure yet: save with no day | Works (Unscheduled). | |

## Ryan planning the week

| # | The job | Today | Closed by |
|---|---|---|---|
| W1 | See each person's days as blocks of real length | Works. | |
| W2 | See the day on a map, by person, in order | Works, with estimated drive minutes that assume everyone starts in Erie. | Piece 2 (Mapbox), start points |
| W3 | See jobs with no day and drop one where it fits, with a suggestion | Works; the suggestion is the old rule's. | Piece 1 (score), Piece 7 (Jev's pick) |
| W4 | Move a visit, see what breaks, undo, choose whether the customer is told | Works, except the server refusing some moves and the blank message. | Piece 4 |
| W5 | Order a day's untimed stops with one button, promised times untouched | Retired by you on Dec 3 (Order the day). Left out. | |
| W6 | Block an afternoon or a day off | Not built. | Piece 2 (Time off) |
| W7 | Rain, or running late: move a day, tell the rest of the day | Not built. | Later, after the pieces below |
| W8 | Two people side by side, move a stop between them | Works. | |

## The tech

| # | The job | Today | Closed by |
|---|---|---|---|
| T1 | See my own day in order, with the map | Works in the office on a phone. The real phone app is Stage 5. | |
| T2 | Ask for or set my own time off | Not built. | Piece 2 |
| T3 | Not be able to move other people's work by accident | The server refuses, but the calendar lets me drag. | Piece 4 |
| T4 | Say I am on my way | Works. | |

## The business

| # | The job | Today | Closed by |
|---|---|---|---|
| B1 | Fill days by neighbourhood without making a customer wait longer than they would have | Partly: nearness tiers, no weighing of days against minutes, empty days count as free. | Piece 1 (the score) |
| B2 | Never break a promise a customer was given | Chosen times are stored and protected. A dragged pass visit with no chosen time can still be re-stacked. | Piece 4 |
| B3 | Cost close to nothing | Yes today. Mapbox must stop itself at 80 percent of the free allowance. | Piece 2b |

## The pieces, in order

1. **The brain.** One score (soonness against added drive, an empty day is not free), one Recommended time, Find a time and "what breaks here" answered by the server, customers never sent the why, day-only reschedule refused. *Being built now.*
2. **Time off.** Per person, whole days or hours, from Settings and from the Schedule. *Being built now.*
2b. **Mapbox road times** with the 80 percent stop and the straight-line fallback. Needs the Mapbox token added to Vercel by you.
3. **Find a time in New job**, and Recommended shown in booking, checkout and Reschedule.
4. **Moving:** the server warns instead of refusing, nothing re-stacks a time, Notify opens the ready message with the visit's link, a tech cannot drag what is not theirs.
5. **Background jobs:** the day-before text at the designed hour, delivery checks on a schedule.
6. **Season Pass far visit:** its day and exact time two weeks before.
7. **Jev**, on top of the brain, in your three places: Unscheduled, New job, and what the customer is shown.

## The proof, for every piece

- I do each job in the tables above myself on the test copy, as Ryan, as a tech and as a customer, at phone and laptop size, and look at every screen.
- One automated walk-through per job is added to the end-to-end suite, so a later change cannot quietly break it.
- A worked example with real numbers (the April week in the design) is a test: the Recommended time must be the one a person would pick by hand.
