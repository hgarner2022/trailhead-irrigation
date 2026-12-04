# Messages, finished in the prototypes

Dec 4 2026. Branch `messages-finish`, PR into `review-prototypes`. Research: `docs/plans/2026-12-04-messages-two-way-research.md`. Earlier round: `docs/review/2026-12-04-phone-composer/README.md`. Backend (live on main): `docs/plans/2026-12-04-two-way-texting-backend.md`. Storybook only; nothing is sent; no migration, no `src/db/schema.ts`, no `src/api/**` handler touched.

## The merge from main

`git merge origin/main` went in. One conflict, in `CLAUDE.md` (both sides added a bullet in the same place); both kept. The backend files (`inbound-store`, `conversations.*`, migration 0028, the events kinds and words, `shape.ts`) came in unchanged. After the merge `tsc` and `npm run check:design` and `npm run test:gate` are clean. `npm test` has failures that come from the two branches meeting, not from this work (see "Tests" below).

## One implementation, two containers

The list, bubbles, box, rules and model moved out of `_screens/field/` into `src/components/blocks/messages/` (`ConversationList`, `ConversationThread`, `ThreadBubbles`, `ThreadComposer`, `conversation-model`, `use-conversations`, `MessagesDrawer`); the old paths re-export. `message-compose.ts` moved to `src/lib/admin/`. The phone's tab and thread and the office's drawer draw the same pieces.

## A. Phone app

| # | Item | Status |
|---|---|---|
| 1 | Links in our bubbles | Done. The words stand, the link is not printed, the whole text is the bubble's `aria-describedby`. `phone-thread-link-button-*` |
| 2 | Record button under its own bubble | Done. It belongs to OUR newest bubble about a visit or job, aligned to our side, never under a later reply (the reply carries the same visit id in the sample). A visit the person cannot open falls back to "Open job". |
| 3 | Sticky thread header | Done. 8 px rhythm, a 24 px soft fade under it so a bubble dissolves instead of being cut. Looked at on `phone-thread-link-button-*`, `phone-stop-*`. |
| 4 | Reply waiting in three places, same count | Done. Tab badge, Home's Needs action (Customers, "Nick Larson texted: ..."), Activity Today. One shared unread set, so opening the thread clears all three; a tech counts only their own customers. `phone-home-rows-*`, `phone-activity-rows-*`. |
| 5 | Opted-out customer | Done. Bryan Foster (Ryan's repair customer) texted STOP; the thread shows STOP from him; the box is the refusal from `messages.send`, word for word; Call stays. `phone-stop-*` |
| 6 | Unknown number | Done. Titled "Unknown", the number under it, no box; "New customer" opens the app's own sheet with the number already in Mobile. `phone-unknown-*` |
| 7 | Sheet audit | See the audit section. |

## B. Office prototype (`Admin / Walkthrough (clickable)`, laptop, and `Admin / Walkthrough (messages drawer)`)

| # | Item | Status |
|---|---|---|
| 8 | Messages icon, drawer, thread in the drawer | Done. Icon next to Search with the red-dot count; the docked `SidePanel` (modal sheet, resizable); list rows exactly the phone's; a thread opens in the same drawer with a back arrow; More (Mark as unread, Open customer), Call, bubbles, delivery words, record buttons, the box as the footer with `message-compose.ts`'s count and opt-out rules. `office-topbar-icon-*`, `office-drawer-list-*`, `office-drawer-thread-*` |
| 9 | Home rows, Send a message, customer page | Done. Home's Needs action has the same rows and they open the drawer on that thread. A customer page's Send a message opens the drawer with the box focused (the old dialog stays only for a customer whose channel is email). The customer page's Messages block has a "Replied by text" row and Notes and history has "Replied by text: ...". `office-home-rows-*` |
| 10 | 1440, 1280, 1024; under 768 is the phone app | Done at 1440 and 1024 (screenshots) and the same code path at 1280. Under 768 the walkthrough is already the team app. |

## Words

Used exactly: `{Name} texted: {preview}` (the preview is the first 120 characters), `Replied by text: {preview}`, `Unknown`, `Trailhead`, and the opted-out sentence `This customer replied STOP, so no texts can go until they reply START.` Everything else already existed ("Open visit", "Open job", "Open invoice", "Mark as unread", "Open customer", "New customer", "Send a message", "Unread", "Messages").

Could not word, and what I used instead:

- The Needs action row's icon title (read aloud before the row): "Customer text". No word exists for it.
- The Messages block's row for a reply: kind "Replied by text", the text under it; no delivery pill (it is not ours); the dialog line "Text from {number}".
- The office icon's accessible name when there is a count: "Messages, 3 unread".
- In the office, the unknown number's button says "New customer" but opens New job with New customer chosen and the number filled in (the office has no stand-alone New customer).

## Tests

- Story play tests: link hidden and the record button under the right bubble (`Messages / Link becomes a button`); STOP (`Messages / Opted out`, drawer `Opted out (test)`, block story); unknown number (`Messages / Unknown number`, `Messages, one count / Unknown number new customer`, drawer `Unknown number (test)`); reply clears badge, Home and Activity together for Ryan and for the tech (`Messages, one count`); Mark as unread brings all three back; office drawer open, thread, type, send, bubble (`Drawer (test)`); Home row opens the drawer and the icon and rows go down together; customer's Send a message and the reply on their page.
- Unit: `src/lib/one-world-messages.test.ts` gained "one count" tests (rows equal red dots for both roles, opening clears the row, the customer page shows the reply in both places, STOP, no link ever printed).
- Totals and the failures that are not from this branch are in the PR description.

## Audit (item 7)

`scripts/phone-sheet-audit.mjs` takes `PORT=` now, waits longer, and its People case presses "People: Everyone" first. A sheet passes when left >= 0, right <= the viewport, width <= 430 and its bottom edge is on the viewport's bottom.

| Sheet | 375 | 320 |
|---|---|---|
| New customer | pass: left 0, right 375, bottom 0 (`field-sheet`) | pass: left 0, right 320, bottom 0 |
| People (the schedule's person menu) | pass: left 0, right 375, bottom 0 (`sheet-content`) | pass: left 0, right 320, bottom 0 |
| Edit property | not measured | not measured |

Edit property is Ryan's control (`canReassign`) on the visit screen. No story opens it for an admin without first playing a move, and the script's stock case (a tech's visit) has no such control, so it could not be reached. It is the same `ConfirmDialog` bottom sheet as Send the card link, which the earlier round measured as a pass at both widths.

## Not done

- No push notification, no pictures, no number search in Compose (as before).
- The office drawer's Open visit goes to the job page with that visit in focus when the message's visit has a job row in the walk's world; otherwise no button.
- The Activity bell and Needs action are phone screens; the office has Home's Needs action and the icon's count.
