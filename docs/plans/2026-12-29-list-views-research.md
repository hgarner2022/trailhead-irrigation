# List views: what each table shows first (research, Dec 29 2026)

Built. "Ours today" below is how the lists were before.

## The answer

Yes, hide archived by default, and hide canceled and replaced with it. Every list opens on what still needs you. Everything else is one press away and nothing is deleted.

## Jobber (help center; Hannah's account was not opened, it asked for a sign-in)

- Archiving a client takes them off the client list and keeps their history. A filter shows them. New work brings them back. ([Client archiving](https://help.getjobber.com/en/articles/client-archiving/))
- Lists are narrowed with a Status filter. Clients sort by name or last activity. ([Clients list](https://help.getjobber.com/en/articles/clients-list-page-and-key-metrics/))
- Jobs call finished, closed work "Archived". ([Jobs list](https://help.getjobber.com/en/articles/jobs-list-page-and-key-metrics/))
- Quotes and invoices also filter by status and date. ([Quotes](https://help.getjobber.com/en/articles/quote-list-page-and-key-metrics/), [Invoices](https://help.getjobber.com/en/articles/invoices-list-page-and-key-metrics/))
- Not verified: whether Jobber's quote and request lists hide archived rows before any filter is set.

## Ours today

| List | Opens showing | How you narrow it | Problem |
|---|---|---|---|
| Customers | All but archived | Status filter and a "Show archived" button | Two controls for one thing |
| Requests | Everything, archived at the bottom | Filters | "17 requests" counts archived ones. "Asked for" is a typed list that still offers Free consultation |
| Quotes | All, with archived and replaced | Tabs | The only list with tabs |
| Jobs | Everything, canceled mixed in | Filters | Sorted by invoices out, then date sold, so late work is not on top |
| Invoices | Everything, past due first | Tiles and filters | Order is good |
| Schedule List | The whole season, oldest day first | Filters | Opens on the oldest visit, canceled included |

## Proposed: one row of views with counts on every list

The first view is what opens. The Status filter goes on Customers and Requests, where the views say every status. Elsewhere it stays. The other filters and search stay.

| List | Views, in order | Rows sorted by | Columns, in order |
|---|---|---|---|
| Schedule List | Upcoming, Late, Unscheduled, Complete, All | Day, soonest first (Complete: newest first) | Customer, Day, Time, Service, Town, Who, Status, Money |
| Jobs | Open, Unpaid, Complete, Canceled, All | Late, today, then soonest, then unscheduled (Unpaid: oldest due first) | Job, Customer, Status, Next, Billing, Total, Visits |
| Invoices | Unpaid, Past due, Paid, All | As today | As today |
| Quotes | Open, Draft, Sent, Approved, Declined, Archived, All | Longest waiting first (as today) | Quote, Customer, For, Amount, Status, Sent, Deposit, Next action |
| Requests | Open, New, Archived | New first, then newest (as today) | Request, Asked for, Town, Came in, Status, Customer |
| Customers | Current, Active, New, Past customer, Archived | Name, A to Z (today: newest first) | As today |

- Archived holds replaced quotes too. All holds everything.
- "Show archived" goes away: the Archived view replaces it. So does the "2 invoices out" button on Jobs: the Unpaid view replaces it.
- Jobs "Open" is every job with work or a quote still ahead.
- Search on Customers keeps skipping archived rows; Cmd+K still finds them.
- Small tables inside a record (payments, messages, changes) and reports stay as they are.
- The view names Current, Open, Upcoming are new words and need Hannah's yes.

## Decided

She chose views on every list, saw the mock and said to make them live (Dec 29 2026). Storybook "Admin/List views" shows each at a laptop and 375px.
