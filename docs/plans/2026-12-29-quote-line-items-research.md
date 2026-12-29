# Adding lines to a quote: Jobber, ours, and the proposal

Dec 29 2026. Status: approved by Hannah and built on Dec 29 2026, on quotes and jobs, over the services in Settings. Stories: Admin / Quotes, add a line. Read from `origin/main` at `8e48ffe6`, Jobber's help pages, and Trailhead's own Jobber list. The live Settings rows were not read.

Hannah: "I'm going to need to do both, add a line item, but also add existing services."

**The job of the screen:** price the work quickly from things we already sell, and still be able to write something one-off.

## How Jobber does it

- "Add Line Item" adds a line. Typing in its name box searches the saved list; picking one makes it a line. ([Pricebook](https://help.getjobber.com/en/articles/pricebook))
- No match: "Create new item" is offered there. It fills the line and also saves the item to the list. The pages do not say whether a one-off can be left out of the list. (same page)
- A line has a name, description, quantity, unit price and total. ([Quote basics](https://help.getjobber.com/en/articles/quote-basics/))
- Changing a saved item later does not change quotes, jobs or invoices already made. (Pricebook)

## Housecall Pro

- The same shape: type the name in the line's box and pick from the list. A change to the line does not change the saved item. A line that is not in the list has "Save Item to Price Book". ([Line items on jobs and estimates](https://help.housecallpro.com/en/articles/7119803-line-items-on-jobs-and-estimates), read as a search summary)

## What is in Trailhead's Jobber today

37 active items: 29 services and 8 products. Many are parts and small repairs, for example Manifold rebuild $500, Replace solenoid $30, Rotor head replacement $20, Nozzle replacement $5.

## What we do now

| Place | Pick a saved service | Type your own |
|---|---|---|
| New quote | Yes, first line only | Yes |
| Quote, Add a line | **No** | Yes |
| Quote, Change service | Yes, replaces the service line | Yes |
| Job, Add a line | Yes | Yes |

## The backend

- A quote line already stores name, description, quantity, unit price, taxable and `serviceKey`. Approval copies all of them to the job. No migration is needed.
- `linesForApi` keeps taxable and `serviceKey` only for lines that were there when the page loaded (`meta`). A line added on the page is saved as not taxed and with no service, so a picker must carry both.
- The quote page is not given the services from Settings; `loadQuotePage` has to read them.
- New quote and Change service take their choices from a list typed in code (`SERVICE_CHOICES`). A service added in Settings does not appear there. Change service also shows and saves the price typed in code, not the one in Settings.
- Our built-in catalogue is whole services (turn-on, tune-up, blowout, repair, Rachio, installation, water efficiency, aeration, lights). It has no parts or small repairs.

## Proposal

1. Add a line on a quote gets the job page's choice: a service from Settings, or "Something else, with its own name". One shared dialog for quotes and jobs.
2. Picking a service fills the name, description and price; all can be changed on this quote only. The price follows the property's zones where the service has a zone rule.
3. New quote and Change service read the same Settings list and prices.
4. A search box once the list is long.

## The design (Dec 29 2026)

- Add a line opens one box: "Find an item or type your own". Saved services and products are listed with their prices; the last row keeps what was typed ("Add ...").
- Picking fills the name, price and description. Change goes back to the list. Edit on a line is the same dialog.
- Changing the quote's own service line changes what the quote is for, so Change service leaves More.
- The live list is the active services in Settings. The small repairs and products in the stories are sample rows from Trailhead's Jobber list.
- On a job the same dialog adds and edits lines; a sold line keeps its item.
- Not built: saving a typed line to the list.

## Hannah decides

Whether the parts and small repairs in Jobber come into our list. Without them the picker holds only whole services, and a solenoid or a sprinkler head is still typed by hand each time.
