# Design in Storybook: the customer booking form

Nov 19 2026. Design only, as stories over fixtures; nothing is wired. Hannah, twice: "I want the booking form designed in here too." Open `npm run storybook` and look under **Customer / Booking form** (every step at 375 and 1280), **Blocks / ZoneChips, AccessChoice, PhotoPicker, BookingReview, ContactPreference**, and step 1 of **Design / Start here: the customer, clickable**, which now runs this same form. It builds on `archive/2026-11-18-online-booking-design.md` (the flow and its rules), `docs/research/jobber-booking-2026-11-18/` (Hannah's live Jobber form, the content reference) and `2026-11-19-customer-side-design.md` (the day-and-time picker, the holographic card).

## The job to be done

"I need a sprinkler visit. I want to say what and where, see a day and an exact time that works, and know what it costs and when I'll be charged, in a few minutes on my phone."

## What the Jobber form teaches, and what we change

Jobber's order is zip code, services with their lengths, contact, address, service details, then a calendar with exact slots (the screenshots). We keep Jobber's services screen but not its zip code: **Hannah, Nov 20 2026: no zip step, the address qualifies the yard.** ("It's lame that they enter their zip code and then their address. Can you just qualify their location by their yard?") The first screen is the address: one box with type-ahead (Street, City and ZIP appear only after a search finds nothing, Nov 22 2026); the city and zip come from the address chosen, and the area is decided by `serviceability` in `src/lib/places` (the ZIP decides, Nov 22 2026). The services come after it, then the details and the day before the contact, which Hannah decided on Nov 20 so that an abandoned booking leaves nothing. We change four things: the address answers at once (an address outside the six cities gets the six cities, the phone number and the way out under the box, and Continue stays off; the cities are listed only then); the contact preference (text, email or both) is asked once with the contact fields; photos and a note are optional, not buried; and the last screen before booking says exactly what happens.

## The steps

**Third pass, Nov 22 2026 (Hannah's phone review).** The first screen is the address box, which is the type-ahead; the service card opens in place and holds the details, so the separate details step is gone; the day is a calendar; every heading is a plain name; the count is **six** for a one-off (it was seven). Nov 20 2026, Hannah still holds: **day first, contact after, so an abandoned booking leaves nothing.** Nothing is kept until the contact step is submitted; the open-day search needs only the address and the zones, which come before the day.

"Step 3 of 6" sits over every question; the primary button is fixed at the bottom on a phone; every step but the first has Back, and every step has Close (see "Navigation and close").

| # | Step (heading) | What it asks | Continue is off until |
|---|---|---|---|
| 1 | Address | One box, the type-ahead. Typed fields (Street, City, ZIP) appear only after a search finds nothing ("We can't find it. Enter it here."). The ZIP decides whether we serve the yard; a typed city is checked against it. An address outside the six ZIP codes shows the out-of-area line with Ryan's number at once | an address in the area is picked or typed in full |
| 2 | Service | One card per service we book online, with its price and a chevron. The card opens in place and holds what is included, the zones with the price, the questions that belong to the service, access, a note, photos and, on a single turn-on or blowout, "Make it a Season Pass" | a service is picked (access unanswered is named as help on a press) |
| 3 | Day | A calendar: a dot on every open day, the soonest chosen and marked, then only that day's times | a time is tapped, or no day is open |
| 4 | Contact | First and last name, email, phone; how we reach you; the terms line over the buttons (agreed by pressing Continue). No checkbox. A returning customer is offered a link before anything saved shows | never off: a press names each missing field |
| 5 | Card | Stripe's setup form, drawn; "Save card"; one line saying when it is charged; a one-off may press "Not now" (a Season Pass needs the card) | never off |
| 6 | Review | Every answer with its Change link (the card reads "Visa ending 4242" or "No card") and one sentence of what happens | |
| | Booked | The holographic card with the exact time, "You added 2 photos", what happens next, Add to calendar, "your Trailhead account" | |

When no day is open the day step passes and the contact step asks how we reach them; Review then reads "We'll use (970) 555-0123 to get back to you about a day." and the button is "Send to Ryan".

A request for a quote is the address, the service (what we quote, with no prices), "Details" (words and photos) and contact (no terms line, the button "Send to Ryan"), then "Thanks. We've got your request." Four counted steps: no day, no review, no card. It lists only what Settings set to We quote: Christmas lights and Larger sprinkler repair.

## The Season Pass path (Nov 20 2026, third pass Nov 22 2026)

Hannah's decisions, final: the pass can be bought whenever; it renews each season until the customer cancels, so it holds each kind's next visit and keeps a preference per kind for every season; they pay only per visit done, after the visit. **Nov 21 2026 (Hannah): "We only bill them at the visit, but it's about getting them set up."** The pass path is a SETUP, not a purchase: nothing is charged at sign-up, the Review button reads "Set up my Season Pass" (a one-off says "Confirm and book"), the set-up screen says "Your Season Pass 2027 is set up.", and the price appears only as what each visit costs, never as a total (no "Total" or "Pay" on a pass screen). Research and the five causes of the old bug are in `docs/plans/2026-11-20-season-pass-booking-research.md`. Stories: **Customer / Booking form, Season Pass**.

**What changed on Nov 22 2026.** (1) The pass is one card on the service list that opens in place; the "Your Season Pass" step and the "What happens for you" list are gone (the one line that stays is "We schedule your visits every season, so you never have to remember."). (2) **No opening day is shown anywhere**, for the pass or a single service. (3) The choices are named **Our recommended** (pressed), **Early season** and **Late season**, with no dates and no months under them. (4) **A single turn-on or blowout offers the pass** with a switch.

**One model.** `src/lib/booking/pass-visits.ts` is pure: given today it returns the pass's two visits, each kind's next one, soonest first, each with a mode and its window. A visit **whose window is open now or opens within 30 days is `exact`** (an exact day and time from a calendar): that is what makes the whole of April the spring turn-on and September and October the blowout, as Hannah said ("if they are booking in April they would book their spring turn on and then do the preferences for the blowout, and if they're booking their blowout they would do the preferences for their spring event"). Every other visit is a **`preference`**, including a visit that belongs to next season (a July buyer's spring turn-on), because the pass renews and the preference is kept per visit kind for every season; it is changeable in the account. For a kind booked exactly the kept preference starts as the part of the window of the day picked (`preferenceOfDay`) and is not shown on Review. The test table is `pass-visits.test.ts`, every month and the edge days.

| Buys in | The pass holds | How each gets its day |
|---|---|---|
| Jan 1 to Mar 31 | Turn-on, blowout (this season) | Both preferences |
| Apr 1 to May 31 | Turn-on, blowout | Turn-on exact; blowout a preference |
| Jun 1 to Aug 31 | Blowout, next spring's turn-on | Both preferences (the turn-on is next season's, shown with its year) |
| Sep 1 to Nov 15 | Blowout, next spring's turn-on | Blowout exact; turn-on a preference for next season |
| Nov 16 to Dec 31 | Next season's turn-on and blowout | Both preferences |

### The windows: one source, and where the three files disagree

The windows are the scheduler's own settings, `defaultWindows` in `src/lib/settings/defaults.ts` (`DEFAULTS_CONFIRMED` is false: they come from the wiring plan's answers, not from Ryan), read in one place, `WINDOWS` in `pass-visits.ts`. The booking form shows no date from them.

| Where | Spring turn-on | Fall blowout |
|---|---|---|
| `src/lib/settings/defaults.ts` (what the scheduler reads; **used now**) | May 1 to 31 | Oct 1 to Nov 15 (inspection Jul 1 to 31) |
| `src/lib/admin/fixtures/snapshot.json`, `settings.windows` for 2027 | Apr 26 to May 31 | Oct 1 to Oct 31 |
| the old `pass-visits.ts` and the booking fixture (**removed**) | Apr 25 to May 31 | Oct 1 to Oct 31 |
| `src/lib/season-pass.ts`, `WINDOW_CLOSES` | closes May 31 | closes Nov 15 |
| the `/spring-turn-on` page, "Booking opens" | Early April | |

The old "Opens Apr 25" was the fixture's own number and nothing real. **Open question for Hannah:** confirm the dates the visits happen in (does the turn-on run May 1 to 31, and does the blowout end October 31 or November 15?), and say whether booking opens earlier than the first visit day (the site says early April); we use a 30 day horizon for an exact day until she does.

**The steps for a pass** are address, service (the pass card opens and holds zones, access, a note and photos), a Day step only when a visit is exact (a calendar per exact visit, headed by the visit's name, with the visit's own length and the days from tomorrow or the day its window opens to the day it closes), a preference step only when a visit has no day (named for the visit, "Fall blowout" or "Spring turn-on 2028"), contact, the card, review, set up: six counted steps with only preferences, seven when a visit has a day now.

**What the customer reads afterwards.** The review step has one row per visit: the exact day and time, or "Preference: Our recommended", and what it costs (no total). The set-up holographic card lists every visit the same way (`BookedCard` `visits`) and says "We'll schedule it about two weeks before and tell you the day and time." under a preference. The account's Home and Season Pass page are the other designer's; they read the same preference through `preferenceLabel` ("Mid October") and have not been changed, so the account still says Mid where the form says Our recommended (stored value `recommended`).

**The preference names and the data model.** `visit.preference` is the enum `earlier | recommended | later` (`src/db/schema.ts`). There is no separate "mid": the stored `recommended` is what the rest of the app calls Mid. The form maps it honestly: `recommended` = **Our recommended** (preselected), `earlier` = **Early season**, `later` = **Late season**. A fourth "Mid season" choice would need a new enum value, so it is not offered.

**The only sentences that are not from the catalogue or the fixtures** are the ones Hannah allowed: "We'll schedule it about two weeks before and tell you the day and time.", and "We schedule your visits every season, so you never have to remember." (the pass card and Review). The line "You can cancel in your Trailhead account." used to sit on its own step; it is not on any screen of the form now, and the legal wording of the renewal, which Hannah owes, belongs in the terms accepted on the contact step.

## Words (Nov 22 2026)

The copywriter pass (Hannah: "It's just too wordy. We don't need to market everything. It needs to be clear. Less is more."). The rules, from the fetched pages (GOV.UK, [question pages](https://design-system.service.gov.uk/patterns/question-pages/): the heading covers only what the page asks, ask for each thing once, hint text only for what helps most users and one short sentence; NN/g, [How Users Read on the Web](https://www.nngroup.com/articles/how-users-read-on-the-web/): most visitors scan, and a version with about half the words scored 58% better on usability in their study; NN/g, [Placeholders in Form Fields Are Harmful](https://www.nngroup.com/articles/form-design-placeholders/): keep labels outside the field and essential hints visible): a string stays only if it carries a **fact** or an **instruction**. No marketing, no reassurance, no explanation a customer does not need, no promise. A heading is the plain name of what the step asks. **The price and when it is charged are said once**, in the open service card; the card step says when the saved card is charged because that is how the saved card is used; nothing else repeats it. NN/g does not test reassurance text on forms specifically; that application is mine.

Every string the form shows, in order. A string not in this table is not on a customer screen of the form.

| Where | Words |
|---|---|
| Every step | Close the booking form (name of the X); Back; Continue; Step 3 of 6; the headings Address, Service, Day, Contact, Card, Review |
| Address | Start typing your address (the box); Street address, City, ZIP (typed fields); We can't find it. Enter it here. |
| Address, errors | Pick your address from the list. / We need your street address, with the house number. / Add your city. / Add your ZIP code. / A ZIP code is five digits. / ZIP 80516 is in Erie. (the typed city is not the town of its ZIP) |
| Address, outside | We don't serve Boulder yet. We work in Erie, Longmont, Louisville, Lafayette, Firestone and Broomfield. Not sure? Call Ryan at (970) 692-7270. |
| Service, list | the service name and its price ("From $145", "$145", "Price set at the visit"); the pass shows "Spring turn-on and fall blowout" under its name; Need a quote? Request one; Pick a service to continue. |
| Service, open card | the catalogue's own text of what the visit includes (the sentences about quotes and a return visit are cut); Zones: 6 or fewer, 7 to 12, More than 12, Number of zones; Count the stations on your controller.; $145 (a pass: each visit's price; when the card is charged is said once, on the card step); We schedule your visits every season, so you never have to remember. (the pass only) |
| Service, questions | Can we reach the controller and shut-off without you? Yes / No, I'll be there; Tell us whether we can get to the system without you.; Note for the crew; Photos with Add photos and Optional.; for the Rachio install Controller now and Wi-Fi at the controller; for water efficiency To improve; for the design visit Project, Rough area, square feet and Strongly suggested. |
| Details, Season Pass offer (Nov 25) | Make it a Season Pass; We schedule your visits every season, so you never have to remember.; Each visit costs the same as booking it alone.; Your place in the schedule is kept, and repair visits get priority.; the two visits with their exact prices; Add Season Pass; Season Pass added.; Remove |
| Day | the month and its arrows (Previous month, Next month); the legend Open and Soonest (and "soonest" in the first day's name); the chosen day's name over its times; Pick a time to continue (Nov 23: no recommended mark, no ranking label, no label about where Ryan is). No open day: These days are full. We'll call you to find one. / When would suit you? / Optional. / Or call Ryan at (970) 692-7270. |
| Preference | the visit's name as the heading (Fall blowout, Spring turn-on 2028) or Preferences; Our recommended, Early season, Late season; We'll schedule it about two weeks before and tell you the day and time. |
| Contact | First name, Last name, Email, Phone; How should we reach you? Text, Email, Text and email (nothing under them); By continuing, you agree to the booking terms and the Trailhead terms of service. (over the buttons); Check these before you continue |
| Address on file (Nov 23, by address only) | On file / New (the Review address row); Use the card on file, Visa ending 4242, Use a different card (the card step, only for the email on file); Email differs from the one on file (the office, never the customer) |
| Card | Card information; Stripe's card form is drawn here. No card is entered. (prototype only); Charged after the visit. (a pass: Charged after each visit.); Save card; Not now; Use a different card |
| Review | Service, Address, Day, Contact (name, phone, email, By text), Access (You don't need to be there. / You'll be there.), Note, Photos, Card, Price; We'll text a confirmation to (970) 555-0123. / We'll email a confirmation to a@b.com. / We'll text and email a confirmation.; a pass adds We schedule your visits every season, so you never have to remember.; Confirm and book / Set up my Season Pass / Send to Ryan; Leave without booking? Your answers aren't saved. (Keep booking, Leave) |
| Booked | Your repair is booked. / Your Season Pass 2027 is set up. / Thanks. We've got your request.; You added 2 photos.; What happens next with Now, the day before and After the visit; Add to calendar; Change your day, see receipts and pay in your Trailhead account.; Back to the website |

**Removed**, with what replaced them: "Where is the yard?", "What can we do for you?", "A few details about the visit", "Pick your day and time", "Who should we reach?", "Look it over and confirm." (the plain headings); "Type it instead" (the box is the type-ahead); "Opens Apr 25" and every opening day; "What's included" links; "Larger repairs are quoted separately" and the like; "Free consultation"; the day cards with their button for more days, the box for none of these working and the button for more times (the calendar and its arrows replace them); the engine's day labels, including the one saying Ryan is already in the town, and every area or weekday sentence; "Your email receipt comes here." and the phone hint "We text the day and time. Message and data rates may apply. Reply STOP to opt out." (see the question below); the marketing box's second line; "Not sure? Count the stations on your controller."; the "What happens for you" list; the "Your Season Pass" step; "Nothing is charged now. You pay after each visit." (said by the card line); "Next season: Early May" on Review; "Early, Mid or Late" with dates.

**Reply STOP.** The form no longer prints "Reply STOP to opt out" under the phone box; the rule that it goes only on the first text a number gets is the messages designer's (`isFirstText`). The line "Message and data rates may apply" went with it. If the lawyer wants a consent line at the phone box, it is one short sentence to put back.

## One catalogue, built on the backend rows

`src/lib/booking/services.ts` builds the booking catalogue from the backend's `SERVICE_LIST` (`src/lib/services.ts`, the rows of the `service` table). Each booking entry names the backend keys behind it (`serviceKeys`) and **throws if one is missing**, so the form cannot offer a service the backend does not have. Price, length and what a visit includes are read from those rows. Every entry carries `online`, the same three as Settings > Services' Online select: `bookable` (Book a day), `quote` (We quote), `off`. It is worked out from the rows (`bookable`, `quoteOnly`, `onlineOfRow`) unless Settings says otherwise, and `bookingCatalogue({ repair: "off" })` is what turning a service Off looks like: the booking list is the bookable entries (`bookableOf`), the request path lists the quote ones (`quotableOf`), and what is off appears nowhere. The story **Service turned off in Settings** flips Sprinkler repair through Book a day, We quote and Off with a control and shows the card appear, move to Need a quote and disappear.

| Entry | Backend keys | Online (now) | Price shown |
|---|---|---|---|
| Season Pass | none (a pass is a job) | bookable | each visit's price inside the card |
| Spring turn-on | `turn-on-8`, `turn-on-12`, `turn-on-16` | bookable | From $145 |
| Fall blowout | `blowout` | bookable | From $95 |
| Mid-season inspection | `inspection-8`, `-12`, `-16` | bookable (**new on the form**, see Questions) | From $145 |
| Sprinkler repair | `repair` | bookable | $145 |
| Rachio smart controller install | `rachio-install-8`, `-16` | bookable | From $350 ($420 above 8 zones) |
| Water efficiency and drip | `water-efficiency` (**new row**) | bookable | $145 |
| New sprinkler system installation | `install` | **quote** (the backend row is quote-only; set to Book a day it is a design visit with no price, story "Service, new system design visit open") | none (Price set at the visit when bookable) |
| Larger sprinkler repair, Christmas lights | `repair-large`, `lights` | quote | none |
| Free consultation | `consult` (**off for the web form**) | off | |
| Core aeration | `aeration` | off | |

**Backend changes made for this** (`src/lib/services.ts`): `water-efficiency` added ($145, 90 minutes, kind `consult`, the existing kind for a visit that looks at the yard (no migration: a new kind would need an enum change), the visit's text from the earlier design); `consult` set `bookable: false` (Hannah: "get rid of the free consultation"; the office can still make one); `install` is **left quote-only**: Hannah wanted it bookable as a design visit (Nov 20 2026), but Settings > Services shows a price box of 0 for a bookable service with no price, so flipping it now could save a price of 0. The form reads the row, so it lists the installation under Need a quote until the row is flipped. `src/lib/services.test.ts` still pins eleven bookable rows (the consultation out, water efficiency in). The `service` table is seeded `onConflictDoNothing`, so a database that already has rows needs Settings to turn the consultation off and a seed for the new row.

**Zones** follow the catalogue's per-zone rule from the rows (`serviceCost`: the price covers the included zones, then $10 a zone): "6 or fewer" is 6, 7 to 12 are quick picks, "More than 12" opens a number box, and above 12 the same per-zone price applies with no new band (the visit's length does step up, 60, 90, 120 minutes, which `minutesFor` reads from the bands).

## Day and time (Nov 22 2026)

Hannah: "I don't like the way that you're surfacing times. We should always try to get them in the soonest. This is an e-commerce booking flow. Go research best practices ... It should probably be just a calendar that they can pick from. Make it really easy. We can try to optimize days later; maybe we highlight recommended ones." (Nov 23: the soonest open day is the only mark.)

**What I fetched on Nov 22 2026.** Calendly's [new scheduling page](https://calendly.com/blog/new-scheduling-page-ui): a full month view with availability on the same screen, day and time on one page (it does not say it preselects a day). Jobber's [online booking help](https://help.getjobber.com/en/articles/online-booking/): available days highlighted, the chosen day darker, the times below the calendar, and an "earliest availability" setting for how soon after submitting a client can book. NN/g, [Date-Input Form Fields](https://www.nngroup.com/articles/date-input/): unavailable dates "grayed out and disabled" or left out, block illogical choices visibly, label today, lists get tedious past about ten options (the argument for a calendar over a list of days). Smashing Magazine, [Designing The Perfect Date And Time Picker](https://smashingmagazine.com/2017/07/designing-perfect-date-time-picker): prefill only when the user is likely to choose that value, with time-sensitive bookings as the allowed case; showing availability inside the picker avoids a zero-results page; a time field that appears after the date is the simplest approach; month steppers become tedious after about ten taps. W3C WAI-ARIA Authoring Practices, [Date Picker Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/): `role="grid"` with a name, roving tabindex so one day is in the Tab order, arrows by day and week, Page Up and Page Down by month, Home and End to the week's ends, Enter or Space picks, `aria-selected` on the chosen day, an `aria-live` month heading. W3C, [Understanding SC 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html): WCAG 2.2 requires at least 24 by 24 CSS pixels.

**Unverified or not found.** Baymard's date-picker and time-booking pages are paywalled; a search summary says unclear availability costs people effort and that a clear visual hierarchy was the best fix for time slots (UNVERIFIED, summary only). Square Appointments' help pages fetched had nothing on how a client picks a day. Apple's 44 point figure and WCAG's 44 pixel enhanced target (2.5.5) could not be confirmed from a fetched page; we use 44 because the form already does. **No source found for a second mark beside the soonest**; none is built.

The eight rules:

1. **A month calendar, then the times of the chosen day.** One screen, availability visible, times below (Calendly, Jobber, Smashing). The list of three day cards and its button for more days are gone.
2. **The soonest open day is selected and marked.** The form always tries to get them in soonest (Hannah). The first open day starts selected and is marked "Soonest" in its name and the legend; its times show at once, and a time is never selected for the customer, so the first thing to choose is a time. (Smashing: prefill is right in a time-sensitive booking.)
3. **Days with nothing open are greyed and disabled, never hidden** (NN/g). A greyed day is still in the grid and in the reading order, named "no times open".
4. **(Superseded Nov 23: one mark, the soonest day.) No day is marked recommended.** The engine's own ranking (`best` on the offer) is shown nowhere and moves nothing; the only mark is the soonest open day.
5. **(Superseded Nov 23: no marked time.) Times are soonest first**, none selected, all shown, no button for more.
6. **The month arrows replace the button for more days**, bounded to the months that have an open day, with the month in a live heading; a service with dates is offered through its next run of dates and no further (the engine design), so the range is short.
7. **A real grid.** `role="grid"`, one day in the Tab order, the APG keys, 44px day buttons each named with weekday, date and marks.
8. **A full calendar says so and still lets the customer move on.** "These days are full. We'll call you to find one." with a box for when would suit and Ryan's number; Continue stays on.

The calendar is `DayCalendar` (Blocks / DayCalendar); the stand-in days are `fixtureCalendarDays` (every working day to the window's close, about one in five full). The live screen reads the same shape from `offerFor`; the rule's own ranking is not shown and does not move the chosen day.

## Third pass (Nov 23 2026)

Hannah's phone review of Nov 22, built on the salvaged work of the first attempt (`wip-booking-pass-three`). The research behind the day step, the motion and the repeat customer is `2026-11-23-booking-day-time-and-repeat-research.md`. What changed:

1. **The ZIP decides the region; the address box is the type-ahead.** Typed fields appear only after a search finds nothing ("We can't find it. Enter it here."), with a required ZIP and the city checked against it. No "Type it instead" link anywhere.
2. **Copy.** One more cut: the price shows once and when it is charged is said once, on the card step. The upsell is "Upgrade to a Season Pass", a switch, nothing under it. The engine's day labels are gone from the form, and since Nov 23 from every screen: the account's Reschedule, the Season Pass checkout and the office's Move, New job and Schedule use the same `DayCalendar`.
3. **A service card is the expander.** The whole header is the button, with a chevron; what is included is inside, and there is no link.
4. **No window date is shown**, and the window is read from `defaultWindows` only (section "The windows" lists the files that disagree).
5. **Zones**: "6 or fewer", then 7 to 12 as picks, then "More than 12" with a number box; above 12 the same per-zone price as the catalogue's rule.
6. **One catalogue**, `src/lib/booking/services.ts` over `SERVICE_LIST`, with an `online` value (Book a day, We quote, Off) per service; no Free consultation (the office makes one itself, `OFFICE_ONLY`); water efficiency is $145. `services.test.ts` proves every backend service has an entry and the form's two lists follow the rows and Settings.
7. **The day is a calendar.** A quiet dot on every open day, an orange dot and the word "Soonest" on the soonest, which is also the day chosen when the step opens (the soonest day is the only mark). The times of the chosen day are under the grid, none chosen. The chosen day and the chosen time settle in with one 160 ms scale (`.settle`, `base.css`); nothing pulses; `prefers-reduced-motion` turns it off.
8. **A pass bought in April** books the spring turn-on exactly and takes a preference for the blowout; **one bought in the fall** books the blowout exactly and takes a preference for next spring's turn-on (`passPlanFor`, tested).
9. **The repeat customer is recognised by the address alone** (Hannah, Nov 23 2026: no sign-in and no emailed code). A found property is "On file", the booking links to that customer and property, and nothing personal is shown back; only the zone count and the controller prefill. The card on file is offered on the card step only when the email typed is the one on file; any other email, or no card, asks for a card as for a new customer, and still books as the same property with a note for the office ("Email differs from the one on file"). A new address reads "New". See the research doc, section 4.
10. **"Reply STOP to opt out." is not on any screen of the form**, and the "What happens next" list says nothing about it: the STOP line goes only on the first text a number gets (messages, already built).

## Address and ZIP (Nov 22 2026)

Hannah: "I need to make sure that we are validating the city by ZIP code. That's our region. I want to make sure there's type ahead, and on the back end we're going to be setting up a Google API or something to do type ahead on their address."

**What I fetched on Nov 22 2026.** Baymard, [Automatic Address Lookup](https://baymard.com/research-articles/automatic-address-lookup): live suggestions that fill the other fields worked best, 9% of manually typed shipping addresses had typos, **but Baymard says to keep street, city, state and ZIP fields visible at all times, and 69% of participants whose address was not suggested completed it by hand**. Baymard, [ZIP Code Auto-Detection](https://baymard.com/research-articles/zip-code-auto-detection): detect city and state as soon as the fifth digit is typed and let the user correct them. GOV.UK, [Addresses](https://design-system.service.gov.uk/patterns/addresses/): always provide a manual option for an address that is missing, with specific error messages. Google, [Place Autocomplete (New)](https://developers.google.com/maps/documentation/places/web-service/place-autocomplete): suggestions come as `placePrediction` objects with a `placeId`, and a session token groups the typing and the Place Details call (the live provider sends the token; the page does not say exactly when a session ends). I found **no source on validating a service area by ZIP and no wording for a city that disagrees with its ZIP**; the mismatch line is mine.

**Decisions.**

1. **The box is the type-ahead.** Suggestions as you type from a `PlaceProvider`: the fixture provider now, `googlePlaces` behind `/api/places` later. That seam is unchanged. "Type it instead" is deleted everywhere (the booking form and the Season Pass checkout share the one address step).
2. **Typed fields only after a search finds nothing.** A query of five characters with no match opens "We can't find it. Enter it here." with Street address, City and ZIP, the street filled in. **Baymard's finding runs the other way** (keep the fields visible); Hannah's rule is what is built, and it is a question below.
3. **The ZIP decides.** `serviceability` reads the ZIP first: a ZIP in `SERVICE_ZIPS` is served and gives the town, any other five digit ZIP is outside whatever the city says. Only an address with no ZIP yet (a Google suggestion before its details answer) falls back to the city name, for the moment the details take. **`SERVICE_ZIPS` is still the unconfirmed list** (80516 Erie; 80501, 80503, 80504 Longmont; 80027 Louisville; 80026 Lafayette; 80520 Firestone; 80020, 80021, 80023 Broomfield): Ryan must confirm it before go-live.
4. **ZIP is required in the typed fallback**, five digits ("Add your ZIP code.", "A ZIP code is five digits.").
5. **The city is checked against the ZIP, quietly.** A typed city that is not the town of its ZIP shows "ZIP 80516 is in Erie." under the city and Continue does not pass; a picked address is never checked, because the provider's own city is not ours to second-guess. Outside the area the old line stands, with the six cities and Ryan's number.

## Repeat customers (Nov 23 2026)

**Decided by Hannah on Nov 23 2026, replacing the Nov 22 proposal (a sign-in link) and the first Nov 23 build (an emailed code): a repeat customer is recognised by their address, with no sign-in.** The reason is privacy of what we show: anyone who knows an address can type it, so nothing personal comes back. The reasoning, the table of what happens at each step and what is a stand-in are in `2026-11-23-booking-day-time-and-repeat-research.md`, section 4. In short:

- The normalized street and ZIP (`addressKey`, `src/lib/booking/known-address.ts`) find a property. It is marked **On file** on the Review step's address row (**New** otherwise) and the booking links to the existing customer and property.
- The zone count, the controller and the access answer (whether anyone must be home) prefill, each with the "On file" mark, so Details is one tap. For an address alone, no name, phone, email or card is shown, and the gate code and access notes are never shown back.
- **Nov 25 2026 (Hannah, the safer default):** once the email typed on the contact step is the one on file, ONLY the first and last name fill in so they are not retyped, and the card on file is offered. The phone is never filled in, nor anything else; the name is the only personal detail shown, and only to someone who knows both the address and the email on file. Nothing moves when the name fills in (no scale or fade on the fields), so the four contact fields keep one left edge and the half-width name pair ends where the email ends. The "On file" chip's check is cropped to its own drawing so it sits close to the chip's left edge.
- The contact step is the same for everyone. On the card step, **Use the card on file** (brand and last four) is offered only when the email typed is the one on file; **Use a different card** puts the form back. Any other email, or no card on file, asks for a card as for a new customer.
- A found address with another email still books as the same property. The office sees "Email differs from the one on file" (the Requests match panel reads the address, `matchOf`; a booking carries `emailDiffers`).
- Stories: **Customer / A customer we know** (Nov 25): the whole booking at 375 and 1280 for the same email (the fast path), a different email at a known address, and a new address, each saying what the customer sees and what the office sees. Older: Contact, an address we have; Card, the card on file; Card, the address is on file, another email; Review, an address on file (and another email); a new customer is the plain Contact, Card and Review.

## Navigation and close

Research, Nov 20 2026. Fetched pages are cited; anything I could not fetch is marked unverified.

- **NN/g, [progress indicators](https://www.nngroup.com/articles/progress-indicators/)** (fetched): show the number of steps rather than only a percentage, pair it with words, give it enough prominence, and for longer processes let people stop.
- **NN/g, [wizards](https://www.nngroup.com/articles/wizards/)** (fetched): include explicit buttons for the next and the previous step; show the steps and which one is current; a wizard is not gracefully interruptible, so quitting midway can lose work, and saving progress matters for long or central processes, not for simple ones. NN/g's multi-step forms article returned 404 and is not cited.
- **Jobber, [online booking](https://help.getjobber.com/en/articles/online-booking/)** (fetched; their form checks a zip first, ours checks the address): zip check first, then services with price and duration, contact and address, a calendar and a time, then Confirm Booking; a Back button returns to the previous screen; the page describes no exit or cancel control; a confirmation screen and an email follow.
- **GOV.UK Design System, [back link](https://design-system.service.gov.uk/components/back-link/)** and **[error summary](https://design-system.service.gov.uk/components/error-summary/)** (fetched): the back link takes people to the previous page in the state they last saw it, because the browser's Back button can break journeys; the error summary sits at the top, above the h1, moves focus to itself, links each message to its field (the first one when several) and uses the same words as beside the field.
- **WCAG 2.2, [page titled](https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html)** and **[focus order](https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html)** (fetched): a single-page app should change its title with the view, and changed content must keep a meaningful focus order.
- **MDN, [pushState](https://developer.mozilla.org/en-US/docs/Web/API/History/pushState)** (fetched): each pushState is a history entry, and Back fires `popstate` with that entry's state.
- **Unverified.** Square Appointments' flow (the support page fetched was the help-centre home with no booking content), Calendly's invitee flow (help pages redirected; a search found only host-side rescheduling notes), OpenTable (only third-party critiques, which say it moves straight to a final reservation screen after a time is picked), Airbnb (only forum and help-centre notes: you can step through the request flow without sending, and nothing documents its back or close controls) and Typeform (its help page returned 403; community posts say its back arrows are hard to see and its progress bar can mislead with branching). None of these is used as evidence below.

The rules adopted:

1. **The logo links back to the site, and Close (an X, top right) is on every step.** It is a link to the website, so leaving is always one tap and works without JavaScript. On the booked screen it is still there. (Jobber's page names no exit; NN/g says people need a way to stop.)
2. **Close asks only once something is entered.** Before that it just leaves. After, it opens "Leave without booking? Your answers aren't saved." with Keep booking and Leave. Nothing is saved before the contact step, and the dialog says so truthfully.
3. **Back is a visible secondary button beside Continue, and always works.** It is never a small link at the far edge; it is 48px, outlined, left of Continue, and absent only on step 1 (where the logo and Close are the way out). NN/g asks for explicit previous and next buttons.
4. **Back and the browser's Back are the same thing.** Every step is a browser-history entry (`pushState` with the step as state; `popstate` restores it), so a phone's Back button goes to the previous step and never out of the form, with the answers kept; Forward works; the Back button calls `history.back()`. After booking, Back is ignored so Confirm cannot book twice. (GOV.UK: take people back to the state they last saw.)
5. **The progress is a real bar with words: "Step 3 of 6".** In the card, above the question, not fixed to the top of the screen. The count is the steps the path has, so a request for a quote reads "of 4". (NN/g: step counts, with prominence.)
6. **Enter submits a step** from a one-line field or a chosen card (not from a textarea, a button, a box or the address list, where Enter already means something).
7. **Focus moves to the step's heading on every change, and the page title follows** ("Pick your day and time, Step 4 of 6 | Book online | Trailhead Lawn & Irrigation"), so a screen reader hears the new question. (WCAG page titled and focus order.)
8. **Continue stays reachable.** On a phone Back and Continue are one bar fixed to the bottom of the screen, 48px tall, with the safe-area inset; on a laptop they are the pair at the card's foot. Continue is off only for a choice not made or a dead end, with a line saying why; otherwise a press names what is missing.
9. **Errors are summarised at the top of the step and the first bad field gets focus.** The summary lists each message in the same words as beside its field, each a button that focuses that field. (GOV.UK error summary; it focuses the summary, we focus the first field, because the field is where the fix is.)
10. **The booked screen has no Back and no Continue:** the card, what happens next, Add to calendar, "your Trailhead account" and "Back to the website". Nothing is left to go back to.

Layout that follows: the header is the logo (a link) at the left and Close at the right on a plain stone surface; the card sits at the top of a 640px column on a laptop (edge to edge on a phone with 16px gutters inside it); the ghosted photo is gone, because a faint photo made the card look unfinished and a photo strip would compete with the logo on a phone; the progress bar is in the card, so nothing is fixed at the top and nothing can sit under the walkthrough's Flow strip.

## Navigation, second pass (Nov 21 2026)

Hannah, on the first build: "The Morgan Circle, the Change is weird. They could just go back a step. Do we really need that? ... The navigation, all these links and clicks need to be cleaned up; clicking the links at the top and the Change are really confusing; that's not best practice; go research best practice." The first build had a line over every step ("Season Pass 2027 Change, 137 Morgan Circle North, Erie Change") with a Change link on each part, and a Back button, and a Change link on every Confirm row: three ways to go back to the same place.

**What I fetched on Nov 21 2026, and what each said.**

- **GOV.UK Design System, [back link](https://design-system.service.gov.uk/components/back-link/)** (fetched): always include a back link on question pages; it takes people to the previous page "in the state they last saw it"; many people avoid the browser's Back because "some sites break when you use it", so the in-service link is the safer one; never use the back link together with the Breadcrumbs component.
- **GOV.UK Design System, [check answers](https://design-system.service.gov.uk/patterns/check-answers/)** (fetched): a "Change" link next to each section of the check answers page, with hidden text saying what it changes; after a change the Continue button returns the user to the check answers page; earlier answers are pre-filled; if a change needs new questions they are asked before returning; the page must say the transaction is not complete until the user confirms, and its button names the action.
- **NN/g, [wizards](https://www.nngroup.com/articles/wizards/)** (fetched): include buttons for the next and the previous step, named for what they do; show a list of steps with the current one; "enforce a clear sequential order"; if people must do steps in any order a wizard is the wrong pattern.
- **NN/g, [breadcrumbs](https://www.nngroup.com/articles/breadcrumbs/)** (fetched): breadcrumbs show where a page sits in a site's hierarchy, are not needed for a linear structure, and "are not intended to show the history of pages traversed during a session"; the page does not mention wizards or multi-step forms (that a progress trail or a summary of answers is a poor substitute is my inference, not NN/g's).
- **NN/g, [progress indicators](https://www.nngroup.com/articles/progress-indicators/)** (fetched): show the number of steps, pair it with words, give it enough prominence.
- **Baymard, [average checkout form fields](https://baymard.com/blog/checkout-flow-average-form-fields)** (fetched): the only navigation-adjacent finding is that "usability does seem to suffer after 8+ checkout steps"; it says nothing about back links, Change links or a persistent summary. The Baymard usability benchmark page I fetched also says nothing about them.
- **Stripe Checkout** (fetched [How Checkout works](https://docs.stripe.com/payments/checkout/how-checkout-works) and [save and reuse](https://docs.stripe.com/payments/save-and-reuse?platform=checkout)): the pages describe the lifecycle (a session, a Stripe-hosted or embedded form, a return to the site) and, for saving a card without a charge, say to "add terms to your website or app that state how you plan to save payment method details and allow customers to opt in". They say nothing about a back link or a persistent summary on Stripe's page. **Unverified:** how Stripe's hosted page lets a customer go back.
- **Shopify checkout** (fetched [checkout settings](https://help.shopify.com/en/manual/checkout-settings/customize-checkout-configurations)): the page does not describe a return link, an order summary or editing from a review step. **Unverified.**

**The rules adopted** (these replace the first pass's summary line and Change links; the first pass's rules 1 to 10 above still hold where they do not conflict):

1. **One way back: the Back button, beside Continue, and it is the browser's Back.** Nothing else on a step goes back: no link line over the question, no breadcrumb, no "Change" beside a part. Three ways to the same place made the form hard to read. (NN/g: explicit previous and next buttons. GOV.UK: never pair a back link with a second trail. The first pass keeps the button at the foot, where the thumb is on a phone, rather than GOV.UK's top-of-page link.)
2. **No summary of earlier answers over the steps.** The step count ("Step 3 of 7") says where you are; the answers are shown once, on Confirm. (Hannah; NN/g lists the steps and the current one, not the answers.) `BookingSummary` is deleted, and `FlowShell` has no summary slot.
3. **The only review is the Confirm step, with one Change link per row.** Each link is named for its row ("Change fall blowout") and goes to the step that asked. (GOV.UK check answers.)
4. **Change returns to Confirm.** A Change opens the step with the answer already in it, and Continue goes straight back to Confirm. The exception is the address and the service, which change what comes after them: they go on step by step with every answer kept. (GOV.UK: Continue returns to check answers; new questions come first.)
5. **Confirm says nothing is done until the button is pressed, and the button names the action:** "Confirm and book" for a visit, "Set up my Season Pass" for the pass, "Send to Ryan" for a request. (GOV.UK.)
6. **Back keeps the state the customer last saw.** Every answer lives in the form, never in a step's history entry, so Back, Forward and a Change never empty a field. (GOV.UK: "in the state they last saw it".)
7. **The step count is in words and is the count of the path:** "Step 3 of 7" for a repair, up to nine for a pass, four for a request. (NN/g progress indicators.) Baymard finds usability suffers after eight checkout steps, so a nine-step pass is on the list for Hannah.
8. **One heading per step, and it says what is being decided.** The preference step is "Your fall blowout", not "When would you like it?"; the card step is "Add a card". The page title carries the same words. (Hannah; GOV.UK: the title tells people what to do.)
9. **Close is always there and asks only once something is entered.** (First pass, rules 1 and 2.)
10. **A third party's form sits inside our step.** The card form is Stripe's own embedded form inside the "Add a card" step, so Back, the step count and Close stay ours and the customer never has two sets of navigation. This is a design choice, not something Stripe's pages say (unverified for Stripe's hosted page).

## Decisions

- **Address and service before the day.** The open-day search needs the town (from the ZIP) and the zone count (which sizes the price and the visit's length). Access, asked inside the open service card, replaces the access question that sat under the address.
- **No checkbox on the contact step (Hannah, Nov 25 2026).** The terms are agreed by pressing Continue (one line over the buttons, no box, no error, Continue never blocked on it) and **the booking is the opt-in for tips and offers by email** ("we get this by booking"): it is recorded as given at the moment Continue is pressed, source "booking form", appended to the consent history. Marketing texts do not exist, so none are opted in. The form says nothing more about it; a line in the terms is `[Wording from Hannah]`. Every marketing email carries an unsubscribe, and the account's Details has one switch, "Tips and offers by email"; turning it off, or using the unsubscribe link, is recorded as a consent event with where it happened.
- **Continue stays on where a press can name the problem.** It is off only for a choice not yet made (service, a start time) or a dead end (an address we do not serve), each with a line saying why.
- **A card step in every booking (Nov 21 2026, Hannah: "When they book even a repair I'd like to get their card on file").** After contact and before review, Stripe's setup form, drawn. A Season Pass needs it; a one-off may say "Not now", and Review and Booked then read "No card". A request for a quote has no card.
- **The details live in the open service card (Nov 22 2026).** The card is the place the customer chooses a service and answers its questions, so the details step is gone and the count is six. The open card is the picked service; pressing it again closes it and unpicks it.
- **The price shows once (Nov 22 2026)**, in the open card with when it is charged. Review shows the number only; the card step says when the saved card is charged.
- **A single turn-on or blowout offers the pass (Nov 22, as a card Nov 25 2026).** A small offer card after the Details (Make it a Season Pass; three approved lines; the two visits with their exact prices; one outline button, Add Season Pass). Added, it is the selected state and the booking goes down the pass path with the zones, access, note and photos kept; Remove goes back.
- **No opening day is shown (Nov 22 2026).** Every single service is on the list all year, and its days start when its window does; the window is the scheduler's setting, not a fixture.

## Needs Hannah

- **The legal wording of the Season Pass renewal.** The pass renews each season until the customer cancels. The form says "We schedule your visits every season, so you never have to remember." and nothing else about it; "You can cancel in your Trailhead account." is no longer on any form screen. The wording that makes the renewal binding is not ours to write, and it belongs in the terms the customer accepts on the contact step ("I accept the booking terms and the Trailhead terms of service", `/terms#booking`). Colorado's auto-renewal rules are unchecked.
- **The sentence about how a saved card may be used.** Stripe's saving-a-card page says to add terms stating how the card is saved and used. The card step's "Charged after the visit." is the fact; the terms sentence is Hannah's. The same open item as the quote page's "Add a card" (D5).
- **The renewal reminder.** The only renewal message that exists (`renewal`, inventory row 20) is a marketing email, so a customer is not promised a reminder anywhere in the form.

## What is a stand-in

Nothing is sent or saved; offers come from `fixtureCalendarDays` (every working day to the window's close, a few full, some marked best, standing in for `offerFor`; no fixed weekdays, no labels); the card form is drawn and a saved card is always "Visa ending 4242"; the address list is the fixture provider; "Add 2 sample photos" stands in for an upload; the repeat customer is one fixture property (`fixtureKnown`, 480 Briggs St, Erie 80516, Andrea Dalton's); Add to calendar links are placeholders; the ZIP list behind the address check is `SERVICE_ZIPS` (Ryan confirms it before go-live).

## Questions for Hannah

1. **Which dates do the visits run in?** The scheduler's settings say the turn-on runs May 1 to 31 and the blowout October 1 to November 15; the admin fixture says April 26 and October 31; the old booking fixture said April 25; the site says booking opens in early April. The form uses the scheduler's settings and shows no date. Please confirm the dates, and whether booking opens before the first visit day.
2. **Is a 30 day horizon right for choosing an exact day?** It makes all of April the turn-on's exact booking and September and October the blowout's, as you said; a buyer on April 1 picks a day in early May.
3. **Should the typed address fields show only after a search finds nothing?** That is your rule and it is built. Baymard's research (69% typed by hand when nothing was suggested; keep the fields visible) points the other way.
4. **The installation visit:** the backend row is quote-only, so the form puts it under Need a quote. Do you want it bookable as a design visit (your Nov 20 words)? Settings would need to handle a bookable service with no price first. And **Mid-season inspection** is bookable in the backend, so it is now on the form at From $145. Keep it, or turn it Off in Settings?
5. **Repeat customers (decided Nov 23):** recognised by address, no sign-in. Open: should the "On file" mark show on the Review step at all (it tells a visitor an address is a customer's), and should a booking from an address on file under another email wait for the office to confirm it?
6. **Preference names.** The form says Our recommended, Early season, Late season. The account and the admin still say Early, Mid, Late with a month ("Mid October"). One set everywhere?
7. **The phone box** no longer says "Reply STOP" or "message and data rates may apply". Is a consent line wanted there?
8. **Is the water efficiency visit a flat $145,** and is the installation design visit free, and is a price given in writing? The form says only "$145" and "Price set at the visit".
9. **Where do the Rachio, efficiency and installation answers go** (brand, Wi-Fi, goals, project type, area)? Today they would be notes on the visit.
10. **"These days are full. We'll call you to find one."** Does someone really call, or should it be "Call Ryan" with the number?

## For Hannah's review

1. Six steps for a one-off (it was seven), four for a request, six or seven for a pass.
2. The Words (Nov 22 2026) table is every string on the form.
3. Settled Nov 20: the day comes before contact, so nothing is kept until the contact step is submitted.
4. The sweep of invented promises (Nov 20) holds: no response times, nothing free, no guarantees.
