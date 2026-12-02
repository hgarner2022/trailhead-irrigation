# The team phone app: build plan (decided, Dec 2 2026)

Status: decisions made; Storybook only, nothing wired. This is the one doc a builder follows. It is built from `2026-12-02-field-jtbd-research.md` (what field people need), `2026-12-02-field-heuristic-review.md` (what is wrong with the screens, with the hot-path storyboard) and `2026-12-02-field-ux-best-practices.md` (the rules). Where an older doc disagrees, this one wins.

## Rules that do not bend

1. One product: the same data, records, words, states and components as the office admin (`docs/DESIGN.md`). Brand orange primary. No invented flows or words; every NEW word is listed at the end for Hannah.
2. Two users. **Ryan** (admin) is responsible for everyone and for his own stops. A **tech** is responsible only for his own stops and sees only his own schedule and customers (`docs/ROLES.md`).
3. Not in the app, for anyone: Reports, Settings, price list, message templates, a time clock.
4. One pinned, full-width primary per screen that names what it does. Routine actions act at once with Undo; a dialog only for money or the irreversible.
5. The app never says "sent" or "paid" before it is true.

## Decisions (Hannah's, or made for her where she said "you decide")

| Topic | Decision |
|---|---|
| Places | **Schedule** (opens on today) and **Inbox** for everyone. Ryan also has **Search** and **More**. |
| "+" | In the header for BOTH roles (Hannah, Dec 1: a tech must be able to book a job, send a quote and collect). It opens New job, New quote, New customer. The research's "no + for a tech" is overruled by her. |
| Search | A tab for Ryan; for a tech, the header magnifier, limited to his own customers plus New customer. |
| More (Ryan) | Customers, Jobs, Quotes, Invoices, Requests, notification settings, who is signed in, Sign out. |
| On my way | No confirm sheet. It texts at once with a 10-second Undo at the bottom (the office Schedule's own pattern), then opens the stop. "Start without notifying" is under More. |
| Mark done | No dialog. Acts at once with Undo. "Done on another day" is under More. |
| Reassign | Ryan can move or reassign any stop from the phone; "Me" is the first person offered. |
| Type size | Body 17 on every phone screen, office door included, so it stays one system: the phone is one step larger than the desktop, everywhere. Quiet lines 15, nothing under 13. |
| Not done | A visible secondary beside Mark done. Reason rows (the office's reasons), then the calendar already on the soonest open day with its times, then "Move and text". "Later" is the quiet choice and sends it to Unscheduled with the reason. |
| Tech's charge | No cap, no alert (Hannah, Dec 2). |

## The hot path: 4 presses a stop (was 7)

On my way, Mark done, Charge $95, Next. The storyboard, screen by screen, is in the heuristic review ("Redesign: the hot path"). In short:

1. **Schedule, today.** Title "Today, 1 of 5 done". Ryan only: one line per person ("Tech Two, 9 of 22 done, 1 late"); pressing a line shows that person's day. The next-stop card: window, street largest, customer and service, gate code with Copy, the way-in line, Directions, Call, Text. Then "Ahead" rows, "Done" folded. A day strip with Today lit. Pinned: **On my way**.
2. **The stop.** First screen with no scrolling: window and state chip, gate code and way in, Directions / Call / Text, the yard's facts (zones, controller, backflow) and the last visit (date, service, who, newest note), then the checklist. Below: photos, a note, then price and history folded. Pinned: **Mark done**, with a quiet **Not done** beside it. Someone else's stop says whose it is under the title.
3. **Paid?** The amount large, the card on file chosen and said once, Check / Venmo / Cash as rows above the bar. Pinned: **Charge $95**. No signal: the card row says it needs signal and the other ways are offered.
4. **Paid.** "$95 paid", how, and where the receipt went (the true channel). Pinned: **Next: 153 Weld County Rd 5**.

## Inbox

One list, unread first, two groups: waiting on you, earlier. Rows are customer messages (opening the thread) and the office's Needs action items. Ryan's rows name the person or stop; a tech's Not done lands in Ryan's Inbox with its reason. A thread: the customer's history (automatic messages as quiet rows, delivery state on each), a reply box, Call in the header, and the stop it belongs to. Text on a stop opens the same thread. If customer replies are not modelled in the office prototype, the thread shows what we sent and the doc says two-way texting is a real-build item; nothing is faked.

## The rest of the top problems (heuristic review, numbers are its own)

- 1: offline states say "waiting to send", never "sent". 4, 5: the Paid screen. 6: Undo at the bottom, never over a title. 9: Move opens on the soonest open day with 48 px cells. 11: Search shows people first with Call on the row. 13: the Schedule (today first, day strip, Today button, person on a row in Everyone, Late shown, Unscheduled with Place). 14: office pages on a phone start with the title, state and Call / Text, with long sections folded. 15: no small targets pressed together.

## Build order (each step ends with screenshots at 375 by 812 that a person has looked at)

1. Navigation shell: Schedule + Inbox (+ Search, More, "+") and the type size.
2. Schedule's today view and the stop screen (the hot path, steps 1 to 4 above), with Not done.
3. Inbox and threads.
4. Search, Ryan's team lines and reassign, Unscheduled with Place.
5. Office pages on a phone (problem 14), Book a job and quote trimmed to the storyboard's order without losing a field.
6. Offline truthfulness everywhere, push notification design, the Design system "Field app" page and docs.

## New words needing Hannah's yes

"This yard" and "Last visit" (headings on the stop), "Texted Christopher: Ryan is on the way. Undo", "Will text Christopher when there is signal", "On my way, waiting to send", "Next: (street)", "Waiting on you" and "Earlier" (Inbox groups), "Tech Two's stop", "Move or reassign", "Needs signal". Until she answers they are built as written here and listed on the Design system page.

## Before any real (Expo) build

Thirty minutes each with Ryan and one tech, using the ten questions at the end of the JTBD research. Desk research cannot replace it.

## New words built (one list for Hannah, Dec 2 2026)

"This yard", "Last visit" (headings on the stop); "Texted Christopher: Ryan is on the way." (the Undo line); "Will text Christopher when there is signal"; "On my way, waiting to send"; "Start without notifying" (now under More); "Done on another day" (under More); "Next: 153 Weld County Rd 5" (the pinned button after Paid); "Waiting on you", "Earlier" (Inbox groups); "Aaron's stop" (under a stop that is not yours); "Aaron's day" (a pressed team line); "Move or reassign", "Who", "Me, Ryan Garner" (the person row), "Without texting"; "Place" and "Place and text Christopher", "Place Christopher" (Unscheduled); "Needs signal." (a card with no signal, was "No signal."); "Aaron could not finish 312 Cherry Ave: Could not get in." (the row a tech's Not done leaves in Ryan's Inbox); "Call Christopher" (the search row). Everything else is the office's own.
