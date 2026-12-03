// The data of the "Team phone app: the whole app" page: the two bars, the screen map and the journey-ordered screens of each role (docs/plans/2026-12-02-field-app-holistic-design.md, sections 0, 2 and 3).
// A screen with a story id is drawn from that story as it is built TODAY; one without is not built yet. Nothing here is a design decision of its own: the doc is.

export type Built = "built" | "rework" | "missing" | "proposal"
export const BUILT_WORDS: Record<Built, string> = { built: "Built", rework: "Built, to be redesigned", missing: "Not built yet", proposal: "Proposal, needs a yes" }

export interface MapScreen {
  name: string
  /** the jobs it serves, by the doc's numbers */
  jobs: string
  /** the story it is drawn from today */
  id?: string
  built: Built
  /** one line: what it is for, or what is wrong with it today */
  note: string
}

export interface MapPlace {
  tab: string
  /** what the tab's badge counts */
  badge: string
  job: string
  children: string[]
}

// the same four tabs for both roles (Dec 3 2026, Jobber's navigation): Home, Schedule, Search, Messages
export const RYAN_TABS = ["Home", "Schedule", "Search", "Messages"] as const
export const TECH_TABS = ["Home", "Schedule", "Search", "Messages"] as const

export const RYAN_JOBS: [string, string, string][] = [
  ["A1", "I need to see MY schedule and manage it", "Schedule, set to Me"],
  ["A2", "I need to see my other TECHS' schedules", "Schedule, the one people control"],
  ["A3", "I need to see the HOLISTIC VIEW OF THE BUSINESS TODAY", "Home"],
]

export const TECH_JOBS: [string, string, string][] = [
  ["T0", "Before leaving: the day's order and what each stop needs", "Schedule, the stop"],
  ["T1 to T3", "What is next, get there and in, tell the customer", "Schedule today, the stop"],
  ["T4", "Orient in the yard, do the work, record what was done and found", "The stop"],
  ["T5", "Sell at the door: a new job or a quote for this customer, scheduled right there", "The stop and Paid"],
  ["T6", "Finish and get paid", "The stop, Paid?, Paid"],
  ["T7", "It cannot be done: say why, a new day", "Not complete"],
  ["T8, T9", "Running late; need help from Ryan", "Proposals"],
  ["T10", "Know when my day changes; hear replies", "Activity, Messages, push"],
  ["T11", "Tomorrow and the week", "Schedule"],
  ["T12", "Blowout-day speed: four presses a stop", "Schedule, the stop, Paid"],
]

export const RYAN_MAP: MapPlace[] = [
  { tab: "Home", badge: "No badge; the bell has its own count", job: "The whole business today (A3)", children: ["More (top left): Notifications, Sign out", "Activity (the bell): today and earlier", "Map of his own visits, cards, On my way", "Done, Ahead, Unpaid", "People, then Everyone", "Needs action: one line per kind, then the list"] },
  { tab: "Schedule", badge: "No badge", job: "My schedule, my techs' schedules (A1, A2)", children: ["Whose: Me, a person, Everyone", "Day strip, Day or Week", "Next stop, Ahead, Done", "Unscheduled, then Place", "The stop, Paid?, Paid", "Not complete; Move or reassign"] },
  { tab: "Search", badge: "No badge", job: "Find anyone or any list", children: ["The box: people first, Call, their visit, documents", "Recent customers", "Chips: Customers, Requests, Quotes, Jobs, Invoices", "A list, then its record page"] },
  { tab: "Messages", badge: "Conversations whose last text had trouble", job: "What they were told; every conversation", children: ["Waiting on you, Earlier", "Thread, Send a message", "Open customer, Open visit"] },
]

export const TECH_MAP: MapPlace[] = [
  { tab: "Home", badge: "No badge; the bell has its own count", job: "See my day and go to my next stop", children: ["More (top left): Notifications, Sign out", "Activity: his own visits only", "Map of his own visits, cards, On my way", "Needs action only when he has his own rows"] },
  { tab: "Schedule", badge: "No badge", job: "See my schedule and do my stops", children: ["His own only: no people control, no totals", "Day strip, Day or Week", "Next stop, Ahead, Done", "The stop, Paid?, Paid", "More work for this customer", "Not complete"] },
  { tab: "Search", badge: "No badge", job: "Find my customer or job", children: ["The box: his own customers and jobs", "Recent customers", "Chips: Customers, Jobs"] },
  { tab: "Messages", badge: "Conversations whose last text had trouble", job: "His own customers' messages", children: ["Waiting on you, Earlier", "Thread, Send a message"] },
]

const s = (name: string, jobs: string, id: string | undefined, built: Built, note: string): MapScreen => ({ name, jobs, id, built, note })
const t = "admin-tech-view-"

export const RYAN_SCREENS: MapScreen[] = [
  s("Home", "A3, R1, R2, R7", `${t}app--home`, "built", "Today's money, My next stop second, People, top three Needs action, the day's counts. Ryan lands here."),
  s("Schedule, today", "A1", `${t}app--one-schedule`, "built", "One people control (Me, a person, Everyone); no money, team line or chip in the header."),
  s("The stop", "T2, T4", `${t}at-the-visit--at-the-visit`, "rework", "Built round the gate code. The common case has none."),
  s("The stop, after On my way", "T3", `${t}at-the-visit--on-my-way-sent`, "rework", "The pill says On my way sent. The state is Active."),
  s("Paid?", "T6", `${t}paid--card-on-file`, "rework", "The amount, the card on file, the other ways."),
  s("Paid", "T6, T12", `${t}paid--paid`, "rework", "Next: the street. New job and New quote for this customer belong under it."),
  s("More work for this customer", "T5", undefined, "missing", "New job and New quote from the stop and from Paid, the customer already chosen."),
  s("Not complete", "T7", `${t}at-the-visit--not-done`, "built", "A reason, then the soonest open day."),
  s("Search (a tab)", "R3", `${t}app--search-place`, "built", "The box, Recent, a chip for each list."),
  s("Search results", "R3", `${t}app--search-people-first`, "built", "People first, Call on the row, then their open visit, then documents."),
  s("Activity (the bell)", "A3", `${t}app--activity-for-an-admin`, "built", "The office's own events in the office's own words, Today and Earlier."),
  s("Book a job", "R3, T5", `${t}app--book-a-job`, "rework", "The service, the recommended day, Book and text."),
  s("New quote", "T5", `${t}quote-in-the-field--draft-on-a-phone`, "rework", "Lines, the total above the pinned Send."),
  s("A tech's day", "A2", `${t}app--team-line`, "rework", "Today a hidden mode with a back line. It becomes the one people control."),
  s("Move or reassign", "A2, R4", `${t}app--reassign-for-an-admin`, "built", "Who first, then the day."),
  s("Another day, Week", "T11, R1", `${t}app--ryan-schedule`, "rework", "What is coming, for Me, a person or Everyone."),
  s("Unscheduled, Place", "R1, R4", `${t}app--place-from-unscheduled`, "built", "Nothing without a day is lost."),
  s("Needs action (from Home)", "A3, R6", `${t}app--needs-action-for-an-admin`, "built", "Sections with chips and one action a row; a line on Home opens it, filtered."),
  s("Messages (a tab)", "R9", `${t}app--messages-for-an-admin`, "built", "One row per customer, the last message and how it went."),
  s("Thread", "R9, R3", `${t}messages--thread`, "built", "What they were told; Send a message."),
  s("Jobs (a Search chip)", "R1, R3", `${t}app--office-jobs`, "built", "A list with one Filter; each row presses through to a job."),
  s("Job page", "R3, R5", `${t}app--open-job`, "rework", "State, the customer strip, folded sections."),
  s("More (Home, top left)", "", `${t}app--more-for-an-admin`, "built", "Who is signed in, Notifications, Sign out."),
  s("Customers", "R3", `${t}app--customers-for-an-admin`, "rework", "The one office-list pattern: a summary line, search, one Filter, cards."),
  s("Customer page", "R3", `${t}app--open-customer`, "rework", "Call, Text, the next visit, what is unpaid."),
  s("Quote page", "T5", `${t}app--open-quote`, "rework", "The same list and page pattern."),
  s("Invoice page", "R6", `${t}app--open-invoice`, "rework", "Record the payment or Remind."),
  s("Request page", "R3", `${t}app--open-request`, "rework", "Their words and photos; New quote."),
  s("Notifications", "T10", `${t}push-notifications--under-more`, "built", "One switch per kind."),
  s("Running late", "T8", undefined, "proposal", "Tell the next customers without calling each."),
  s("Text these customers", "R10", undefined, "proposal", "A day's or one person's remaining stops, with the list and the exact text first."),
  s("Move the rest of the day", "R4", undefined, "proposal", "Rain, or someone is out."),
]

export const TECH_SCREENS: MapScreen[] = [
  s("Schedule, today", "T0, T1", `${t}app--my-day-for-a-tech`, "rework", "He lands here. His own stops only."),
  s("The stop", "T2, T4", `${t}at-the-visit--at-the-visit`, "rework", "The same screen Ryan has."),
  s("The stop, after On my way", "T3", `${t}at-the-visit--on-my-way-sent`, "rework", "Active."),
  s("Paid?", "T6", `${t}paid--card-on-file`, "rework", "Charge $95."),
  s("Paid", "T6, T12", `${t}paid--paid`, "rework", "Next: the street."),
  s("More work for this customer", "T5", undefined, "missing", "New job or New quote for the customer he is standing with."),
  s("Not complete", "T7", `${t}at-the-visit--not-done`, "built", "A reason, a new day, the customer told."),
  s("Another day, Week", "T11", `${t}app--tech-schedule`, "rework", "Tomorrow and the week, his own."),
  s("Needs action (from Home)", "T10", `${t}app--needs-action-on-my-day`, "built", "A line on his Home opens his own rows."),
  s("Activity (the bell)", "T10", `${t}app--activity-for-a-tech`, "built", "Only the events on his own visits, through the office's tech rule."),
  s("Messages (a tab)", "T10", `${t}app--messages`, "built", "His own customers; no invented replies."),
  s("Search (a tab)", "T5", `${t}app--search-chips-for-a-tech`, "built", "His own customers and jobs: chips Customers and Jobs."),
  s("A push", "T10", `${t}push-notifications--lock-screen-tech`, "built", "About his own visits; it opens the stop."),
  s("Ask Ryan", "T9", undefined, "proposal", "A note on the stop that lands with Ryan."),
  s("Running late", "T8", undefined, "proposal", "Tell the next customers."),
]

export const STATE_SCREENS: MapScreen[] = [
  s("Sign in", "", `${t}app-states--sign-in`, "built", "Email, then the code."),
  s("No signal", "", `${t}app-states--offline`, "built", "Waiting to send, never sent."),
  s("Loading", "", `${t}app-states--loading`, "built", "Rows in the shape of what is coming."),
  s("Nothing booked", "", `${t}app-states--empty-day`, "built", "The office's own sentence."),
  s("It failed", "", `${t}app-states--failed`, "built", "What happened, and Try again."),
]
