# Polish pass, Dec 3 2026

Shots: `r1-ryan-375/` (before this round's polish), `r2-ryan-375/` and `r2-ryan-320/` (after). Round 1 critiques below were written from r1; each fix is in r2. Where a second round was done it says so. Honest limit: only the screens marked "2 rounds" had a second look-and-fix; the rest had one round.

| Screen | Critique (round 1) | Fix (round 2) |
|---|---|---|
| Header (every screen) | A root screen put its title in the header but a drill-in put a logo there and its "back" row 56 px below, so the top of the app changed from screen to screen. | The header is now the same everywhere: title (or "‹ Parent") at the left, Search and + at the right, same sizes ([03-stop](r2-ryan-375/03-stop.png), [13-needs-action](r2-ryan-375/13-needs-action.png)). 2 rounds. |
| Home | Good: money hero, next visit with its button inside the card, People, Needs action. The card heading "Ahead today" reads fine. | None needed ([01-home](r1-ryan-375/01-home.png)). |
| Stop (before / Active) | The state pill replaced the time after On my way, so the first screenful lost the time; the title sat on the back row. | Time and pill sit together under the customer line (Today / Active / Scheduled); crumb moved into the header ([03-stop](r2-ryan-375/03-stop.png), 320 in [r2-ryan-320](r2-ryan-320/03-stop.png)). 2 rounds. |
| Undo line | One truncated line at 320 ("Texted Christopher: Ryan ..."), covering rows. | At most two lines, Undo stays at the right, content gets bottom padding while it shows ([r2-ryan-320/13](r2-ryan-320/13-needs-action.png)). 2 rounds. |
| Paid? / Paid | Already close to the doc: large amount, method rows, pinned Charge; Paid shows $95 paid, receipt, next visit, New job / New quote. | None ([04](r1-ryan-375/04-mark-done.png), [06](r1-ryan-375/06-paid.png)). |
| Not done | The calendar defaulted to "Any time" and a plain primary. | Soonest day and its first time are chosen; the office's split button ("Move and text the customer", caret "Move without texting") plus the quiet Later ([11](r1-ryan-375/11-not-done-pick-day.png)). |
| Needs action | Rows were desktop-shaped with a floating action; chips scrolled and clipped "Money". | One worded action per row, chips wrap so none is clipped, no names from the second world ([13](r2-ryan-375/13-needs-action.png), [320](r2-ryan-320/13-needs-action.png)). 2 rounds. |
| Thread | Fine at 375 and 320; the header now matches. | None ([15](r2-ryan-375/15-messages-thread.png)). |
| Jobs / job page | The job page had no Call / Text / Directions strip and an open checklist; a large gap above the crumb. | Customer strip added, checklist folds, the gap closed ([21](r2-ryan-375/21-job-page.png)). |
| Quotes / quote page | The list is the phone pattern; the quote page keeps the office layout (facts band, then the quote card) which fits the gutter. | Gap above the crumb closed ([23](r2-ryan-375/23-quote-page.png)). |
| Customer page | Folds present (Jobs · 1, Billing, Messages, Notes and history) but Notes stayed open because it holds a text box. | Notes and history folds too ([18](r2-ryan-375/18-search-customer.png)). |
| Search / More / New job / New quote / empty / offline / loading | Looked at in the press-through; no new defects found beyond the ones above. | No change this round. NOT polished screen by screen: More sheet, empty, offline and loading states had one look only. |
