# Phone Messages: a real conversation, an inline composer, bottom sheets only

Dec 4 2026. Branch `phone-composer`, PR into `review-prototypes`. Research and Jobber comparison: `docs/plans/2026-12-04-messages-two-way-research.md`. Backend needs: `docs/plans/2026-12-03-exact-time-backend-changes.md`, "Two-way texting".

## What changed

1. **No dialog in a thread.** The reply box is pinned at the bottom of the conversation, above the tab bar, always there. It sends a text (Jobber's threads are texts only, so there is no Text / Email choice). Rules are the office dialog's, from one file (`_screens/design/message-compose.ts`, which `MessageDialog` now reads too): the "Trailhead:" opener, the count against 160 ("0 of 160, one text"), the opt-out line on the first text a number gets, the placeholder "What do you want to tell Abby?", the button "Send the text". It grows to four lines, is 16 px, every control is 48 px high, a draft is kept per customer, and the page is padded by the box's measured height so the last bubble is never under it.
2. **One way to send, everywhere.** `MessageDialog` inside the phone app (`message-redirect.ts`) draws nothing: it opens that customer's conversation with the box focused. The stop's Text, the customer page, the job page and Search all go there. The office desktop dialog is unchanged outside the phone app.
3. **Thread like Jobber's.** Ours on the right in navy, the customer's on the left, day separators, "Ryan · 11:20 am · Sent" (sender, time, the office's delivery words; "Trailhead" for the app's own texts), warning colour and icon when not delivered, "Open visit" / "Open job" under the last message about one, opens at the newest message, More: "Mark as unread", "Open customer". Texts only: emails stay in the customer page's Messages block.
4. **List like Jobber's.** Name, street and number, newest text's first line, time (time today, else the date), a red dot where the customer wrote last and nobody has opened it, an Unread chip, search, and a "Send a message" icon (opens Search to find a customer). The Messages tab count is the red dots the person may see; opening a thread clears its dot. Ryan sees every conversation, a tech only the customers on their own visits.
5. **Data from the one world.** `src/lib/admin/fixtures/world-messages.ts` makes every message from the customer's own visits with the real renderers (`SMS_TEMPLATES`, `renderEmail`). Andrea Dalton has one paid repair, Tuesday, November 3 at 10:00 am, and nothing about a Season Pass, May 3 or an inspection. The office's customer page Messages block reads the same records. Customer replies are SAMPLE data (the live system ignores every inbound text but STOP and START).
6. **The strip "Ryan, your own visits / Open the office" is gone** from the walkthrough's Ryan-in-the-field view, with a test that fails if either string is anywhere in `src`.
7. **Sheets.** `DialogContent` is the app's bottom sheet when it is inside the phone app (`AdminBar.field`): full width of the frame (never past 430), rounded at the top, anchored to the bottom, scrolls inside. That covers `ConfirmDialog` and everything built on it (Send the card link, Edit property, Undo, Refund). `FieldSheet` was `max-w-lg` (512) and is now 430, the frame's width.

## Dialog audit (script: `scripts/phone-sheet-audit.mjs`, results `audit-*.json`)

A sheet passes when left >= 0, right <= viewport, width <= 430 and its bottom edge is on the viewport's bottom. Measured at 375 and 320.

| Dialog or sheet | Before (375) | After (375) | After (320) |
|---|---|---|---|
| Create (+) | pass (FieldSheet) | pass | pass |
| New job | pass (full-height sheet) | pass | pass |
| New quote | pass (full-height panel) | pass | pass |
| New customer | pass (FieldSheet) | not re-run (see below) | not re-run |
| **Send the card link** | **FAIL: a centred modal, left 16, right 359, 249 px above the bottom** | pass: left 0, right 375, bottom 0 | pass: left 0, right 320, bottom 0 |
| Not complete | pass (FieldSheet) | pass | pass |
| Move the visit | pass (FieldSheet) | pass | pass |
| More (frame) | not measured before | pass | pass |
| More on a thread | not measured before | pass (FieldSheet) | pass |
| Message dialog (Send a message) | FAIL: the desktop dialog, wider than the frame on a wide viewport | removed from the phone app | removed |

The measured failure class is `ConfirmDialog`/`DialogContent` (the card link, and by construction Edit property, Undo complete and Refund, which are the same component); that class now passes. The wide-viewport case (the owner's screenshot: a desktop-width window with a 430 column) is fixed by the 430 cap on both `DialogContent` and `FieldSheet`.

## What I could not do

- The machine was at a load average near 190 while I worked, so the audit script was slow and I cut its list. **Not measured after the change:** New customer and Edit property (the script could not reach them in time; New customer measured as a passing `FieldSheet` before the change, Edit property is the `ConfirmDialog` class above) and People (the office's `PeopleMenu`, which the script's selectors did not find). Re-run `ONLY=375 node scripts/phone-sheet-audit.mjs out.json` against Storybook to fill them in.
- **Activity and Needs action do not show a customer's reply.** There is no event kind or office word for "customer replied" (`src/lib/events/kinds.ts`), and the owner said to invent no words. The word needed, if you want it: a line such as "Nick Larson replied". Until then the Messages tab count and red dots are the one place a waiting reply shows.
- **Opted out (STOP)** is not shown: no sample customer has opted out and the office has no sentence for the composer in that state. The slot is `ThreadComposer`'s `blocked` prop; texts paused with no email, and no mobile number ("No mobile number on file") use existing sentences.
- No push notification, no pictures, no number search in Compose.
- The office desktop's Messages block does not show replies (its table has no direction column).
- Jobber reference image: none in `docs/review/2026-12-01-field-teardown/jobber/` shows a message thread (jobber-1 to 7 are the schedule, job and visit screens), so the comparison is to Jobber's help pages (linked in the research doc), not a picture.
- Known test noise: `src/api/v1/passes/checkout.test.ts` "expirePendingPasses".

## Proof

Screenshots: `list-*`, `thread-*-1-empty`, `-2-typed`, `-3-sent` at 375 and 320 for Ryan (Josh Reed) and the tech (Nick Larson), plus Andrea Dalton, an undelivered text (Paul Anderson) and the Season Pass customer (Christopher Bishop).
