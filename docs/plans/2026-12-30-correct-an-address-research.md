# Correcting a customer's address: Jobber, ours, and the proposal

Dec 30 2026. Status: designed in Storybook for Hannah's review (Admin / Customer address). Nothing is wired. Read from `origin/main` after #461. Jobber's help site refuses automated reading, so its rules below come from search summaries; Housecall Pro's page was read in full.

**The job of the screen:** a wrong or missing address is put right once, where you notice it, and every place that uses it follows.

## The problem (bug hunt, row A)

- No screen in the office can change an address. `properties.update` takes the yard's fields and no address.
- A request that gave no address becomes a customer, a quote or a job at "Address needed", and stays there. The quote text would then read "Your quote for Fall blowout at Address needed is ready".

## How others do it

- **Jobber:** the address is changed on the property, from the client's page. A job or quote keeps the property it was made for; you correct the property, you do not swap it on the job. A client can have several properties. ([Properties](https://help.getjobber.com/hc/en-us/articles/115010161128-Properties), [Client information in the app](https://help.getjobber.com/hc/en-us/articles/8196953752855-Client-Information-in-the-Jobber-App), read as search summaries)
- **Housecall Pro:** the address is changed from a job or estimate, by typing and picking from Google's suggestions, which they ask you to prefer. A box chooses whether the customer's own address changes too. ([How to update a service address](https://help.housecallpro.com/en/articles/2848434-change-a-job-service-address))

Ours is built as Jobber's: jobs, quotes and visits point at one property, so there is one address to correct and no box to ask about.

## What an address does in our system

- **Read live** by the customer, job, quote and invoice pages, the Schedule, the map and every message sent from then on. A corrected address reaches them all; a message already sent keeps its words.
- **The map and drive times** use a point looked up once and kept (`geocodeProperty`). A new address must clear the point and look it up again.
- **The website decides whose booking it is by the address alone.** Moving a customer onto an address another customer holds would mix up their bookings, so it must be said.
- **Only our six towns can be saved** (the `town` column). No ZIP is stored.

## The design

1. **Address and Town are the first two fields of Edit on the Property card,** on the customer's page and the job's page. The box is the one the booking form uses: type, pick, and the town fills in. Not found: what was typed is kept, and a whole address typed in one box is taken apart.
2. **Outside our towns:** the booking form's own sentence, and Save is off.
3. **Another customer is already there:** "Andrea Dalton is already at this address." Save still works (a couple, a house that was sold).
4. **No address:** the customer, job and quote pages say "Address needed" at the top with **Add address**, a small dialog with the same two fields. The town is not shown beside "Address needed", because it was a guess.
5. **The customer is not told** when the office corrects an address, and no visit moves.

## To build once approved

- `properties.update` takes `address` and `town` (admin only; a tech is refused). It clears `lat`, `lng` and `geocoded_at`, then queues the lookup, whose key must be new for each change (the queue keeps one per key). It refuses an address this customer already has as another property, and writes "Address changed from ... to ..." in the history.
- A read for "who else is at this address", by the same normalized street the booking form uses.
- Google's suggestion has no ZIP until its details answer: use the booking form's details step.
- Customer messages leave out " at <address>" while the address is needed.
- No migration.

## New words for Hannah to approve

"Add address", "Address needed" (already on the pages today), "... is already at this address."

## Not in this

- **A customer who moved, or has two homes.** That is a second property, not a correction: changing the address would put the old house's zones, gate code and past visits at the new house. The office cannot add a second property today (bug hunt, row D). It is the natural next piece.
