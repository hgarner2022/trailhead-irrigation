# Words the phone app uses that have no exact admin string (for Hannah, Dec 2 2026)

Each is the nearest existing admin word; approve it, or give another. `src/app/(admin)/admin/_screens/field/field-new-words.ts` is empty until you do, and `field-words.test.ts` fails when a retired word comes back.

| Where | Word used | Why it is the nearest |
|---|---|---|
| Home, section heading | **People** | the Schedule's people control says "People" (no "Team") |
| Home, line | "N of M Complete, 1 late" | Complete (your answer 3) and the office's Late |
| Home, money | Today, Done, Ahead, Unpaid | the office's `TodayMoney` figures, unchanged ("Done" is the figure's label, not a state) |
| Home, button | **Everyone** | `PeopleMenu` word, in place of "See everyone" |
| Home / Needs action | **See all (N)** | exists in the admin search |
| Needs action, sections | **Visits (N), Customers (N), Money (N), Messages (N)** | admin nav / job page words |
| The stop | **Property** (was "This yard") | the office's Property block |
| Paid | **Next visit: 153 Weld County Rd 5** (was "Next: ...") | the Schedule card says "Next visit" |
| After On my way | pill **Active** | the office state; no "On my way sent" |
| Move sheet | **Move** (was "Move or reassign") | the office's button; Who is the first row |
| Still unapproved in the UI, not yet replaced | "Texted Christopher: Ryan is on the way.", "Will text ... when there is signal", "No signal. N waiting to send.", "Tell you when a visit is assigned to you?" | no admin string; listed for a decision |

Question left for you: the button **Mark done** (the state is Complete): keep, or "Mark complete"?

Added in the later passes (all existing admin strings, listed so you can check them): Home's card heading is **Ahead today** (or **Late**), the office Home's group words; the lists in the app use the office's own search placeholders, **Filter**, **Remind** inside the card, "N waiting for an answer" (Quotes), "N past due, $X unpaid" (Invoices), "N new" (Requests). Not in the admin as exact strings: "N customers" (Customers summary) and "Clear the filter to see every ...". The stop's **New job** and **New quote** buttons are the "+" menu's words.

## Dec 3 2026: words with no office source, for your yes

| Where | Used now | Proposed |
|---|---|---|
| On my way toast | "Texted Christopher." (the office's own "Texted Amy." pattern from New job) | none needed |
| On my way, no signal | "Texting Christopher." | "Texting Christopher when there is signal." |
| Offline banner | "No signal. N waiting to send." | same; the office has no offline words |
| Directions stand-in sheet | "Prototype: the real app opens the phone's Maps app ..." | story chrome only, never in the real app |
| Move / Not done | "Move and text the customer", "Move without texting", "A chosen time is always told." | the office's own strings, unchanged |
| Team | "People", "Everyone", "N people, X of Y complete, Z late" | "complete" and "late" follow the office Home's group headings |

## Dec 3 2026, navigation round: words with no exact office source, for your yes

Approved by you: "Good morning / afternoon / evening, {first name}" and "Activity". Everything else below already exists in the office admin, except these two, which I needed.

| Where | Word used | Why |
|---|---|---|
| Activity, empty | **Nothing yet** | the office's empty-state word "Nothing yet" (Jobs stories); the office has no empty line for its history |
| Search tab, section heading | **Recent** | Jobber's word for recent clients; the office has no heading for it |

Reused as they are: Home, Schedule, Search, Messages (the tab names; "Search" and "Messages" are the office's own), More, Activity, Notifications, Sign out, Create (the "+" button's name for a screen reader), Customers, Requests, Quotes, Jobs, Invoices (the chips), Needs action, Visits, Customers, Money (the sections), "Search by name or street", "Nothing found. Check the spelling or try the street.", Today and Earlier (the Activity groups: the office's own "Today" and the history's "Earlier").

Not modelled and not faked: inbound replies. The count on the Messages tab is conversations whose last text had trouble (the "Waiting on you" group), never "unread".
