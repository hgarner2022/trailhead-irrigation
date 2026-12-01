# The field app's flows: what exists, what is new

Date: Dec 1 2026. Why: Hannah asked "did we already have that? we didn't talk about that flow." The previous helper added flows nobody discussed. This lists every flow, action and sheet in the field app, says where it already exists in the office admin, and says whether it is shown now. Nothing is deleted: a hidden flow keeps its code and its story and is not reachable from the walk or the screens.

Rule used: shown = a flow Hannah asked for by name (book jobs, send quotes, collect payment, On my way, Mark done, my day and week, the office door; her Dec 1 roles table adds notes, photos, checklists and add customers) or a flow that exists unchanged in the admin and is needed to finish a visit. Everything else is hidden until she says yes.

| Flow | What it does | Where it already exists | In the field app now? |
|---|---|---|---|
| My day | Today's visits, next visit lifted out | Home's Today (Nov 17 2026, Today money strip, By job / By person); Hannah asked for "see my day" (Nov 30 audit, `docs/audit/2026-11-30/field-app.md`) | Yes |
| My week / Schedule | The next days, read only; Ryan's has the people picker | Schedule Week and Day (Nov 18 2026); picker and "a tech sees only their own" are Hannah's Dec 1 roles (`docs/ROLES.md`) | Yes |
| Visit | One visit: street, way in, Directions, Call, Text, what is included | Visit panel "At the property" (Nov 17 2026) and the job flow (`design/JobFlow.tsx`) | Yes |
| On my way | Texts the customer you are coming, asks first, once per visit per day | Visit panel footer On my way (Nov 18 2026, step 3 of the holistic design) and `JobFlow` Today to Active | Yes |
| Mark done | Writes done, then asks how it is paid | Visit panel Mark done (Nov 18 2026, `docs/plans/2026-11-18-done-and-paid-design.md`) and `JobFlow` Complete | Yes |
| Arrived | A step between On my way and Mark done | Nowhere. NEW, invented, Hannah said no | Removed everywhere (Dec 1 2026) |
| Collect: card on file | Charges the card as agreed | `CollectPayment` (Nov 18 2026) | Yes |
| Collect: check, Venmo, cash | Records the payment, optional reference | `CollectPayment`, `payments.record` (Nov 17 2026) | Yes |
| Collect: Send an invoice, Pay later | Texts a pay link; or leaves it unpaid | `CollectPayment`, `invoices.send` (Nov 17 2026) | Yes |
| Tap to Pay on iPhone | Take a card by tap | Nowhere. NEW (the Nov 30 plan), not discussed as a screen | Hidden (the "Coming soon" row is gone) |
| Notes | Add a note on the visit | Notes and history, `events.note` (Nov 2026 step 5); roles table Dec 1 | Yes |
| Photos | Add a photo from the camera | Photos block (Nov 18 2026 step 5); roles table Dec 1 | Yes |
| Checklist | Tick the service's steps | `src/lib/checklists.ts`, the Checklist block; roles table Dec 1 ("checklists wait on their own feature") | Yes |
| Not done (reason, then Pick a new day or Later) | Visit stays on its job as Not done with its reason; next step is the Move dialog's calendar and times (texted or not) or Later (Unscheduled first, a Season Pass visit back in the pass list) | `NotDoneDialog` in the office (Nov 30 2026) and the same model in `not-done-flow.ts`; Hannah approved the changed flow for both doors, Dec 1 2026 | Yes |
| Problem sheet ("Needs a quote or a repair") | A reason row that opens Send a quote | Nowhere. NEW, invented | Hidden (the row was never wired; the sheet is Not done's) |
| Book a job | Pick customer, service, day; text the customer | New job sheet (Nov 17 2026) and the booking calendar; Hannah asked for it | Yes |
| Send a quote | Lines, total, send by text or email | Quotes (Nov 20 2026 requests and quotes research; QuoteSheet in the office); Hannah asked for it | Yes |
| Add customer | Name, mobile, street | Customers New job sheet creates a customer; roles table Dec 1 | Yes |
| Cancel a visit or job | Cancels with Undo | `CancelVisitDialog`, `jobs.cancel` (Nov 18 2026); roles table says a tech may | Not in the field app: on the office door |
| Refund | A negative payment row | Visit panel More > Refund (Nov 17 2026) | Not in the field app: on the office door |
| Edit price or a line | Change a line | `lines.update` (Nov 17 2026) | Not in the field app: on the office door |
| Send a text to the customer | A free text from the visit | Visit panel Send a text (Nov 18 2026) | Not in the field app (Text opens the phone's own Messages) |
| Inbox and the bell | Notifications list | Nowhere in the field. NEW, invented (the admin has Needs action on Home only) | Hidden (bell and Inbox row removed) |
| Search | Find a customer or job | Cmd+K `CommandSearch` in the admin (Nov 18 2026) | Hidden in the field |
| Jobs, Quotes, Invoices lists | The office's lists | The admin screens; "the office door" is Hannah's | Yes, under More |
| Reports, Settings | Admin only | Admin; roles table Dec 1 | Yes, under More for an admin |
| More | The rest of the office, one list | Hannah's "office door"; the four tabs are in the Dec 1 design doc, not separately approved | Yes (Inbox and Search rows removed) |
| Sign in | Email, link or code | The admin's sign-in; the field's sentences are NEW | Hidden from the walk (story kept) |
| Permission prompts | One sentence before the system prompt | Nowhere. NEW | Hidden from the walk (story kept) |
| Offline banner | "No signal. N waiting to send." | Nowhere. NEW | Hidden from the walk (story kept) |
| Update required | Forces an app update | Nowhere. NEW | Hidden from the walk (story kept) |

## What still needs Hannah's yes
The bell and Inbox, Search, the three app-state screens (sign in, permission, offline, update required), the Customers and More tabs as the field's tab bar, and every NEW word listed in the PR.
