# A clearer Unscheduled: research and proposal

Dec 26 2026. Built on the live Schedule the same day (Hannah: "make all these changes and merge please then review"); she reviews it on the live site. The words in the table below are hers to change.

Hannah, looking at the live Schedule's Unscheduled panel: "This unscheduled, scheduled thing is still pretty confusing, and the map is so small. I'm really confused on what you're supposed to be doing here."

## The screen's job, in one sentence

These visits are waiting for a day; give each one a day.

## What she saw, and why it confused

| What was on screen | Why it did not help |
|---|---|
| "Unscheduled (8)" and nothing under it | The panel never says what the list is or what to do with it. |
| Six headings, all folded, no customer in sight | Every season was more than a month away, so every group started folded. The one open group's only row sat under its own sticky heading. Eight visits, none visible. |
| "Early May" twice, "Mid November" twice | Two seasons in one list (a pass that carries on), and the heading did not say the year. Fixed in the pull request before this one. |
| "Go to Apr 26" beside "Early May" | Nothing says what "Go to" goes to, and it named a week that showed none of the Preference's days. The date is fixed in the pull request before this one; the words are the question here. |
| A map about 290 px wide and 130 px tall under the list | Two panels share one 328 px column, so the map gets two fifths of what is left. It cannot be used at that size. |

## How the best apps do it

Sources are each vendor's own help pages, read Dec 26 2026, listed at the end.

| | Where work with no day waits | How it gets a day | The map |
|---|---|---|---|
| **Jobber** | A drawer on the Schedule, opened by an icon. "Unscheduled visits refer to job visits that have been created but have not yet been assigned a specific date or time." Sorted by date, by client name, or by hand. A flat list: no groups, nothing folded. | Drag from the drawer onto the calendar (desktop only: "Drag and drop is not supported" in a phone or tablet browser), or open the visit and set its date. | A panel beside the schedule that can be **expanded** with an arrow. Pins in each person's colour. "When the unscheduled visits is open, the map also includes unscheduled visits", and hovering a row in the drawer lights its pin. |
| **Housecall Pro** | An Unscheduled icon at the top of the calendar with a count bubble; a flat list, newest first. | Open the job and pick a time on its calendar. | **Map is a view of the schedule** (Day, Week, Month, Map): the whole page is the map, with the route and travel times on the Day. |
| **ServiceTitan** | A Job Tray on the dispatch board, with an Unassigned tab. | Drag onto a technician's row, or "Click-to-drop": pick the job, then click the place on the timeline. | Not documented beside the tray. |

**What they agree on**

1. The list is flat and every job is visible at once. Nobody folds it.
2. Each row is a job a person recognises: who, where, what.
3. One way to give a day that works without a mouse (open it and pick), with drag as the shortcut on a desktop.
4. A map is either the whole view (Housecall Pro) or a panel that can be made large (Jobber), and it shows the waiting work beside the day's stops.

What nobody has and we keep: the customer's Preference, the Recommended time on the row, and the Service, Town and Preference filters (designed Dec 15, approved Dec 16).

## The proposal

The prototype's stories and the live Schedule are the same components (`ScheduleStage`), so each change is on both. No new API and no migration: the list still reads `scheduleWorldOf` and `schedule.suggest`.

1. **Say what the list is.** One line under "Unscheduled (8)": "Visits waiting for a day."
2. **Customers visible without a click.** A list short enough to read at once (12 visits or fewer) folds nothing. A longer one folds only the seasons that open more than a month after the *nearest* season in the list, so the season that is next is always open, in December as in April. Folding by hand stays.
3. **A row is a customer you recognise.** The name, then the street and town ("480 Briggs St, Erie"), then the service and length, then the Recommended time when there is one. The street is new on the row; the search already read it. A technician, who is not shown a street off their own visits, reads the town alone.
4. **One action per row: Schedule.** Unchanged: it opens the one Schedule dialog on the Recommended time, inside the Preference.
5. **"Go to" becomes the calendar's own words.** A group's link reads "Week of May 3", exactly what the calendar's title reads after it is pressed. On a phone the list is a sheet over the calendar, so there is no link at all: Schedule is the action.
   A season more than a month away still shows no Recommended time on its row (nothing is asked of the server that early); its Schedule dialog asks when it opens.
6. **The map is the size of the calendar.** With Map on, the map takes the calendar's place (the same height and width) and the list stays beside it; closing the map brings the calendar back. It shows the chosen day's stops with each person's route, and the waiting visits as hollow pins, so "who is waiting near Tuesday's stops" can be read. Pressing a waiting visit's pin opens the same Schedule dialog its row does. On a phone the map is already a full sheet; nothing changes there.

**Why the map goes in the calendar's place and not beside it.** A map answers one question, "what is near what", and needs room to answer it. Beside a week of columns there is none at laptop widths: 328 px is what is left. While someone reads the map they are not reading the week's columns, and the Schedule dialog (one press on a row or a pin) gives the day and the time without the calendar. This is Housecall Pro's model, and Jobber's expanded map panel arrives at the same place.

**What is not proposed:** Schedule all (never), a new nav item, a new component (every part is the existing `UnscheduledPanel`, `UnscheduledWorklist`, `MapPanel`, `DayMap`, `SidePanel`, `TextLink`), any new filter, any automatic scheduling.

## Every new or changed string, for approval

| Where | Now | Proposed |
|---|---|---|
| Under the panel's heading | (nothing) | "Visits waiting for a day." |
| A group's link to its week | "Go to May 3" | "Week of May 3" (the calendar's own title words); no link on a phone |
| A row | "Andrea Dalton  Erie" / "Spring turn-on · 1 h" | "Andrea Dalton" / "480 Briggs St, Erie" / "Spring turn-on · 1 h" |
| A Preference when the list holds two seasons (already in the bug fix) | "Early May" twice | "Early May 2027", "Early May 2028" |

Nothing else is new: Unscheduled, Schedule, Recommended, Preference, Group by, No preference, Map, Search by name or street and Clear filters are the approved words.

## Questions for Hannah

1. Is "Visits waiting for a day." the line you want under Unscheduled?
2. With Map on, the map takes the calendar's place until you close it. Is that right, or do you want the calendar and a big map on screen together (that needs a wider screen than a laptop)?
3. "Week of May 3" in place of "Go to May 3": clear enough, or drop the link altogether?

## Sources

- Jobber, Schedule overview (new schedule): https://help.getjobber.com/en/articles/schedule-overview-new-schedule/
- Jobber, New schedule: https://help.getjobber.com/en/articles/new-schedule/
- Jobber, Drag and drop calendar: https://www.getjobber.com/features/drag-drop-calendar/
- Jobber community, unscheduled visits on the new schedule: https://community.getjobber.com/discussions/spring-feature-announcement/customer-q-will-the-unscheduled-visits-be-available-to-view-on-the-same-screen-i/2435
- Housecall Pro, Schedule page overview: https://help.housecallpro.com/en/articles/6367496-schedule-page-overview
- Housecall Pro, New schedule page for jobs and estimates: https://help.housecallpro.com/en/articles/12167172-new-schedule-page-for-jobs-and-estimates
- ServiceTitan, Use the Job Tray on the New Daily and Weekly Dispatch Board: https://help.servicetitan.com/docs/use-the-job-tray-on-the-new-daily-and-weekly-dispatch-board
- Our own earlier research: `docs/plans/2026-12-15-season-scheduling-research.md`

Not verified: what each row of Jobber's drawer shows field by field (the help page does not list it), whether Housecall Pro's Map view draws unscheduled jobs, and anything about ServiceTitan's map beside the tray.
