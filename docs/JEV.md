# Jev, the scheduling helper

Jev chooses among times the scheduling engine has already found open. The engine does all the math; Jev never adds up a drive, never books, moves or sends, and never looks at a visit that has a day.
Design: `docs/plans/2026-11-25-scheduler-design.md` section 4, as corrected by the owner on Nov 25 2026 (no week plan, no moves). There is no button that schedules everything.

## Turning it on

| Name | What it does |
|---|---|
| `APP_JEV` | `on` turns Jev on. `shadow` asks it and logs what it would have chosen, and shows nothing. Anything else is off: nothing asks Jev and no model is called |
| `ANTHROPIC_API_KEY` | The key. Without it Jev is off, whatever the switch says. Server only |
| `JEV_MODEL` | Another model than `claude-opus-5-6`, by its exact name. Read in one place (`jevModel`, `src/lib/jev/limits.ts`) |
| `JEV_MONTHLY_USD` | A hard ceiling in dollars over the setting below; empty is no ceiling of its own |

What a month may cost is a setting: `settings.jev.monthlyUsd` (`settings.update`, section `jev`, admin only, change-logged), 5 dollars until saved, 0 to 100, 0 stops Jev. It is read through `jevSettingsOf`
(`src/lib/settings/jev.ts`) before every call, so a change counts at once. It is on no Settings screen yet: its label is the owner's to give.

## Where it shows

- **New job.** The engine's times are drawn at once with its own Recommended row picked. When Jev answers, the Recommended mark may move to another open time. The picked row does not move: what Add job would book changes only when a person presses a row.
- **Unscheduled.** The "Recommended: Tue, May 4 at 9:30 am · Ryan" line of a visit with no day may name another of the days the engine offered it. Schedule on the row is still the person's.
- **What a customer is shown** is the engine's alone. A customer never waits on a model and never reads why.

If Jev is slow, down, over its cap or wrong, the engine's own mark stays and nothing says so on the screen.

## How a choice is made

`jev.pickTime` and `jev.pickDays` (`src/api/v1/jev/handlers.ts`) are called only by `POST /api/admin/jev`. They are not in the API's registry, so the OpenAPI document, the MCP tools and the routes are the
same with Jev on or off. Jev's tools are `schedule.findTime`, `schedule.suggest` and `schedule.check`, each run as the person who asked, so a tech's Jev sees the tech's own schedule.
A choice counts only when a tool returned that time in this run, the visit still has no day, it is clear of every other row's recommended time, and `schedule.check` finds no problem at all with it.

## The log and shadow mode

Step 1 of `docs/plans/2026-12-27-jev-research-and-architecture.md`. Every question, in `shadow` and in `on`, writes `jev_suggestion` rows (`logSuggestions`, `src/lib/jev/log.ts`; migration 0041): one for a New job
question, one for each visit asked about on Unscheduled. A row holds our rule's time, Jev's time only when it chose another one that passed every check, whether it gave a usable answer (a time that
was dropped is not one), how long the question took, the town, the service and record ids. No words of a customer. A failed write never changes an answer.

In `shadow` the model is asked as usual, the same money is spent and counted (so "Jev is resting." can show on Home), and both calls answer no pick, so New job and Unscheduled look as they do with Jev off.

What the person then chose is not stored. The report reads it from the visit as it stands now (`loadJevReport`, `src/lib/jev/server/report.ts`): for an Unscheduled row, the visit's day, start and
person; for a New job row, the first visit at that address made within two hours of the question that has a day; a New job question with a town and no address is not known. Every asking is a row, and the
report counts each once, as its newest asking: a waiting visit by its id, a New job address by the day it was asked (a New job question with a town and no address stands each time).

The report page (`JevReport`, `_screens/design/reports/`, Storybook "Admin/Jev report") is a prototype for the owner's review. No route draws it.

## What is sent to the model

Today's date; the service (its catalogue key, or a visit's kind), the length when the office typed one, and the town; for each open time its day, weekday, start, end, the minutes of driving it adds, whether it is the
engine's choice, and the engine's neighbour line ("Next to another Erie visit."); from a check, the names of the rules broken. Visits, people and times are labels made up for that one question (V1, P1, T1).

Never sent: a name (customer or staff), a street, a phone, an email, a card, a gate code, an access or property note, or a record's id. A check's own words are not sent, because they can name another customer's street.
`handlers.test.ts` reads every request for all of these. The API keeps what it is sent for 30 days with this model.

## What it may cost

One run: 8 turns, 60,000 tokens read, 30 seconds, 4,000 tokens written a call, no retries (`src/lib/jev/limits.ts`). One month: the setting above. Before each call its worst possible cost is set aside in
`provider_usage` (product `jev`, hundredths of a cent) in one atomic step, and after it the row is corrected to what the call did cost; a call that failed stays counted at its worst. A refused call puts one row on Home,
"Jev is resting.", once a month, with Dismiss and nothing else. Prices live in `limits.ts`; a model with no price there is counted at the dearest listed price, so a dearer one needs its row first.

Practice mode (`CONTACT_NOBODY`) does not stop Jev, as it does not stop Mapbox: it reaches no customer.
