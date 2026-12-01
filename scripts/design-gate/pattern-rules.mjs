// The agreed UX patterns that a line of source can prove (docs/DESIGN.md, "Patterns"). Each rule is cheap and had no false positive on the code when it landed; a file that
// still fails one is named in PATTERN_ALLOW with the date and why, and the list only shrinks (a stale entry fails the gate). Stories and tests are exempt.
//
//   summary-box         "Check these before you continue" is never shown: a step's problems sit under their own fields (StepField, FormRow)
//   optional-label      "(optional)" is never in a label: the field takes the hint "Optional." under it (FormRow hint)
//   nothing-here        "Nothing here" is not a zero state: a zero state says "No X yet." (EmptyState size="sm", the grid's emptyTitle)
//   preferred           "Preferred" is never shown: a timing choice is a Preference
//   customer-words      on the customer's screens: Pick (never Choose), Pick another day (never Reschedule), Add your card, Book Online (docs/UX_WRITING.md glossary)
//   admin-text-size     no arbitrary text size (text-[11px]) in the admin route group: the admin type roles (type-admin-dense, type-admin-meta)
//   admin-type-roles    the shipped admin screens and the admin blocks set type by role: no text-xs, text-sm, text-base or larger (the debt is named in PATTERN_ALLOW and only shrinks)
//   field-roles         type-field-* and the field-target sizes belong to the field screens only (_screens/field, blocks/field); nowhere else may use them
//   field-tier          the field screens and blocks/field set type by the field roles only (no text-sm, text-[17px] or hex colour in them): one source, tokens.ts and base.css
//   roles-only          the pattern blocks set type by role only: no text-xs, text-sm, text-base or larger in them
import { readFileSync } from "node:fs"
import { screenText, stripComments } from "./admin-rules.mjs"

/** file (path suffix) -> { rule: "date, why it still fails and what removes it" } */
export const PATTERN_ALLOW = {
  "_screens/NewJob.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "_screens/NewJobPass.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "_screens/ScheduleDay.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "_screens/ScheduleMoveTo.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "_screens/ScheduleParts.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "_screens/ScheduleScreen.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "_screens/ScheduleSeasonButton.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "_screens/VisitMove.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "blocks/DayHeader.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands (the day head's second line inherits the display face)" },
  "blocks/DayMap.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "blocks/StopRow.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "blocks/TextingStrip.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "blocks/ToScheduleTray.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "blocks/WeekGrid.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
  "blocks/AddToCalendarLinks.tsx": { "admin-type-roles": "Nov 30 2026: shared with the customer's screens (their type-* roles); needs its own customer-or-admin split" },
  "blocks/AddressSearch.tsx": { "admin-type-roles": "Nov 30 2026: shared with the customer's screens (their type-* roles); needs its own customer-or-admin split" },
  "blocks/DayCalendar.tsx": { "admin-type-roles": "Nov 30 2026: shared with the customer's screens (their type-* roles); needs its own customer-or-admin split" },
  "blocks/AddInspectionDialog.tsx": { "admin-type-roles": "Dec 15 2026: shared with the customer's screens (their type-* roles), moved out of PassActions with it" },
  "blocks/PassActions.tsx": { "admin-type-roles": "Nov 30 2026: shared with the customer's screens (their type-* roles); needs its own customer-or-admin split" },
  "blocks/Photos.tsx": { "admin-type-roles": "Nov 30 2026: shared with the customer's screens (their type-* roles); needs its own customer-or-admin split" },
  "blocks/SeasonLine.tsx": { "admin-type-roles": "Nov 30 2026: shared with the customer's screens (their type-* roles); needs its own customer-or-admin split" },
  "blocks/SignInCard.tsx": { "admin-type-roles": "Nov 30 2026: shared with the customer's screens (their type-* roles); needs its own customer-or-admin split" },
  "blocks/DayField.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/TimeField.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/SelectField.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/ApiDocs.tsx": { "admin-type-roles": "Nov 30 2026: the developer reference (monospace, 4xl title); not a Trailhead screen" },
  "_screens/CustomerPanel.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "_screens/RevenueScreen.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "_screens/SettingsScreen.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "_screens/VisitLines.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/AdminAccountMenu.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/AdminShell.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/CalendarKeysHelp.tsx": { "admin-type-roles": "Nov 30 2026: monospace key caps" },
  "blocks/CollectPayment.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/MoreMenu.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/RecordChip.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/RecordPreview.tsx": { "admin-type-roles": "Nov 30 2026: a display size between two roles (18, 24 or 30 px) or a 16 px field that stops iOS zoom; needs a decision, not a swap" },
  "blocks/StatTile.tsx": { "admin-type-roles": "Nov 30 2026: the phone override @max-[220px]:text-3xl on the figure" },
  "_screens/NewJobService.tsx": { "admin-type-roles": "Nov 30 2026: the Schedule session's file; converts when that session lands" },
}

/** The pattern blocks: each reads the type roles only (docs/DESIGN.md, "Patterns"). A block joins this list once it has no raw size left. */
export const ROLE_ONLY = ["StepField", "KnownAddress", "OnFileMark", "EmptyState", "DataGridEmpty", "AdminErrorState", "CustomerError", "CustomerLoading", "FormRow", "TimeChips", "VisitRow", "ContactPreference", "TodayGroup", "TextRyan", "OfferCard"]

/** The customer's own blocks (the account, the booking form, the checkout); the shared admin blocks are not in it. */
export const CUSTOMER_BLOCK = /(^|\/)blocks\/(AccessChoice|AccountMenu|AccountNav|BookedCard|BookingReview|CancelVisitSheet|ChoiceChips|ContactPreference|CustomerError|FlowShell|InvoiceBanner|KnownAddress|NextVisitCard|OfferCard|OnFileMark|PassCard|PassSellCard|PassUpsell|PhotoPicker|PreferenceAsk|PreferenceDialog|PreferencePicker|ReceiptLine|RescheduleSheet|ServiceCard|ServicePicker|StepField|TextRyan|TimingChoice|VisitPage|VisitReport|VisitRow|ZoneChips|ZonePicker)\.tsx$/

const CUSTOMER_GROUP = /^\((booking|checkout|account)\)$/

const APP_WORDS = [
  ["summary-box", /Check these before you continue/, 'the summary box "Check these before you continue" (put each message under its field)'],
  ["nothing-here", /\bNothing here\b/, '"Nothing here" (a zero state says "No X yet.")'],
  ["preferred", /\bPreferred\b/, '"Preferred" (say Preference)'],
]

const CUSTOMER_WORDS = [
  [/\bChoos(e|ing)\b/, "Choose (say Pick)"],
  [/\bReschedul/, "Reschedule (say Pick another day)"],
  [/\bPick a new day\b|\bNeed a different day\b/, "Pick a new day (say Pick another day)"],
  [/\bAdd a card\b|\bUpdate card\b/, "Add a card (say Add your card, Update your card)"],
  // the account says Book a visit (Hannah, Dec 1 2026); the public website keeps Book Online
  [/\b[Bb]ook online\b/, "Book online (say Book a visit in the account)"],
  [/\bWe texted you\b/, "We texted you (say We sent you)"],
]

const RAW_SIZE = /\btext-(xs|sm|base|lg|xl|[2-9]xl)\b/g
const ARBITRARY_SIZE = /\btext-\[\d+(\.\d+)?(px|rem)\]/g
/** The shipped admin screens and the admin blocks; the prototype pages (design/, walkthrough/), the field view and the customer's blocks are not in it. */
const adminTypeScope = (rel, dirs) => (dirs.includes("(admin)") && !/\/(design|walkthrough|field)\//.test(rel)) || (dirs.includes("blocks") && !CUSTOMER_BLOCK.test(rel) && !/\/blocks\/field\//.test(rel))
const lineOf = (text, index) => text.slice(0, index).split("\n").length

function run(rel, text, dirs) {
  const found = []
  const add = (rule, line, what) => found.push({ rule, msg: `${rel}:${line}: ${what}` })
  const customer = dirs.some((d) => CUSTOMER_GROUP.test(d)) || CUSTOMER_BLOCK.test(rel)
  for (const { s, line } of screenText(text)) {
    for (const [rule, re, what] of APP_WORDS) if (re.test(s)) add(rule, line, what)
    if (customer) for (const [re, what] of CUSTOMER_WORDS) if (re.test(s)) add("customer-words", line, `customer word ${what}`)
  }
  const src = stripComments(text)
  // JSX text with brackets in it is not screen text to the reader above, so "(optional)" is looked for in the whole source, comments left out
  for (const m of src.matchAll(/\(optional\)/gi)) add("optional-label", lineOf(src, m.index), '"(optional)" in a label (use the hint "Optional.")')
  if (dirs.includes("(admin)")) for (const m of src.matchAll(ARBITRARY_SIZE)) add("admin-text-size", lineOf(src, m.index), `arbitrary text size ${m[0]} (use a type-admin-* role)`)
  if (adminTypeScope(rel, dirs)) for (const m of src.matchAll(RAW_SIZE)) add("admin-type-roles", lineOf(src, m.index), `raw size ${m[0]} in the admin (use a type-admin-* role)`)
  if (!/\/(field)\//.test(rel) && !/\/_design-system\//.test(rel)) for (const m of src.matchAll(/\btype-field-[a-z]+\b/g)) add("field-roles", lineOf(src, m.index), `${m[0]} outside the field screens (use the admin or customer role)`)
  if (/\/(blocks\/field|_screens\/field)\//.test(rel)) {
    for (const m of src.matchAll(RAW_SIZE)) add("field-tier", lineOf(src, m.index), `raw size ${m[0]} in the field tier (use a type-field-* role)`)
    for (const m of src.matchAll(ARBITRARY_SIZE)) add("field-tier", lineOf(src, m.index), `arbitrary size ${m[0]} in the field tier (use a type-field-* role)`)
    for (const m of src.matchAll(/["'`]#[0-9a-fA-F]{3,8}["'`]/g)) add("field-tier", lineOf(src, m.index), `hex colour ${m[0]} in the field tier (use a token class)`)
  }
  const name = rel.split("/").pop().replace(/\.tsx?$/, "")
  if (dirs.includes("blocks") && ROLE_ONLY.includes(name)) for (const m of src.matchAll(RAW_SIZE)) add("roles-only", lineOf(src, m.index), `raw size ${m[0]} in a pattern block (use its type role)`)
  return found
}

const used = new Set()
const seen = new Set()

function allowed(rel, rule) {
  for (const [suffix, rules] of Object.entries(PATTERN_ALLOW))
    if (rel.endsWith(suffix) && rules[rule]) {
      used.add(`${suffix}|${rule}`)
      return rules[rule]
    }
  return undefined
}

/** Runs the pattern rules on one file in blocks/ or an app route group. */
export function checkPatternRules(abs, { file, dirs, fixture, name, zone }, { problems, notes }) {
  if (zone !== "app" || fixture || !/\.tsx?$/.test(name)) return
  const rel = file.split("\\").join("/")
  seen.add(rel)
  const byRule = new Map()
  for (const f of run(rel, readFileSync(abs, "utf8"), dirs)) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f.msg])
  for (const [rule, msgs] of byRule) {
    const why = allowed(rel, rule)
    if (why) notes.push(`${rel}: ${rule} allowed until ${why} (${msgs.length})`)
    else problems.push(...msgs)
  }
}

/** An entry whose file no longer fails its rule is stale and fails the gate until it is deleted. */
export function checkStalePatternAllow({ problems }) {
  for (const [suffix, rules] of Object.entries(PATTERN_ALLOW)) {
    if (![...seen].some((f) => f.endsWith(suffix))) continue
    for (const rule of Object.keys(rules)) if (!used.has(`${suffix}|${rule}`)) problems.push(`${suffix}: PATTERN_ALLOW entry for ${rule} no longer matches a violation; delete it`)
  }
}

/** For the tests: the rules over one text, as if it lived at `rel` under `dirs`. */
export const patternProblems = (rel, text, dirs) => run(rel, text, dirs).map((f) => `${f.rule}: ${f.msg}`)
