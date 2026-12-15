# Season Pass renewal: thinking it through

Dec 15 2026. Hannah's decision: **a Season Pass renews by itself every year. Nobody is charged until a visit is done.**
Nothing here is built. This is the plan to agree on first. Decisions are at the end, to be answered one at a time.

## 1. The jobs to be done

- **Customer:** "Keep my sprinklers looked after every year without me remembering to sign up again, and never surprise me with a charge."
- **Ryan:** "Know in winter how many turn-ons and blowouts next year already holds, so I can plan the routes."
- **Office:** "Never explain to a customer why a visit turned up that they did not expect."

The third one is the risk. A pass that renews quietly is the classic lawn-care complaint: the customer forgot, or sold the house, and a truck shows up.

## 2. What is true today

| Place | What it says or does |
|---|---|
| Terms page (`/terms`, Season Pass, Renewal) | "The Pass covers one season and **does not renew on its own**. We email you before the next season with an offer to renew..." |
| Customer's pass page in the account | "Your pass **renews by itself** each year, and we email you about it." |
| Checkout and booking form | One line: by continuing you agree to the Season Pass terms. Renewal is not said on the screen. |
| The renewal email | An offer, "Season Pass 2028 is open", with a Reserve button. The customer has to press it and pick days. |
| Sending it | Only by hand. Nothing sends it on a date. |
| Who may receive it | Nobody. It is filed as marketing, and buying a pass records no marketing consent. |
| Making next season | Only when the customer goes through the checkout again. |

So two customer-facing places disagree with each other today, and the code does the opposite of the decision.

## 3. What others do, and the Colorado rule

- **Common practice** in lawn and sprinkler care is exactly this: service continues year to year until the customer cancels, with a notice before the season. ServiceTitan has an "auto-renew a service agreement" switch. Jobber has no pass product; its recurring jobs simply continue.
- **Colorado has a law on this** (C.R.S. 6-1-732, in force since 2022). I am not a lawyer, and whether a pass that is charged per visit counts as a "paid subscription or purchasing agreement" is a question for one. The safe course is to follow it anyway. As I read it:
  1. **Say it clearly before they buy**: that it renews, how long each term is, what is charged, and how to cancel. A link to the Terms alone is not enough.
  2. **Send a notice 25 to 40 days before each renewal** saying it will renew unless canceled and how to cancel. Email is allowed.
  3. **Cancelling must be simple**: one step online, from a link.
  4. **A price change** needs its own notice before it applies.

Sources: [C.R.S. 6-1-732](https://colorado.public.law/statutes/crs_6-1-732), [Colorado Attorney General FAQ](https://coag.gov/app/uploads/2022/01/HB-21-1239-FAQ-Sheet_Final-120721-1.pdf), [ServiceTitan auto-renew](https://help.servicetitan.com/docs/auto-renew-a-service-agreement), [Jobber on lawn care contracts](https://getjobber.com/academy/lawn-care/lawn-care-contracts). A 2025 amendment (SB25-145) exists and I have not read it.

**Hannah, Dec 15 2026: the law is not a concern here.** Nobody is charged at renewal and a customer can cancel at any time, so it is set aside and not a requirement of this plan. The notice email and the easy cancel stay in the plan for our own reason (section 1: no visit a customer did not expect), not for the law.

## 4. The simple picture (Hannah, Dec 15 2026)

**A Season Pass has no renewal moment. It is ongoing.** Once a customer has a pass, every year holds a spring turn-on and a fall blowout for them until they cancel. They pay only after a visit is done, so a new year costs them nothing and needs no yes, no notice and no renewal day.

What the customer experiences each year is what they already get today:

1. About two weeks before each visit, the text with the day and time, and the link to change or cancel it.
2. The day-before text.
3. The visit, then the charge and the receipt.

They can cancel a visit or the whole pass at any time, free.

## 5. What would have to change

- **The app makes the next year's two visits by itself** when a season ends, with the same yard and the same timing preferences and no days yet, so Ryan sees next year's count. Nothing is sent to the customer when this happens.
- **The Terms page**, which still says the pass "does not renew on its own".
- **The offer email** ("Season Pass 2028 is open", Reserve) is retired. Nothing replaces it.
- The pass page's line "renews by itself each year, and we email you about it" loses "and we email you about it".

Not carried on: a canceled pass, and a customer marked not to be serviced.

## 6. Still to decide, later and one at a time

1. Next year's price: the price list at the time of the visit (my assumption, since the charge is per visit).
2. Whether the July inspection add-on carries on each year.
3. Who writes the new Terms sentence.

## 7. How a pass visit gets its day (Hannah, Dec 15 2026: yes)

Ryan places each pass visit from the Schedule's Unscheduled list about two weeks before, as today. The customer then gets the text with the day and time.

What the live Schedule has for this (read from the code, Dec 15 2026): the Unscheduled list with customer, town, service and length; drag onto a day or the Schedule button; a suggested day, time and person per row from the server's offer rule; the Map panel; time off.

Gaps when a whole season of pass visits sits in that list:
- A row does not show the customer's timing preference ("Early May"), so Ryan cannot see who wanted when.
- The list sorts by Oldest, Newest or Name only, not by town or by preference.
- Drive times are a straight-line estimate, not road times.
- Nothing helps group a town's visits onto one day (Jev, decided Nov 25 2026, not built).

## 8. We schedule by their preference, then they can change it (Hannah, Dec 15 2026)

We give each pass visit its day and time, chosen from the customer's preference. The customer gets the text and can change it from the link, as today.

One more gap found in the code: the Schedule's suggested day does not read the preference. It suggests the soonest good day, so a customer who chose "Late May" could be suggested May 1.

So the build is:
1. Next year's two visits appear in Unscheduled by themselves, with last year's preference.
2. An Unscheduled row shows the preference; the list can sort by town and by preference.
3. The suggested day falls inside the preference's dates.
4. The Terms sentence, the retired offer email, the pass page line.

## Built (Dec 15 2026, branch `pass-carries-on`)

- **The pass carries on.** `src/lib/pass/server/carry-on.ts` (`carryPassesOn`), run from `/api/cron/daily`. A finished pass (sold, not canceled, no visit still unscheduled or scheduled, or its year over, and no later non-canceled season held) gets next season's pass: `source: "renewal"`, `renews_job_id`, both visits plus the inspection if the old pass had it, preferences carried, no day, no time, no person. One event, `job.sold` with `auto: true`. Nothing is texted, emailed, charged or raised on Home. No migration.
- **Unscheduled: not built.** A first try (a "Preference: Early May" line and Town and Preference sorts) was built without a design review; Hannah rejected it Dec 15 2026 ("it always needs to be designed"). It is out of this branch. Research on best practice and a Storybook proposal come first.
- **Suggestions.** `schedule.suggest` keeps a pass visit's suggested days inside its preference's dates in the pass's season, falling back to the unrestricted days when the dates have passed or hold no open day. The customer's own offers are untouched.
- **Words.** The pass page reads "Your pass renews by itself each year." Not touched, still open: the Terms page ("does not renew on its own"), the renewal email and the `?renew=` checkout.
- **Known edge.** The daily card-expiry email may now include a carried-on pass among the customer's passes with visits ahead; it is the same one email per customer and card as before.
