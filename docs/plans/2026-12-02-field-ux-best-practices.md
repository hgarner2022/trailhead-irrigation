# The field app: flow and interaction rules, from sources read

Date: Dec 2 2026. Status: research only, no code. Why: Hannah asked for "really good design and flow: research this, best UX practices" for the team's phone app. This is the checklist; the review of the prototype against it is `docs/plans/2026-12-02-field-heuristic-review.md`. Navigation is settled elsewhere (`docs/plans/2026-12-02-field-jtbd-research.md`: one Schedule that opens on today, plus Inbox; Ryan also has Search, More and "+") and is taken as given here.

Two users, always: **Ryan** answers for everyone's day and works his own stops; a **tech** answers only for his own stops. A rule that reads differently for the two says so.

## Summary: the ten rules that matter most

1. **One primary button per screen, pinned at the bottom, full width, verb plus object** ("Charge $95", "Mark done"). It is the next step of the job, never navigation ("Open visit", "Close"). (HIG Buttons; Material FAB; Hoober/Wroblewski on thumbs.)
2. **A routine action acts at once and offers Undo; a dialog is only for what cannot be undone or costs money.** Mark done and On my way are routine. (HIG Alerts; NN/g confirmation dialogs.)
3. **The screen never says something happened that has not.** With no signal, "sent" is "waiting to send", on the item itself, and the count goes up. (NN/g heuristic 1; web.dev offline guidelines; HIG Feedback.)
4. **What the person needs at the door is in the first screen without a scroll**: street, how to get in, what the job is, the yard's facts, what happened last time. Money and history come after. (HIG Layout "order by importance"; NN/g progressive disclosure; JTBD jobs 2 and 10.)
5. **Choose, don't type; and when typing, the right keyboard.** Reasons, services, payment methods and days are rows to press. Amounts get the number pad. (HIG Entering data, Text fields; Baymard touch keyboards.)
6. **Every target is at least 44 by 44 pt, with space between neighbours; the ones used with a wet thumb are bigger.** (HIG Accessibility table; NN/g 1 cm; Material 48 dp.)
7. **Text is readable in sun at arm's length**: 17 pt body, nothing that matters under 15, 4.5:1 contrast, state never by colour alone. (HIG Typography and Accessibility tables.)
8. **One sheet at a time, short, with a name; never a sheet on a sheet, never a toast over a title.** (HIG Sheets, Modality; NN/g bottom sheets.)
9. **Any glance while moving is under two seconds**: the next stop's street, window and way in are readable in one look, with one big button. (NHTSA glance guidance, used as a design budget.)
10. **An error says what happened, keeps what was typed, and offers the way on, next to where it happened.** (NN/g error-message guidelines; Baymard inline validation; HIG Tap to Pay "help complete checkout when a payment can't complete".)

## What was read, and what was not

Read this session in the Browser pane (JavaScript rendered), each page's guidance extracted and read. "HIG" pages are `developer.apple.com/design/human-interface-guidelines/<slug>`.

| Source | Pages read |
|---|---|
| Apple HIG | tab-bars, sheets, buttons, alerts, action-sheets, lists-and-tables, text-fields, entering-data, feedback, loading, launching, onboarding, managing-notifications, notifications, playing-haptics, accessibility (with its size and contrast tables), typography (default and minimum size table), layout, modality, searching, pickers, managing-accounts, toolbars (which now holds the navigation bar and title guidance), virtual-keyboards, tap-to-pay-on-iphone |
| Nielsen Norman Group | `nngroup.com/articles/`: ten-usability-heuristics, touch-target-size, bottom-sheet, confirmation-dialog, user-mistakes, error-message-guidelines, progressive-disclosure, wizards, visibility-system-status, empty-state-interface-design, push-notification, web-form-design, mobile-ux |
| Baymard | `baymard.com/blog/inline-form-validation`, `baymard.com/blog/mobile-touch-keyboards` |
| Steven Hoober | `uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php`; "Design for Fingers, Touch, and People" part 1 (2017/03) and part 2 (2017/05) |
| Luke Wroblewski | `lukew.com/ff/entry.asp?1927` (Designing for Large Screen Smartphones) |
| Material 3 | `m3.material.io/foundations/designing/structure` (target sizes), `m3.material.io/components/floating-action-button/guidelines` |
| NHTSA | Visual-Manual Driver Distraction Guidelines, Federal Register 2013-09883 |
| Offline | `web.dev/articles/offline-ux-design-guidelines` |

**Not verified** (not opened, blocked, or only the headings read; anything below that leans on these is marked):

- HIG: Color, Menus, the separate Dynamic Type size tables, VoiceOver, Liquid Glass. Large titles: no page of that name was opened; the title rules below are from Toolbars.
- NN/g: a mobile-specific form article and a list-design article (the form rules below are from the general "Website Forms Usability" page, which names mobile label placement).
- Baymard: `mobile-form-usability-single-column` returned a marketing page; field labels and autofill findings were not read.
- Hoober: the per-zone accuracy numbers (how many millimetres at the centre versus the edges). Part 2's headings were read ("People touch the center of the screen", "People look at the center of the screen", "Fingers get in the way"); the figures were not.
- Luke Wroblewski's mobile form writing (only the large-screen thumb article was read).
- Uber and Lyft driver-app design write-ups: `uber.com/blog/driver-app-redesign` is a 404; an Uber engineering post that opened had nothing on interaction design. Nothing from Uber or Lyft is cited.
- Material 3 bottom app bar. WCAG's own text (contrast figures below are the HIG's table).
- Mobbin (Rover, TaskRabbit provider screens): the Browser pane is not signed in to Mobbin ("Join for free"), so the two pattern references were not seen.
- Johnston and Pickrell's eight heuristics for field technicians are in the JTBD doc and were read by that helper, not by me.

## The checklist

Each rule is written so a screen passes or fails it. "Yard" is why it matters to someone standing in a customer's yard with one free hand.

### 1. Navigation and wayfinding

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| N1 | The tab bar holds places, never actions, and stays visible on every screen except inside a modal task. | HIG Tab bars: "Use a tab bar to support navigation, not to provide actions"; "Make sure the tab bar is visible when people navigate" (exception: a modal covers it) | The way back to today is always one press, in the same spot |
| N2 | As few tabs as the person needs; no More tab for things used daily; never hide or disable a tab by state. | HIG Tab bars: "it's generally easier to navigate among fewer tabs"; "Avoid overflow tabs"; "Don't disable or hide tab bar buttons" | A tech has two places. Nothing to hunt through |
| N3 | Tab labels are single words with an icon. A badge only for what needs the person. | HIG Tab bars: "Use single words whenever possible"; "Reserve badges for critical information" | A badge that is always lit gets ignored; the Inbox badge must mean "someone is waiting" |
| N4 | Each screen has a short title that says where you are (under 15 characters), never the app's name or logo. | HIG Toolbars: "Write a concise title... under 15 characters"; "Don't title windows with your app name" | The header's space goes to the street, not the brand |
| N5 | Standard Back at the top left of a pushed screen, standard Close on a modal. Back's label is where it goes. | HIG Toolbars: "Use the standard Back and Close buttons" | No guessing how to get out with gloves on |
| N6 | The app opens instantly on the screen and state the person left, and for the field that is today with the next stop on top. | HIG Launching: "Launch instantly"; "Restore the previous state when your app restarts" | The phone locks between every stop; each unlock must land on the stop, not a home page |
| N7 | One search, one place, finds everything (name, street, phone, number), and says what it searches. | HIG Searching: "Aim to make your app's content searchable through a single location"; "Clearly display the current scope" | Ryan, when the phone rings mid-job |
| N8 | Same structure for both users; the second user sees more, never a different skeleton. | NN/g heuristic 4 (consistency and standards) | Ryan covers a tech's stop without learning another app |

### 2. The next action and primary buttons

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| A1 | One prominent button per view, for the most likely action. Secondary actions differ by style, not size. | HIG Buttons: "use a button that has a prominent visual style for the most likely action in a view"; "Use style, not size, to visually distinguish the preferred choice" | One look tells you what to do next |
| A2 | The primary is at the bottom, full width, above the home indicator. Rare or secondary actions go up top or in a menu. | Hoober 2013: 49% hold one-handed, 36% cradle, and people shift grip constantly; Wroblewski: upper corners are "arguably the worst place for one-handed use"; Material FAB: "the most important action on a screen" | Thumb reach while the other hand holds a hose or a gate |
| A3 | The label is a verb and its object, in a few words, and carries the amount when money moves ("Charge $95", "Record $145 paid"). | HIG Buttons: "consider starting the label with a verb"; NN/g confirmation: labels "that summarize what will happen" | No reading the body to know what the button does |
| A4 | The primary is never just navigation ("Open visit", "Close", "Continue") when the app could have gone there itself. | NN/g heuristic 7 (efficiency of use); HIG Launching (restore state) | Every extra press is 20 extra presses a day |
| A5 | A destructive action is never the primary and never styled like it. | HIG Buttons: "Don't assign the primary role to a button that performs a destructive action"; Material FAB: not for "minor, overflow, unclear, or destructive actions" | People press the big button without reading |
| A6 | A disabled primary says what is missing, in words, beside it. | HIG Entering data: "make sure people understand that they must provide the required data before they can proceed" | A dead button in sun glare looks like a frozen app |
| A7 | Every button has a press state, and a button that takes time shows progress inside itself. | HIG Buttons: "Always include a press state"; "display an activity indicator when... an action doesn't instantly complete" | Stops double presses on a slow tower |
| A8 | A "more" menu holds only the rare things. Anything done weekly or more has a visible button. | HIG Toolbars: "Prioritize less important actions for inclusion in the More menu"; NN/g progressive disclosure: show "the most important options" first | "Not done" happens every week; it cannot live behind three dots |

### 3. Lists and cards

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| L1 | A row is text first, short enough not to truncate or wrap: the street, then one quiet line. | HIG Lists: "Keep item text succinct"; "Prefer displaying text in a list" | The street is what you look for while driving |
| L2 | The whole row is the target, at least 44 pt tall, and shows it was pressed. | HIG Lists: "Provide appropriate feedback when people select a list item"; HIG Accessibility 44x44 | No aiming at a small link |
| L3 | Order by what is needed next: the next stop first, done last. Group with plain headers. | HIG Layout: "Order content by relative importance"; "Group related items" | The top of the list is always "where now" |
| L4 | State is a word (and may also have a colour): "Late", "Done", "Paid, Venmo", "Waiting to send". | HIG Accessibility: "Convey information with more than color alone" | Colour bars wash out in sun and say nothing to someone who cannot tell orange from green |
| L5 | An empty list says why it is empty and offers the one useful next step. | NN/g empty states: communicate status, give "direct pathways for key tasks" | "Nothing booked today" should not look like a failed load |
| L6 | A list that is loading shows the rows' shape at once, never a blank screen or a lone spinner. | HIG Loading: "Show something as soon as possible"; web.dev: skeleton layouts | On one bar of signal, blank reads as broken |
| L7 | For Ryan's "Everyone" view, each row names its person; each person has one summary line. | NN/g heuristic 6 (recognition, not recall); JTBD structure B | Ryan must not open a visit to learn whose it is |

### 4. Detail pages (the stop, a customer, a job)

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| D1 | The first screen of a stop, without scrolling, answers: where, when, how do I get in, what am I doing, what is special about this yard, what happened last time. | HIG Layout: importance order; JTBD jobs 2 and 10 | Read once at the kerb, hands then free |
| D2 | Everything else (price lines, history, billing) is one press or one scroll away, folded. | NN/g progressive disclosure: "defers advanced or rarely used features to a secondary screen"; HIG Layout: "Use progressive disclosure" | Less to scan through with a glare on the glass |
| D3 | Contact actions (Directions, Call, Text) are buttons with a word and an icon, in the same place on every record. | HIG Buttons: "Ensure that each button clearly communicates its purpose"; NN/g heuristic 4 | Call is where your thumb expects it on a stop, a customer and a job |
| D4 | A value that will be copied or dialled (gate code, phone) is large and has a one-press copy or call. | HIG Entering data: "Get information from the system whenever possible"; HIG Typography: emphasise by size and weight | A four-digit code read at a keypad in the cold |
| D5 | The same object looks the same wherever it opens (the stop from Schedule, from Inbox, from a customer). | NN/g heuristic 4 | One thing to learn |
| D6 | Fixed bars (header, action bar, tab bar) leave at least two thirds of the screen for content. | NN/g mobile UX: "a high content-to-chrome ratio" | On a 6-inch screen every fixed bar costs a fact |

### 5. Forms and data entry (booking, quote lines, money)

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| F1 | Offer choices in place of typing; a short set of choices is visible rows or chips, not a drop-down. | HIG Entering data: "When possible, offer choices instead of requiring text entry"; HIG Text fields: "Present a text field only when necessary"; NN/g forms: "Avoid drop-downs when there are only 2 or 3 options" | Rows can be pressed with a thumb; a native wheel needs two hands and care |
| F2 | Never ask for what the app knows: the customer on this stop, today's date, the price from the catalogue, the zones on file. | HIG Entering data: "Get information from the system whenever possible" | Typing in a yard is the slowest thing a person does |
| F3 | One column. Label above the field, always visible; no placeholder used as the label. | NN/g forms: "Present fields in a single column layout"; labels "immediately above the field for mobile"; "Avoid placeholder text" | A label that vanishes when you type is gone when you are interrupted |
| F4 | The right keyboard for the field: number pad for money, zones and phone; email keyboard for email; no auto-correct on names, streets and email. | HIG Text fields: "show the appropriate keyboard type"; Baymard: 54% of sites fail to use optimised keyboards; number-pad keys are far larger (257x109 against 63x85 pt on an iPhone 6S); disable auto-correct where "the dictionary is weak" | Big keys for cold fingers; no "Dalton" turned into "Dalston" |
| F5 | Check a field when the person leaves it, not while they type; clear the error the moment it is fixed; show a quiet tick when it is right. | Baymard inline validation: "Avoid premature validation"; "Remove error messages as soon as the field is corrected"; "positive inline validation" | Find the typo now, not after the customer has gone inside |
| F6 | Mark the optional fields, and cut the ones nobody needs. Keep it short. | NN/g forms: "Keep it short"; "Distinguish optional and required fields" | A booking at the door is name, phone, street, what, when |
| F7 | A flow done many times a day is one screen; a flow done rarely, with steps that depend on each other, may be steps, with a title per step. | NN/g wizards: they "work well for processes that are performed only occasionally" | Mark done is not a wizard; a new quote may be |
| F8 | The field keeps what was typed through an interruption, a lock, a lost signal and a failed save. | NN/g errors: "Preserve the user's input"; NN/g mobile UX: mobile sessions are interrupted and short | A dog, a customer, a phone call. Then back to the form |
| F9 | The keyboard never covers the field being typed or the button that finishes it. | HIG Virtual keyboards: "keep important parts of your interface visible while the keyboard is onscreen" | No blind typing |
| F10 | Money: the amount is the biggest thing on the screen and final before the payment step opens; every way to pay is visible without a scroll. | HIG Tap to Pay: "Determine the final amount... before"; "Avoid making merchants scroll to access the feature" | The customer is standing there |
| F11 | Pickers show in place, under the field; minutes in coarse steps. | HIG Pickers: "Avoid switching views to show a picker"; "Consider providing less granularity when specifying minutes" | A day is a press on a calendar, a time is a chip |

### 6. Sheets, dialogs, confirmations and undo

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| S1 | No dialog for a routine action that can be undone. Do it, say it, offer Undo. | HIG Alerts: "Avoid displaying alerts for common, undoable actions, even when they're destructive"; NN/g: "Do not use confirmation dialogs for routine actions"; NN/g user mistakes: "Support Undo" (Gmail's undo send) | Twenty "are you sure" a day teaches the thumb to press through all of them |
| S2 | Confirm only what cannot be undone or moves money, and then say exactly what will happen, with buttons that name each outcome. | NN/g confirmation: "before... actions with serious consequences"; "Be specific"; no Yes/No; HIG Alerts: "Avoid using OK" | "Charge $95 to the Visa ending 4242" is a confirmation worth reading |
| S3 | A sheet is for a short, self-contained task; it has a title, a grabber if it resizes, swipe-down and a visible Cancel; a long or multi-step task is a full screen. | HIG Sheets: "For complex or prolonged user flows, consider alternatives"; "Include a grabber"; "Support swiping to dismiss"; HIG Modality: "Always give people an obvious way to dismiss"; NN/g bottom sheets: "Use Bottom Sheets Only for Short Interactions"; "Include a Close Button" | One-thumb dismissal |
| S4 | Never a sheet on a sheet or a dialog on a sheet. | HIG Sheets: "Display only one sheet at a time"; NN/g: "Do Not Stack Bottom Sheets" | Losing your place mid-job |
| S5 | A choice that follows an intentional action is an action sheet at the bottom with at most three choices plus Cancel; it does not scroll. | HIG Action sheets: "Avoid displaying more than four buttons... including the Cancel button"; "Avoid letting an action sheet scroll" | Options at the thumb, all visible |
| S6 | Leaving a sheet with unsaved typing asks once (Keep editing / Discard). | HIG Sheets and Modality: confirm before closing when it would lose user-generated content | A swipe by accident does not eat a quote |
| S7 | An Undo message sits at the bottom, above the action bar, never over a title or a button, stays long enough to read (and until dismissed for VoiceOver), and goes away when its action is no longer undoable. | HIG Accessibility: "Minimize use of time-boxed interface elements"; HIG Feedback: status "near the items it describes"; Hoober: fingers and thumbs work the lower and centre screen | Undo is reachable, and never offers to undo something that has since been paid |

### 7. Feedback, status, loading, errors, offline

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| E1 | Every action answers at once, on the thing acted on: the stop says "On my way sent 10:42", "Done", "Paid, card". | NN/g heuristic 1; HIG Feedback: "integrating status feedback into your interface... near the items it describes" | No wondering, no pressing twice |
| E2 | A significant finish (paid) gets a clear success state, once; routine finishes do not get a celebration screen. | HIG Feedback: "confirm that a significant action or task has completed... reserve this" | Money is the one moment the customer may want to see |
| E3 | Offline is shown always and plainly; each thing waiting to send is marked on itself and counted; nothing is called sent until it is. | web.dev: "Inform the user when the app is offline"; "Update the UI to reflect the current contextual state"; NN/g heuristic 1 | A customer who was never told you are coming is the worst kind of bug |
| E4 | Say when the signal comes back and the queue has gone. | web.dev: "Inform users about connection improvements" | Trust that the day's work left the phone |
| E5 | What needs signal (a card charge) says so before the press, and offers what works now (record cash or check, send an invoice later). | web.dev: "Clarify what is available offline"; HIG Tap to Pay: "Help merchants complete the checkout flow when a payment can't complete" | A back yard with no bars is normal |
| E6 | An error sits next to its cause, in plain words, says what to do, and never blames. It is never only red. | NN/g errors: "Display the error message close to the error's source"; "Use human-readable language"; "Offer constructive advice"; "noticeable, redundant, and accessible indicators" | Fix it and move on |
| E7 | A failed payment shows the result clearly, keeps the amount and method, and offers the next way to pay. | HIG Tap to Pay: "Clearly display the result of a transaction, whether it's declined or successful" | No awkward silence at the door |
| E8 | Loading keeps the rest of the app usable. | HIG Loading: "Let people do other things... while they wait" | Read the gate code while the photos load |

### 8. Messages and conversations

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| M1 | A customer's messages are one thread per customer, newest at the bottom, with the texts the system sent in the same thread. | NN/g heuristic 2 (match the real world: it works like Messages); heuristic 6 (recognition) | Reply knowing what they were told |
| M2 | The reply box is at the bottom above the keyboard; Send is beside it; a failed or waiting message is marked on the bubble with Retry. | HIG Virtual keyboards (keep the working area visible); NN/g errors (near the source) | One thumb |
| M3 | The thread's header names the customer and has Call and the stop it is about, one press each. | HIG Toolbars: "Provide actions that support the main tasks"; D3 above | "Can you come after 3?" is answered by looking at the stop |
| M4 | The Inbox separates "someone is waiting for an answer" from "for your information", and only the first counts in the badge. | HIG Tab bars (badges for critical information); HIG Managing notifications: "accurately representing the urgency" | A badge of 9 payments hides the one customer waiting |
| M5 | Quick replies for the common answers ("On my way", "Running 20 minutes late"), editable before sending. | HIG Entering data (choices over typing) | Short answers without typing |

M1 to M5 lean on general heuristics. No source that studied service-provider inboxes was read (Mobbin's Rover and TaskRabbit screens could not be opened).

### 9. Notifications

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| P1 | Ask for permission in context, after the person has seen value, saying what the notifications will be. | NN/g push: mistake 1 is asking "immediately after launching an app for the first time"; mistake 2 is not saying what they contain; HIG Onboarding: postpone nonessential setup | A tech says yes when he sees "we will tell you when your day changes" |
| P2 | Time Sensitive only for what matters now (your day changed, a customer is waiting, a payment failed). Never bursts, never two for the same thing. | HIG Managing notifications: "Use the Time Sensitive interruption level only for notifications that are relevant in the moment"; HIG Notifications: "Avoid sending multiple notifications for the same thing"; NN/g mistake 3 | A phone that buzzes all day gets muted |
| P3 | A notification is one short sentence that stands alone, opens the exact record, and carries no gate code or card detail. | HIG Notifications: "concise, informative"; "Avoid including sensitive, personal, or confidential information"; tapping "display[s] related content" | Read on the lock screen at a red light, safely |
| P4 | Offer actions that finish the job without opening the app where it is safe (Reply). No action that just opens the app. | HIG Notifications: "Provide beneficial actions"; "Avoid providing an action that merely opens your app" | |
| P5 | In-app settings to turn each kind off. An error is shown in the app, not sent as a notification. | HIG Managing notifications: "Make sure people can manage their notification settings within your app"; HIG Notifications: "Use an alert, not a notification, to display an error message" | |

### 10. Typography, spacing, contrast, touch targets

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| T1 | Body text 17 pt by default; nothing under 11 pt ever; anything a person must read to do the job is 15 pt or more. | HIG Typography table: iOS default 17 pt, minimum 11 pt. (The 15 pt floor is my judgment for outdoor reading, not a source.) | Arm's length, sun, safety glasses |
| T2 | No light weights; hierarchy by weight and size, two or three levels. | HIG Typography: "avoid light font weights"; "Adjust font weight, size, and color... to emphasize important information" | Thin grey text disappears in glare |
| T3 | Text contrast at least 4.5:1 up to 17 pt, 3:1 for 18 pt and up or bold; check both appearances. | HIG Accessibility contrast table | Sun halves what the screen can show |
| T4 | Targets 44x44 pt at the least (28 is the hard floor), about 12 pt of space around a bordered control; the field's own floor of 48 stands. | HIG Accessibility: default control size 44x44, minimum 28x28; "about 12 points of padding around elements that include a bezel"; NN/g: 1 cm by 1 cm; Material: 48x48 dp, about 9 mm | Thumbs, gloves, wet hands |
| T5 | Two different actions are never small and adjacent (Edit beside Cancel; Charge beside More). | NN/g touch targets: "Mind the gap: crowding causes errors" | A slip must not cancel a line or charge a card |
| T6 | The layout holds at the largest text sizes: rows grow, nothing that matters truncates. | HIG Typography: "Make sure your app's layout adapts to all font sizes"; HIG Accessibility: enlarge "by at least 200 percent" | The older tech with text set large |
| T7 | Content that matters is in the centre and lower part of the screen; the top edge is for titles and the rare action. | Hoober part 2: "People touch the center of the screen", "People look at the center of the screen" (per-zone figures not verified); Wroblewski on top corners | Where the eye and thumb already are |

### 11. Motion and haptics

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| H1 | Haptics only with their system meaning: success for done and paid, failure for a decline or a failed send. Never on every tap. | HIG Playing haptics: "Use system-provided haptic patterns according to their documented meanings"; "Avoid overusing haptics" | You feel "paid" without looking |
| H2 | A haptic always comes with something on screen, and the app works with haptics off. | HIG Playing haptics: "complement other feedback"; "Make haptics optional" | |
| H3 | Motion shows where something went (the stop moves to Done); it is short, and honours Reduce Motion. | HIG Accessibility (adaptable); HIG Feedback | Seeing the stop leave "next" is the confirmation |

### 12. Accessibility

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| X1 | Every control has a spoken name that says what it does and to what ("Call Christopher"). | HIG Accessibility: "Describe your app's interface and content for VoiceOver" | Also what Voice Control needs: "tap Mark done" with dirty hands |
| X2 | Nothing depends on a gesture alone (swipe, long press, drag); each has a visible button. | HIG Accessibility: "Offer alternatives to gestures"; "Support simple gestures for common interactions" | Gloves |
| X3 | Nothing important disappears on a timer. | HIG Accessibility: "Minimize use of time-boxed interface elements" | Looked away at the dog; the Undo was gone |
| X4 | State and feedback reach more than one sense: a word and a colour, a haptic and a visual. | HIG Accessibility: "Perceivable... doesn't rely on any single method"; HIG Feedback: "Make sure all feedback is accessible" | Sun, noise, gloves |
| X5 | Common tasks can be done by voice (Siri and Shortcuts: "on my way", "mark done"). | HIG Accessibility: "Integrate with Siri and Shortcuts to let people perform tasks using voice alone" | Later; named so the model allows it |

### 13. On the move (glanceability)

| # | Rule | Source | Why in a yard |
|---|---|---|---|
| G1 | Anything a person may look at while the truck is moving is readable in a glance of two seconds or less, and the whole task in twelve. In practice: the next-stop card is street, window, one way-in line, one button. | NHTSA 2013: tasks should be doable "with glances away from the roadway of 2 seconds or less and a cumulative time... of 12 seconds or less". This is guidance for in-vehicle devices, used here as a design budget, not as a claim that the app is safe to use while driving | The app should never need reading on the road |
| G2 | No typing and no multi-step flow is needed between "leave this stop" and "arrive at the next": Directions hands off to Maps in one press. | Same; HIG Entering data | |
| G3 | The app picks up where it was after every lock and interruption. | NN/g mobile UX: "attention on mobile is often fragmented and sessions... are short"; HIG Launching | |

## How to use this

The review scores each screen against these rule numbers. When a new field screen is built, walk the hot path against sections 2, 4, 6 and 7 first; they are where a stop is won or lost.
