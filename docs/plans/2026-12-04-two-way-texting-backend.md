# Two-way texting, backend (Dec 4 2026)

Status: built on branch `two-way-texting`, local commits only. Not pushed, not deployed. The migration (0028) is additive.

## Jobs to be done

- A customer who replies to one of our texts is heard: the reply is kept, tied to the customer, and the team is told.
- Anyone on the team opens one inbox, sees who wrote last, answers from the thread, and the whole team sees it as read.
- Ryan on a job sees what a customer of his said, without money or contact details he may not read.
- Nothing is sent to the customer automatically, STOP and START keep working, and a reply to a number we do not know is kept, not lost.

## What Jobber does (the reference)

Sources: help.getjobber.com "Two-Way Text Messaging" (web) and "Two-Way Text Messaging in the Jobber App".

- One dedicated number for the account and one shared message centre.
- A row per client: name, phone, newest message as a preview, a red dot when the client wrote and nobody opened it. Read state is shared by the whole account.
- Search by name or phone; an Unread filter.
- A thread shows who sent each message; automatic ones are sent by the company.
- A button from a message to the visit, quote or invoice it is about; a reply box; Mark as unread; View client.
- A number not yet a client shows as Unknown until it is added. STOP is handled. Texts only.

This build is the backend for that. Every item above has an API behind it except "a button to the quote" (we have no quotes yet) and the screens themselves.

## Decision: a new table, not inbound rows in `message_log`

`message_log.customer_id` is required, and its unique key is `(kind, customer_id, key)`. An unknown number has no customer, so it cannot be a `message_log` row without making that column nullable, which would touch every reader (delivery reports, the timeline, Home's text problems, `messages.list`, `isFirstText`, consent checks). `message_log` is also "one row per message we sent" in every one of those readers. A separate `inbound_message` table leaves all of them exactly as they are. The cost is that a thread is two tables merged on read (`loadThreads`), which at Trailhead's size (a few thousand texts a year) is one indexed query each.

## Data model

Migration `drizzle/0028_two_way_texting.sql`: one new table, one new nullable column, indexes. Nothing is dropped, renamed or backfilled.

- `inbound_message`: id, organization_id, customer_id (nullable), from_phone, body (cut at 1,600), twilio_sid, media_count, ambiguous, keyword, received_at, read_at, read_by, created_at. Unique `(organization_id, twilio_sid)`. Indexes on `(organization_id, customer_id, received_at)` and `(organization_id, from_phone, received_at)`.
- `message_log.sent_by` (nullable text): who typed an office text.

Every field has its row in `docs/DATA_MODEL.md` (where it lives, who sets it, every surface that shows it). No other table changes. `admin_alert` and `event` get a new kind each, which are values, not columns.

## The rules

1. **Receive.** The webhook keeps its signature check (403 unsigned, 503 before Twilio is set up) and its empty response. It calls `receiveInboundText`: `handleInboundText` first (STOP and START write their consent row exactly as before), then the text is stored once per Twilio sid. A repeat stores nothing, adds no event and no Home row. A payload with no sender is answered 200 and stored nowhere; a text with no sid is acted on (STOP, START) and not stored. A database error answers 500 so Twilio retries, and the sid makes the retry safe. No automatic answer goes to the customer.
2. **Match.** By the sender's number within the organization, normalised as outbound numbers are (`normalizePhone`, E.164; a customer stored with a raw number still matches). Several customers with the number: the most recently active gets it (the newest message we sent them, else their own last change) and the row is marked `ambiguous`. No match: stored with no customer, and the conversation is keyed by the number. When a customer is later given that number, the unlinked texts join their conversation at read time.
3. **Organization.** The webhook has no organization in it; like the checkout it uses the oldest (today the only one). If a second organization ever exists, the webhook needs the To number mapped to an organization.
4. **Read state** is one flag per text, shared by the whole team. A conversation is unread when it has any unread reply. `conversations.markRead` marks every reply read; sending an office text to the customer does the same (answering is reading); `conversations.markUnread` marks the newest reply unread. STOP and START are stored unread and raise the Home row like any other text (changed Dec 23 2026: a customer who texts only "Cancel" may mean the visit; before that they were stored already read and raised nothing).
5. **Tell the team.** One `admin_alert` per conversation, kind `text-reply`, key the conversation id, so repeats update it. Cleared when the thread is read or answered; opened again by a new reply or by Mark as unread. One `event` `message.received` on the customer (preview only, never the body, never for an unknown number or for STOP and START). **No email or text to staff** by default. The design asked for it only if a setting says so; no such setting is built (open choice below).
6. **Who sent.** `messages.send` kind `note` now stores `sent_by`. Automatic messages have none and read "Trailhead".
7. **Replying** uses the existing path and nothing new: `messages.send` `{ customerId, kind: "note", text }`. It already refuses a customer who replied STOP ("This customer replied STOP, so no texts can go until they reply START."), adds the first-text STOP line, and while `TEXTS_PAUSED` is on sends the words by email instead (so that reply is not in the text thread). Replying to an unknown number is refused in this build: the send needs a customer.
8. **Privacy.** `conversations.*` need the `read` scope, so a signed-in customer and the checkout visitor are refused by `callApi`. Marking needs `write`. A tech reads only conversations of customers they have had a visit with (the visit's person is them, by email), sees their phone and street as an admin does (owner, Dec 7 2026), never a receipt, invoice or card text, and cannot mark read (shared state is the office's). **Update, Dec 7 2026 (owner: a tech can send texts, "remember On my way"):** a tech may send On my way and a free-text note through `messages.send` (now scope `collect`, with every other kind refused to a caller without `write`), only to a customer on a visit assigned to them; anyone else's customer answers "Customer not found", On my way needs the visit to be theirs, texts only. Everything else in rules 6 and 7 holds for them (`sent_by` is their email, answering reads the thread). Unknown-number conversations are for staff only. Reply bodies are not in events, analytics or logs.

## API

| Name | Path | Scope | What |
|---|---|---|---|
| `conversations.list` | GET `/conversations` | read | One row per conversation, newest first. `unread`, `q` (name, street, phone digits), `limit`, `cursor`; answers `unreadCount` before the filters. |
| `conversations.get` | GET `/conversations/{id}` | read | The texts both ways, oldest first: direction, body, time, sender, kind, delivery words, `about` (visit or invoice), media count, keyword. `limit` newest, `truncated`. Does not mark read. |
| `conversations.markRead` | POST `/conversations/{id}/read` | write | Shared read, clears the Home row. |
| `conversations.markUnread` | POST `/conversations/{id}/unread` | write | Newest reply unread, Home row back. |

Ids are `customer:<customer id>` or `phone:<number>`. A conversation exists once the customer has replied or a person has typed a text to them; automatic texts alone do not make one. The OpenAPI document and the MCP tools read the same `handlers` array, so they pick these up with no other change.

## Words a staff member reads

- Home row: "Andrea Dalton texted: <first 120 characters>" ("+17205550999 texted: ..." for an unknown number; "(picture)" or "(no words)" when there are no words).
- Customer's Notes and history: "the customer: Replied by text: <first 120 characters>".
- `conversations.*`: "Unknown" as the name and sender of a number no customer has; "Trailhead" as the sender of an automatic text; the existing delivery words ("Sent", "Delivered", "Not delivered: Filtered by the carrier").
- API errors: "This conversation has no reply to mark unread".

## Not in this build

- Any admin or phone screen: the Messages inbox, the thread, the reply box, the Home row's drawing (Home skips `text-reply` until the screen exists, so it never shows as a failed task).
- Push notifications, an email or text to staff when a customer writes.
- Showing or downloading pictures (the count is kept, the files are not).
- Replying to a number no customer has, creating a customer from one, per-user assignment or per-user read state.
- Inbound texts in `messages.list` and the customer's Messages block: that list stays "what we sent". The reply is in Notes and history (the event) and in the thread.
- Mapping a second organization's number to its organization.
- A message knowing which visit or invoice a reply is about (a reply carries no `about`).

## Rollout and undo

1. Push the branch: the migration runs against the shared database on push (additive, safe with the old code running).
2. In the Twilio console, the number's inbound webhook must already point at `https://<site>/api/webhooks/twilio` (it does, for STOP). Until the number is registered for business texting (error 30034) customers cannot receive our texts, but their texts to us still reach the webhook.
3. Check: text the number from a phone with a customer's number; `GET /api/v1/conversations?unread=true` shows it.
4. Undo: revert the commits (the old route ignores everything but STOP and START again). The table and column can stay (nothing reads them); they hold only replies already received. Drop them in a later, separate migration only if the owner wants.
