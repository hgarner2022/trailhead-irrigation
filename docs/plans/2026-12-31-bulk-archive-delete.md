# Bulk archive and delete on tables (research and prototype, Dec 31 2026)

Status: **approved and built** (Hannah, Dec 31 2026: "Use these rules. Wire it live: delete spam requests, unsent quotes and empty customers only").

Asked (Hannah): "For tables I want to be able to bulk archive or bulk delete, we need to add a delete as well. Use components, tokenize everything."

## What others do
- Jobber bulk archives and bulk deletes quotes: tick rows, then the actions above the list; admins only. A Draft cannot be archived there.
  https://help.getjobber.com/en/articles/quote-list-page-and-key-metrics/
- Jobber does not archive a client with active work. https://help.getjobber.com/en/articles/client-archiving/
- Housecall Pro deletes several jobs at once. https://help.housecallpro.com/en/articles/16546312-delete-multiple-jobs-at-once
- Not found: bulk delete for Jobber requests or jobs.

## What we have today
The shared table already had checkboxes and a bulk bar (`DataGrid` `bulkActions`); no live list used them. Archive exists for requests, quotes and customers.
Delete exists only for a customer with nothing yet.

## Proposed rules (hers to change)
| List | Archive | Delete | Never deleted |
|---|---|---|---|
| Requests | New, Seen | any that did not become a quote or job | made into a quote |
| Quotes | Draft, Sent, Declined | Draft, or Archived with no job | sent to the customer, has a job |
| Customers | no open work | nothing yet (today's rule) | has jobs or payments |
| Jobs, Invoices | not offered | not offered | a job is canceled, money is a record |

The dialog counts only the rows that will change and says why the others stay. Delete always asks and says "This cannot be undone."

## Built
`requests.delete` and `quotes.delete` (scope write, tech deny, one change-log line each; the rules are `src/lib/quotes/delete-rules.ts`, read by the
lists and the API). A deleted draft's request goes back to the Requests list. Bulk actions call each record's own handler
(`(shell)/bulk-actions.ts`), so a refusal is the single press's. Admins only; a tech has no checkboxes.
