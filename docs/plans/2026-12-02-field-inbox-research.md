# The team app's Inbox: how good apps organise one

Date: Dec 2 2026. Status: research only, no code. Why: Ryan on the prototype's Inbox: "What even is an inbox? It's not organized. There's no filters." The earlier field research (`2026-12-02-field-jtbd-research.md`, `2026-12-02-field-ux-best-practices.md` M4) said only "one list, waiting on you, then earlier" and read no source on inbox structure. This fills that gap. Everything below was read on Dec 2 2026 unless marked UNVERIFIED.

## Summary and the recommended structure

1. **The word is the first problem.** In field-service apps "Inbox" and "Messages" mean customer text threads only (Housecall Pro, ServiceTitan, Jobber). Things that need the owner are called **To do** (Jobber Home) and system events sit behind a bell (Jobber activity feed, Housecall Pro Notification Center). No app read puts all three in one flat list. Ours does, under a name that promises a fourth thing.
2. **Recommended: one place, a to-do list, in sections, with a short chip row (structure B below).**
   - **Name:** "To do" (Jobber's word, admins only there too). Second choice "Needs action", which the desk Home already says. Hannah picks; not "Inbox".
   - **Sections, fixed order, a count on each heading:** Visits today (past its window, a tech's flagged visit) · Customers waiting (a text or call to answer, a new request, an accepted quote, a customer's change) · Money (card failed, done and unpaid, invoice past due) · Updates (for your information; folded, never counted).
   - **Sort:** inside a section, longest waiting first, with the wait shown at the right ("2 h", "Mon").
   - **Filters:** one chip row, single choice, with counts: All · Visits · Customers · Money. Ryan also gets the Schedule's own people switch (Me, each person, Everyone). No tabs, no segmented control, no saved filters. The chips are hidden while the whole list fits one screen.
   - **Row:** icon for the kind · who (customer, and the tech's initials for Ryan) · what, in the product's own words ("Card failed, $145, fall blowout") · the wait · ONE button in words that finishes it (Reply, Call back, Collect, Remind, Open visit). A press anywhere else opens the record.
   - **Done, not read:** a row leaves by itself when the fact changes (answered, paid, marked done). Only rows with nothing to do (Updates, a text that needs no answer) have Done, by swipe and by a button in the open record, with Undo. No snooze in v1. Done rows stay reachable under "Done today".
   - **Badge:** the number of open rows in the three action sections. Never unread count, never Updates.
   - **Customer conversations:** one place, not two. A text waiting for an answer is a row under Customers waiting; the thread opens from the row and lives on the customer. A Messages tab is added only when texting volume earns it (today inbound texting is barely built).
   - **Ryan:** everything, Everyone by default, each row naming the person. **A tech:** his own stops only, two sections (Your day changed, From Ryan), no Money, no chips.
   - **Empty:** the desk's own words, "Nothing needs you.", then Done today when there is any.
3. **Three strongest pieces of evidence.** (a) Jobber's Home: an admin-only To do list by type, urgent items "highlighted and moved to the top", texting behind its own Messages icon, the bell a separate feed. (b) Housecall Pro's Notification Center explicitly leaves chats out, and its Inbox holds only conversations: the market leader's two products keep alerts and conversations apart. (c) Front, GitHub and Linear all organise by state, not by read: Front's Open / Later / Done, GitHub's Done "removes the notification from your inbox", Linear's Priority tab for what "need[s] your attention".

## Three structures considered

**A. Two places: Messages tab plus a To do block on the Schedule (the Jobber model).**
Schedule top: "To do: 2 visits, 3 customers, 1 payment", each line opening a filtered list. Bar: Schedule, Messages, Search, More.
For: exactly what Jobber and Housecall Pro users know. Against: the earlier research ruled that Ryan's "needs me" list is not his home (he is on a roof, his day comes first); a Messages tab for a business with almost no inbound texting is an empty tab; a tech gains a third place.

**B. One place, To do, sectioned by what to do, chips to filter (recommended).**
```
To do                         [Everyone v]
[All 6] [Visits 2] [Customers 3] [Money 1]
VISITS TODAY 2
  ! Tech Two · 480 Briggs St   past its window   40 min  [Open visit]
CUSTOMERS WAITING 3
  Andrea Reyes  "Can you come after 3?"            2 h    [Reply]
  New request · Sam Ortiz, Erie                    Mon    [Open]
MONEY 1
  Card failed, $145 · Dana Li, fall blowout        1 d    [Collect]
UPDATES 4  >
Done today 5  >
```
For: answers both complaints (organised by sections, filtered by chips) without a new tab; one skeleton for Ryan and the tech; rows clear themselves. Against: sections and chips say the same thing twice on a short list, which is why the chips hide until the list is longer than a screen.

**C. One tab, a switch at the top: To do | Messages | Updates.**
Three lists, each flat, newest or longest waiting first. Maps one to one to Jobber's To do, Messages and bell. For: clean separation. Against: a waiting text is both a to-do and a message, so it shows twice or hides in the second list; three lists to check on a phone in a yard; a badge must be split three ways. ServiceTitan's four message tabs (Conversations, Threads, @Mentions, Emails) show where this goes.

## The eight answers, each with its evidence

| # | Question | Answer | Evidence |
|---|---|---|---|
| a | One place or two; the name | One place while texting is light; conversations are a section and a filter, the thread lives on the customer. Call it To do. | Jobber Home; HCP Inbox vs Notification Center; Slack's 2026 Activity puts DMs in the one feed with only "All notifications and DMs" shown by default |
| b | Organise by | Type of thing to do (sections), ordered by urgency of the section; inside, longest waiting first. Person is a filter, not a grouping. Time alone is what we have now and what Ryan called unorganised. | Jobber To do (by type, urgent on top); SAP Fiori (date by default, by type "to handle a high volume", a group takes its most urgent item's priority; read through a search summary, the page itself refused) |
| c | Filters | 3 type chips plus All, single choice, counts; a people switch for Ryan. Chips, because they filter one list; the segmented control stays what it is in the admin, a switch between views. | HCP Notification Center: All / Unread plus "filter by group"; ServiceTitan: an Unreads toggle; GitHub ships 4 default filters before any custom ones; NN/g filters: only the dimensions users care about, a simple filter beats a faceted one |
| d | Row and its action | Who, what, the wait, one button in words; press opens the record; swipe only for Done on rows with nothing else to do, with a visible Undo and the same meaning on every row. | NN/g contextual swipe: "Limit contextual swipe to destructive actions", keep it consistent, make undo "highly salient"; Jobber: a to-do item opens the filtered list of that work |
| e | Badge | Open rows that need the person. | Apple HIG Tab bars: "Reserve badges for critical information so you don't dilute their impact and meaning"; Gmail notifies for Primary only; HCP's bell count vanishes on opening the bell, so it says nothing about what is still waiting |
| f | Read or done | Done, and mostly automatic. Unread (a dot) only inside Updates and on a thread. | Front: Open (active), Later (snoozed and waiting), Done; GitHub: Done vs Mark as read are different actions and only Done clears the row; Linear: delete and snooze, with "show unread first" as an option, not the structure |
| g | Owner and tech | Same screen. Ryan: all people, Everyone by default, the people switch from the Schedule. Tech: own stops, no Money, no chips. | Jobber: non-admins "don't see the to-do list" at all; HCP: a tech sees a customer chat only while on that customer's job; HCP task notices go to the assignee only |
| h | Empty | "Nothing needs you." and Done today. | Already the desk Home's words; the best-practices doc's rule that the same thing reads the same everywhere (D5) |

## What each product does (as read)

**Jobber (phone).** Home has Map and up next, To do, Business health, Discover. To do is for admins: new requests, assessments completed, quote changes requested, approved quotes, action-required jobs, jobs requiring invoicing, invoices awaiting payment and past due. "When an item is considered urgent, it will be highlighted and moved to the top of the to do list." A row opens the filtered list. Top menu: More, the bell (activity feed: clock-ins, clients, requests, quotes, jobs, invoices, payments, notes; follows the web filters), Messages (two-way texts, permission-gated). Non-admins see only their appointments. <https://help.getjobber.com/en/articles/home-in-the-jobber-app/>. Push kinds (new request, booking, message, quote viewed or approved): <https://help.getjobber.com/en/articles/push-notifications-from-the-jobber-app/> (search summary only).

**Housecall Pro.** Inbox is a bottom tab and holds conversations only, in workspaces Customers, Employees, Community; the phone's "All Comms" is "all recent conversations in chronological order" with filtered views; an unread toggle on web; Mark all as read; archive (a new customer text un-archives); no open or closed status; a tech is in a customer chat only while assigned to that customer's job. <https://help.housecallpro.com/en/articles/5981299-messaging-within-your-housecall-pro-inbox>. The Notification Center is separate: estimates, invoices and payments, tasks; tabs All and Unread; filter by group; newest first; unread is a blue dot; chats and calls "don't appear there"; recipients per notice are assignees, admins or office staff; the article says web only. <https://help.housecallpro.com/en/articles/9270072-notification-center>

**ServiceTitan Field.** Messages in the main bar: tabs Conversations, Threads, @Mentions, Emails; an Unreads toggle on iOS; inside a conversation, tabs Internal chat, Email, SMS (permission-gated). No to-do list in it. <https://help.servicetitan.com/docs/view-and-send-messages-in-fma>

**Workiz.** Calls its Message Center "the one-stop shop for most of your business's important notifications" (search summary). Both help pages refused the fetch (403). A "Needs Attention" bar could not be confirmed anywhere: UNVERIFIED. <https://help.workiz.com/hc/en-us/articles/18054341156625-Workiz-Message-Center-overview>

**FieldPulse.** Email, in-app and push notices; the phone menu has "all notifications/reminders"; each person sets their own push (search summary; the page timed out). <https://help.fieldpulse.com/using-fieldpulse/communications-notifications/notifications-master-guide>

**Linear Inbox.** Everything subscribed arrives; a Priority tab separates what "need[s] your attention from other updates"; options Show snoozed, Show unread first; actions snooze, delete, mark read, unsubscribe; no archive. <https://linear.app/docs/inbox>

**GitHub notifications.** Shows read and unread by default; triage is Done ("marks a notification as completed and removes the notification from your inbox"), Save, Unsubscribe, Mark as read; default filters assigned, participating, review requested, mentioned; up to 15 custom filters. Mobile swipe actions and grouping by repository: UNVERIFIED (not on the pages read). <https://docs.github.com/en/account-and-profile/managing-subscriptions-and-notifications-on-github/viewing-and-triaging-notifications/managing-notifications-from-your-inbox>

**Front.** A person's workspace is Open (assigned, followed, tasks), Later (snoozed and waiting), Done (resolved and archived), for "clearer prioritization". <https://help.front.com/en/articles/3449728>, tabs by status <https://help.front.com/en/articles/2159> (search summary).

**Slack.** The legacy Activity tab is one chronological feed with filters for mentions, threads and reactions and an Unreads button; the Jan 2026 Activity adds DMs to the feed and hides every filter but All and DMs by default (search summary of <https://slack.com/help/articles/46751260742035-Introducing-the-new-Activity-view-in-Slack>).

**Gmail.** Five fixed categories; Updates is for mail that "may not need immediate attention"; with notifications on, "you only get them for messages in the Primary category". <https://support.google.com/mail/answer/3094499>

**Superhuman.** Splits are saved filters shown as tabs (Important, Other, Team, VIP, Calendar); the time-saved figures are the vendor's own. <https://help.superhuman.com/article/581-split-inbox-basics> (search summary).

## Guidance (as read)

- **NN/g, indicators, validations, notifications.** "Action-required notifications alert the user of an event that requires a user action"; "Passive notifications are informational" and "can easily be missed". Two kinds, treated differently: the case for Updates as its own folded section. <https://www.nngroup.com/articles/indicators-validations-notifications/>
- **NN/g, contextual swipe.** No signifier, so hard to find; limit it; keep it consistent; undo "highly salient". <https://www.nngroup.com/articles/contextual-swipe/>
- **NN/g, filters vs facets.** Filters help only on the dimensions users care about; a simple filter is "easier to understand". No count given. <https://www.nngroup.com/articles/filters-vs-facets/>
- **Apple HIG, Tab bars.** "Use a badge to indicate that critical information is available." "Reserve badges for critical information so you don't dilute their impact and meaning." <https://developer.apple.com/design/human-interface-guidelines/tab-bars>
- **Apple HIG, Notifications.** "Use a badge only to show people how many unread notifications they have." "Keep badges up to date." That is the app-icon badge; the tab's badge is ours to define, and the Tab bars rule governs it. <https://developer.apple.com/design/human-interface-guidelines/notifications>
- **Apple HIG, Managing notifications.** Time Sensitive only for "an event that's happening now or will happen within an hour": the test for what belongs in Visits today. <https://developer.apple.com/design/human-interface-guidelines/managing-notifications>
- **Design systems.** Alberta's notification panel: tabs unread, urgent, all. SAP Fiori: by date by default, by type for volume. Both through search summaries. <https://design.alberta.ca/components/work-side-notification-panel>

## Not read, so not relied on

Material 3 badges, chips and lists (the pages returned no text). Intercom, Missive, Things, Reminders, Apple Mail and Notification Center grouping. Any controlled study of grouping by intent against grouping by time, or of the cost of mixing messages and alerts: none was found, so that claim rests on what the products do, not on research. What field people call the list beyond Jobber's "To do": a question for Ryan.

## Questions for Hannah

1. The name: "To do", "Needs action", or another word Ryan uses?
2. Is a text that needs no answer cleared by Ryan (Done) or by itself after a day?
3. Should "done and unpaid" and "invoice past due" be on the phone at all, or stay on the desk Home?
