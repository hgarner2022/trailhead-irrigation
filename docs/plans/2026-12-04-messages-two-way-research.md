# Messages in the phone app: two-way texting, the way Jobber does it

Date: Dec 4 2026. Written before the build, from Jobber's own help pages (both dated Dec 2 2026):

- Two-way text messaging in the Jobber app: https://help.getjobber.com/hc/en-us/articles/1500010708402-Two-Way-Text-Messaging-in-the-Jobber-App
- Two-way text messaging: https://help.getjobber.com/hc/en-us/articles/360051087154-Two-Way-Text-Messaging

The owner's direction (Dec 4 2026): "There should be a back and forth. Go look at Jobber, how they do this." This replaces the earlier rule that inbound replies are not modelled.

**The prototype shows replies the live system cannot receive yet.** Today `src/lib/messaging/inbound.ts` acts only on STOP and START and ignores every other inbound text. Every customer reply, every "unread" dot and every sender name in the prototype is sample data in the one world (`src/lib/admin/fixtures/world-messages.ts`). Nothing is sent or stored. The backend changes are in `docs/plans/2026-12-03-exact-time-backend-changes.md`, "Two-way texting".

## What Jobber does (facts from the two pages)

1. One company number and one shared message centre. Every text, automatic or typed by a person, goes out from it and customers reply to it. A client's replies and the business's messages are ONE back-and-forth thread per client.
2. The list is one row per conversation: client name, phone number, a preview of the newest message. Unread is a red dot on the row and a count on the Messages icon; a red dot means the client wrote and someone needs to reply. Read state is shared: once one person opens a thread it is read for everyone. A search bar matches name or phone number. One filter, Unread. A Compose icon starts a new message (search a client or type a number).
3. In a thread each message we sent shows who sent it (the team member's name; automatic ones show the company system). Each has a time (the time today, the weekday after 24 hours). A message about a visit, quote or invoice has a button that opens that record. You reply in the "Send a message" box at the bottom; a draft is kept if you leave. A failed message shows in red.
4. "More actions" at the top right of a thread: Mark as unread, View client.
5. From a client's page, or a visit, request, quote or invoice, a Message icon opens that client's conversation.
6. A text from a number that is not a client shows as Unknown until it is added as a client.
7. STOP: the client opted out, the business is told, email is suggested instead.
8. Threads are texts only. Email is not in the thread.
9. A push notification for each new client text, with the name and the words.

## Jobber to ours

| Jobber | Ours in the phone app | Words |
|---|---|---|
| One shared thread per client, both directions | One thread per customer: the customer's replies left (neutral bubble), ours right (navy bubble) | none new |
| Row: name, number, preview, red dot, count on the icon | Row: name, street, number, newest text's first line, time, red dot when the customer wrote last and nobody has opened it; the Messages tab count is the number of red dots | existing |
| Read is shared | One read set per organization (in the prototype, app state) | none |
| Search name or number | Search name, street or phone | existing: "Search by name or street" |
| Unread filter | One chip, "Unread" | Unread (Jobber's, also the office's Messages) |
| Compose | The existing "+" opens a customer's conversation (Search); the compose control is an icon named "Send a message" | existing |
| Sender under each message | "Ryan", "Aaron", automatic "Trailhead", then time and the office's delivery words | existing delivery words |
| Button to the record | "Open visit", "Open job", "Open invoice" under a message about one | existing |
| Draft kept | Per customer, kept while the app is open | none |
| More actions | "More" with "Mark as unread" and "Open customer" | existing office word for View client |
| Text only | The composer sends a text; emails stay in the customer page's Messages block | none |
| STOP, unknown number | The composer is replaced by the office's own sentence; an unmatched number is titled with the number | existing |
| Tech vs owner | Ryan sees every conversation; a tech sees and replies only for customers on their own visits | existing decision |

## Where the prototype is not Jobber

- No pictures (no MMS).
- No push notification in the prototype; Push settings already name the kinds.
- No Compose search of numbers: the existing "+" and Search open a customer's conversation.
