# A customer's second property: research, prototype and what the build needs

Dec 30 2026. Status: BUILT Dec 30 2026 (Hannah approved the screens and the four new words that day: "ok sure do it"); "One Season Pass per home" below was built the same day. Row D of `docs/audit/2026-12-29-office-bug-hunt.md`, and the "Not in this" of `2026-12-30-correct-an-address-research.md`, which is live: correcting one address, Add address where there is none, and never printing "Address needed" to a customer. This is the next piece, on the same components.

**The job of the screen:** a customer has two homes, or moved. Both houses are on their page, and new work goes to the right one.

## How others do it

- **Jobber:** a client may have none, one or several properties, listed on the client's page with Add Property; Street has Google's suggestions and may be typed. A quote or job keeps the property it was made with. Deleting a property deletes its quotes and jobs for good. Jobber's own connector tells apart fixing an address and a client who moved: for a move it asks for a new property, so past work stays where it happened. ([Client basics](https://help.getjobber.com/en/articles/client-basics/), [Properties](https://help.getjobber.com/hc/en-us/articles/115010161128-Properties))
- **Housecall Pro:** a plus on the customer's profile adds an address. ([Add multiple addresses](https://help.housecallpro.com/en/articles/932653-add-multiple-addresses-to-a-customer))
- **ServiceTitan:** a customer has locations, and every job belongs to one. ([Create a location](https://help.servicetitan.com/docs/create-a-new-location-record))

Not found: how Jobber's New Job asks which property. Two of its community threads refused to open and were not read.

## The prototype

Storybook, **Admin / Second property**, each at 1280 and 375 (the technician at 1280 only):

1. One property: the card as it is today, with Add property under it.
2. Add property: the card's own fields, empty, the address first. An address this customer already has is refused in the live words.
3. Two properties: the card is "Properties", a row each, one open at a time, each with its own Edit. The line under the name reads "2 properties". Each job in the Jobs table says its street; with one property the table is as it is today.
4. New job lists both under the customer's name; the zones and the price follow the one chosen.
5. They moved: changing the address of a house with visits already complete says they will show the new address, and offers Add property.
6. A customer with no property has a way to add one (today there is none).
7. A technician reads both and changes neither.

Components: `PropertiesCard` is new. `PropertyFields` (`add`, `moved`), `CustomerPicker` and `NewJob` (`chooseProperty`), `CustomerPage` (`propertyCard`, `onNewJob`) and the Jobs table (`at`) gained optional props that no live screen passes.

**New words to approve:** "Add property", "Properties", "No property yet", "The 3 visits already complete here will show the new address. If they moved, add a property instead."

## What was built differently from the two lists below

- **One order, the first property first, not the newest.** The approved screens open on the first property, so a call that names none gets that one too (`propertiesOfCustomer`, `src/api/v1/properties/queries.ts`). The office's sheets always send the one chosen.
- **`PropertiesCard` is the live card for every customer.** The stories (Admin / Second property) draw the live page over sample data.
- **Correcting an address on the job's page** does not offer Add property: the notice about past visits is the customer page's only.

## What the API needs

No migration: `property` already holds many rows a customer, and jobs, visits and quotes carry their own `property_id`.

1. **`properties.create`** (`POST /properties`, scope write): `customerId` and `propertyInput` (address, town, yard fields).
   - Refuse an address this customer already has (`assertAddress`'s rule and words, shared, not copied) and "Address needed".
   - Queue the map lookup (`enqueueGeocode`), as every new property does.
   - Write one `property.added` event about the property ("Property added: 311 S Public Rd, Lafayette"): a new kind in `src/lib/events/kinds.ts` and its words. A technician's story leaves it out, as it does `property.edited`.
   - Changing an address through `properties.update` already clears the map point and queues a new lookup. Nothing to add there.
2. **`properties.atAddress`** takes a `propertyId` today, which a new property does not have: accept a `customerId` in its place, for the "is already at this address" warning.
3. **One order for a customer's properties, set in one place.** `jobs.create` and `quotes.create` take the newest when none is named, `visits.create` and `passes.sell` take whatever row the database hands back first, and the page reads `properties[0]`. Newest first everywhere puts New job on the new house for a customer who moved. The office's own sheets always send the one chosen.
4. **Tech policy: `deny`**, as for changing an address. Row in `docs/plans/2026-12-02-tech-scope.md`, attempt in the sweep of `src/api/v1/tech-scope.test.ts`.
5. **`docs/DATA_MODEL.md`:** `property.address`, `property.town`, `property.lat, lng` and the yard fields gain "added by the office: `properties.create`"; a row for the event.

## What the screens need

1. `customerPageOf` hands every property, not the first (`customer-page-model.ts`, `(shell)/customers/load.ts`), with its count of complete visits, and `at` on each job when there are two or more.
2. `LiveCustomer.property` and `address` become the list; `PropertiesCard` takes the card's place for everyone and `propertyCard` and `onNewJob` go away.
3. A server action over `properties.create` in `visit-action-set.ts`; `addressEditOf` for a property that does not exist yet.
4. `chooseProperty` becomes the rule in `CustomerPicker`, so New job and New quote both ask. New quote already sends the property (`propertyIdFor`) but never shows the choice.
5. The top notice, Address needed, looks at each property, not only the first.
6. Tests: the handler, the sweep, the page model, and one walk in `e2e/office.spec.ts` (add a property, New job at it, the job page names it).

## Questions for Hannah, one at a time

1. **May a customer with two homes have a Season Pass at each?** ANSWERED, Hannah, Dec 30 2026: "Yes, one per home." What it changes is "One Season Pass per home" below. Until that is built the second is still refused.
2. **When a customer moves, what happens to their Season Pass?** ANSWERED, Hannah, Dec 30 2026: "Yes, I cancel it." It stays with the old house until the office cancels it, and the office sells one at the new house. Nothing moves or cancels by itself.

## One Season Pass per home (BUILT Dec 30 2026; Hannah: "design it and build it and merge it ... as simple as you can ... keep to current patterns and components")

Built as below with no new screen: `passHeldAt` (`src/lib/pass/server/held.ts`) is the shared check, `currentPasses` (`src/lib/pass/current.ts`) decides what is current. One dropdown of streets (`HomeSwitcher`) switches between the passes on the existing cards. `messages.send` kind `purchase-confirmation` still takes the newest pass, because no screen calls it: Resend confirmation is `passes.resendConfirmation`, which names its pass. The rest of this section is the plan as it was written.

One pass per PROPERTY per season, in place of one per customer. No migration: a pass is a job and a job has its `property_id`.

**The rule, three places, best held in one shared check:**
1. `passes.sell` (`src/api/v1/passes/sell.ts`): the refusal looks at the property chosen too. A second pass at the SAME home stays refused.
2. `bookings.createPass` (`src/api/v1/bookings/pass.ts`, "already-held"): the same, so a customer can buy one for the second home on the website.
3. `carryPassesOn` (`src/lib/pass/server/carry-on.ts`): `newest` is keyed by property, so each home's pass carries on by itself. **Careful:** today a customer who moved and holds a newer pass at the new house has nothing carried on at the old one, because the rule is per customer. Per property, a finished old pass would start again at the old house. Decided (question 2): that is right, the office cancels the old pass. It works because of the fix below.

**A bug on main that this depends on (found and fixed Dec 30 2026, in its own commit; live only once that is merged).** Cancel next season's pass after the daily job made it, and the next daily run makes it again, every day, with a new number. `carryPassesOn` reads only jobs that are not canceled, so it sees the finished old pass with nothing after it. Shown by a throwaway test: three runs, each canceled after, made TH-2028-0001, 0002 and 0003. It happened to any customer, moved or not, whoever cancels. The fix: a canceled pass of a later season counts as one the customer has had, so nothing older is carried on. When the rule becomes per property, `newest` must keep counting canceled passes. No migration. Canceling this year's finished pass before the job runs already stops it.

**Screens that take the newest pass as the only one.** With two homes the other home's current pass is mislabeled or missing:
- The office's customer page (`customerPageOf`: one current pass, every other goes in `earlier`, so this year's second pass reads as an earlier season; the header's pill and the band name one pass).
- The customer's Season Pass page (`loadPassPage`, `earlierSeasons`): the second pass of the same season is not shown at all, so its preferences and cancel cannot be reached there.
- The account Home's offers (`holdsPass`): a pass at one home hides the turn-on, the blowout and the Season Pass offer for the other. Can stay as it is to begin with.

The first two need a design for two current passes, each named by its street, reviewed in Storybook before the rule changes.

**Messages that pick the newest pass:** Resend confirmation (`messages.send`) must take the pass it was pressed on. The removed-card email (`src/lib/stripe/webhook.ts`) counts what is left to charge on one pass and must count both. The card-expiring email is already one per customer.

**Tests:** sell at a second home, refuse twice at the same one, buy the second on the website, carry both on, and a customer who moved.

## Not in this

- Removing or hiding an old property. Jobber's delete takes the work with it, which we do not want. An old house stays in the list.
- The customer adding a property from their own account. A booking at a new address by the same email already makes one.
- Choosing the property when Season Pass visits are carried on.
