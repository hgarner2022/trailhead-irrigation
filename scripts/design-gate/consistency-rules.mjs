// The visual consistency rules (the Dec 26 2026 audit, batch C; docs/DESIGN.md, "Type and radius"). They read class names, so a drift the
// eye would only catch on a screen fails here first. Stories and tests are exempt; the email frames (src/emails) are not read.
//
//   corners             one corner: rounded-lg (8px). rounded-full is for circles and chips, rounded-none and rounded-[inherit] for an edge
//                       that must stay square or follow its parent. Every other corner class (rounded, -xs, -sm, -md, -xl, -2xl, -3xl,
//                       -[4px]) fails, with a side (rounded-t-xl) or a variant (md:rounded-md) in front too.
//   text-px             no arbitrary text size (text-[11px], text-[0.8rem]): a Tailwind size on the website, a type role in the app.
//                       Nothing is under 12px. (The admin route group has had this as admin-text-size; this is everywhere else.)
//   customer-raw-size   on the customer's screens (the (account), (booking) and (checkout) route groups) type is set by role
//                       (type-title ... type-caption), never by text-xs, text-sm, text-base or larger.
//   site-display-size   on the website (sections/ and the (site) route group) a size of text-2xl or larger is set by role (type-site-title,
//                       -heading, -card, -sub, -figure, -stat, -hero; Dec 27 2026), never typed, so every heading and figure reads the tokens.
//   raw-button          a `<button>` written by hand outside components/ui (Dec 27 2026). A thing that looks like a button is the Button
//                       (five sizes); what is left on the list is rows, chips, calendar days and tabs, which are their own blocks.
//   hand-grid           a column layout typed by hand (`grid-cols-*`) outside components/ui (Dec 27 2026): columns go through the shared
//                       Grid (ui/grid.tsx: cols, gap, span) or a block that owns the shape.
//   customer-office-roles  an office role (type-admin-*) is never written on a customer screen or in a customer block.
//
// The debt that existed when a rule landed is in CONSISTENCY_ALLOW as a COUNT per file and rule. The list only shrinks: a file with more
// than its count fails, a file with fewer fails until the count is lowered (or the entry deleted at zero), and a file that is not listed is
// allowed none.
import { existsSync, readFileSync } from "node:fs"
import { stripComments } from "./admin-rules.mjs"
import { CUSTOMER_BLOCK } from "./pattern-rules.mjs"

export const RULES = ["corners", "text-px", "customer-raw-size", "customer-office-roles", "site-display-size", "raw-button", "hand-grid"]

/** file (as the gate names it, from the repo root) -> { rule: how many it may still have }. Dec 26 2026, the state of main when the rules landed. */
export const CONSISTENCY_ALLOW = {
  "src/app/_design-system/FieldComponents.tsx": { "corners": 1 },
  "src/app/_design-system/FieldMap.tsx": { "corners": 1, "hand-grid": 1 },
  "src/app/_flows/FlowFrame.tsx": { "corners": 2, "raw-button": 1 },
  "src/app/_flows/walkthrough/CustomerWalkthrough.tsx": { "corners": 4, "raw-button": 7 },
  "src/app/_flows/walkthrough/LiveScreens.tsx": { "corners": 1, "raw-button": 2 },
  "src/app/_flows/walkthrough/PhoneInbox.tsx": { "corners": 2, "text-px": 2, "raw-button": 5, "hand-grid": 1 },
  "src/app/_flows/walkthrough/ReceiptViews.tsx": { "corners": 2, "hand-grid": 1 },
  "src/app/(account)/account/_screens/DetailsForms.tsx": { "customer-raw-size": 5, "hand-grid": 3 },
  "src/app/(account)/account/_screens/DetailsMarketing.tsx": { "customer-raw-size": 1 },
  "src/app/(account)/account/_screens/DetailsScreen.tsx": { "customer-raw-size": 8 },
  "src/app/(account)/account/_screens/HomeScreen.tsx": { "customer-raw-size": 1 },
  "src/app/(account)/account/_screens/MarketingSwitches.tsx": { "customer-raw-size": 2, "raw-button": 1 },
  "src/app/(account)/account/_screens/ReceiptScreen.tsx": { "customer-raw-size": 16, "hand-grid": 1 },
  "src/app/(account)/account/_screens/VisitControls.tsx": { "customer-raw-size": 1 },
  "src/app/(account)/account/_screens/VisitsScreen.tsx": { "customer-raw-size": 1 },
  "src/app/(account)/account/pass/_screens/AddToCalendar.tsx": { "customer-raw-size": 1 },
  "src/app/(account)/account/pass/_screens/CancelPassDialog.tsx": { "customer-raw-size": 3 },
  "src/app/(account)/account/pass/_screens/EarlierSeasons.tsx": { "customer-raw-size": 3 },
  "src/app/(account)/account/pass/_screens/PassPageScreen.tsx": { "customer-raw-size": 1 },
  "src/app/(account)/account/pass/_screens/PassVisitRows.tsx": { "customer-raw-size": 1 },
  "src/app/(account)/account/visits/[visitId]/page.tsx": { "customer-raw-size": 1 },
  "src/app/(admin)/admin/_screens/design/MessageDialog.tsx": { "corners": 2, "raw-button": 1 },
  "src/app/(admin)/admin/_screens/design/quotes/QuoteDialogs.tsx": { "corners": 2 },
  "src/app/(admin)/admin/_screens/design/ReminderDialog.tsx": { "corners": 2 },
  "src/app/(admin)/admin/_screens/design/walkthrough/WalkPhone.tsx": { "corners": 1 },
  "src/app/(admin)/admin/_screens/field/field-frame.tsx": { "corners": 1 },
  "src/app/(admin)/admin/_screens/settings-tabs/Billing.tsx": { "corners": 1 },
  "src/app/(admin)/admin/_screens/SettingsScreen.tsx": { "corners": 1 },
  "src/app/(admin)/admin/_screens/TodayVisits.tsx": { "corners": 1 },
  "src/app/(booking)/booking/_screens/booking-address.tsx": { "customer-raw-size": 1 },
  "src/app/(booking)/booking/_screens/booking-booked.tsx": { "customer-raw-size": 8 },
  "src/app/(booking)/booking/_screens/booking-card.tsx": { "corners": 1, "customer-raw-size": 6 },
  "src/app/(booking)/booking/_screens/booking-contact.tsx": { "customer-raw-size": 3, "raw-button": 1, "hand-grid": 1 },
  "src/app/(booking)/booking/_screens/booking-details.tsx": { "customer-raw-size": 3 },
  "src/app/(booking)/booking/_screens/booking-pass-visits.tsx": { "customer-raw-size": 1 },
  "src/app/(booking)/booking/_screens/booking-preference.tsx": { "customer-raw-size": 1 },
  "src/app/(booking)/booking/_screens/BookingForm.tsx": { "customer-raw-size": 4 },
  "src/app/(checkout)/pay/[invoiceId]/_screens/PayForm.tsx": { "customer-raw-size": 1 },
  "src/app/(checkout)/pay/[invoiceId]/_screens/PayScreen.tsx": { "customer-raw-size": 6 },
  "src/app/(checkout)/pay/[invoiceId]/_screens/StripeCardPage.tsx": { "corners": 2, "customer-raw-size": 9, "raw-button": 1, "hand-grid": 1 },
  "src/app/(checkout)/quote/_screens/QuoteScreen.tsx": { "customer-raw-size": 10, "hand-grid": 2 },
  "src/app/(checkout)/quote/_screens/StripePlaceholder.tsx": { "corners": 2, "customer-raw-size": 9, "raw-button": 1, "hand-grid": 1 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-address-typed.tsx": { "customer-raw-size": 5, "hand-grid": 1 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-address.tsx": { "customer-raw-size": 5, "raw-button": 1, "hand-grid": 1 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-consent.tsx": { "customer-raw-size": 1 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-days-step.tsx": { "customer-raw-size": 4 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-done.tsx": { "customer-raw-size": 3 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-inspection.tsx": { "customer-raw-size": 1, "raw-button": 1, "hand-grid": 1 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-steps.tsx": { "customer-raw-size": 8, "raw-button": 2 },
  "src/app/(checkout)/season-pass/checkout/_screens/checkout-summary.tsx": { "customer-raw-size": 1 },
  "src/app/(checkout)/season-pass/checkout/_screens/CheckoutFlow.tsx": { "customer-raw-size": 3 },
  "src/components/blocks/AdminShell.tsx": { "corners": 1 },
  "src/components/blocks/ApiDocs.tsx": { "corners": 1, "hand-grid": 4 },
  "src/components/blocks/BillingSection.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/BookedCard.tsx": { "text-px": 4 },
  "src/components/blocks/CalendarKeysHelp.tsx": { "corners": 1, "hand-grid": 1 },
  "src/components/blocks/CalendarLegend.tsx": { "corners": 4, "raw-button": 1 },
  "src/components/blocks/DataGrid.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/day-map-markers.ts": { "corners": 1 },
  "src/components/blocks/DayAgenda.tsx": { "corners": 1, "raw-button": 3 },
  "src/components/blocks/DayCalendar.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/DoNotServiceTag.tsx": { "corners": 1 },
  "src/components/blocks/field/ChecklistRow.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/field/FieldSheet.tsx": { "corners": 1 },
  "src/components/blocks/messages/ThreadBubbles.tsx": { "corners": 3 },
  "src/components/blocks/PassSellCard.tsx": { "text-px": 1, "hand-grid": 1 },
  "src/components/blocks/PeopleMenu.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/PhoneList.tsx": { "corners": 1, "raw-button": 2, "hand-grid": 1 },
  "src/components/blocks/RecordPreview.tsx": { "corners": 1 },
  "src/components/blocks/SeasonLine.tsx": { "corners": 2, "hand-grid": 2 },
  "src/components/blocks/SegmentedControl.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/TextLink.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/TimeBlock.tsx": { "corners": 3, "raw-button": 1 },
  "src/components/blocks/TimeGrid.tsx": { "corners": 1 },
  "src/components/blocks/TimeGridColumn.tsx": { "corners": 4 },
  "src/components/blocks/TimeGridHeader.tsx": { "corners": 4, "raw-button": 3 },
  "src/components/blocks/TimeOffBand.tsx": { "corners": 2, "raw-button": 1 },
  "src/components/blocks/TripRow.tsx": { "corners": 1, "raw-button": 1 },
  "src/components/blocks/UnscheduledPanel.tsx": { "corners": 1 },
  "src/components/blocks/UnscheduledWorklist.tsx": { "corners": 1, "raw-button": 1, "hand-grid": 1 },
  "src/components/ui/chart.tsx": { "corners": 2 },
  "src/components/ui/checkbox.tsx": { "corners": 1 },
  "src/components/ui/resizable.tsx": { "corners": 1 },
  "src/components/ui/tooltip.tsx": { "corners": 1 },
  "src/app/(admin)/admin/_screens/CustomerPicker.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/RecordHost.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/VisitPanel.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/design/ConsentCard.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/design/SchedulePicker.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/design/quotes/QuoteEditor.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/design/walkthrough/WalkChips.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/design/walkthrough/WalkGuide.tsx": { "raw-button": 3 },
  "src/app/(admin)/admin/_screens/field/ActivityScreen.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/field/DayStrip.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/field/FieldHomeParts.tsx": { "raw-button": 3 },
  "src/app/(admin)/admin/_screens/field/FieldTeam.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/field/MessageThreadScreen.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/field/MyDayScreen.tsx": { "raw-button": 1 },
  "src/app/(admin)/admin/_screens/field/SearchScreen.tsx": { "raw-button": 3 },
  "src/app/(site)/smart-controllers/water-savings-calculator/calculator-client.tsx": { "raw-button": 1, "hand-grid": 2 },
  "src/app/_flows/walkthrough/CustomerPhone.tsx": { "raw-button": 1 },
  "src/components/blocks/AccountMenu.tsx": { "raw-button": 1 },
  "src/components/blocks/AdminAccountMenu.tsx": { "raw-button": 1 },
  "src/components/blocks/ContactPreference.tsx": { "raw-button": 1 },
  "src/components/blocks/DataGridCard.tsx": { "raw-button": 1 },
  "src/components/blocks/DayField.tsx": { "raw-button": 2 },
  "src/components/blocks/FieldChips.tsx": { "raw-button": 1 },
  "src/components/blocks/FilterChip.tsx": { "raw-button": 2 },
  "src/components/blocks/FindATime.tsx": { "raw-button": 1, "hand-grid": 2 },
  "src/components/blocks/FlowShell.tsx": { "raw-button": 1 },
  "src/components/blocks/InfoTip.tsx": { "raw-button": 1 },
  "src/components/blocks/MapPanel.tsx": { "raw-button": 2 },
  "src/components/blocks/MonthGrid.tsx": { "raw-button": 1, "hand-grid": 2 },
  "src/components/blocks/MoreMenu.tsx": { "raw-button": 3 },
  "src/components/blocks/PassActions.tsx": { "raw-button": 1 },
  "src/components/blocks/PassSeason.tsx": { "raw-button": 1 },
  "src/components/blocks/PhotoPicker.tsx": { "raw-button": 1, "hand-grid": 2 },
  "src/components/blocks/ReportList.tsx": { "raw-button": 1 },
  "src/components/blocks/ServiceCard.tsx": { "raw-button": 1 },
  "src/components/blocks/ServicePicker.tsx": { "raw-button": 1 },
  "src/components/blocks/SettingsList.tsx": { "raw-button": 1, "hand-grid": 2 },
  "src/components/blocks/SummaryBand.tsx": { "raw-button": 1, "hand-grid": 5 },
  "src/components/blocks/TimeField.tsx": { "raw-button": 1 },
  "src/components/blocks/TimeGridPhone.tsx": { "raw-button": 2 },
  "src/components/blocks/TimingChoice.tsx": { "raw-button": 1, "hand-grid": 1 },
  "src/components/blocks/TodayVisitRow.tsx": { "raw-button": 1 },
  "src/components/blocks/ZoneChips.tsx": { "raw-button": 1 },
  "src/components/blocks/ZonePicker.tsx": { "raw-button": 3 },
  "src/components/blocks/field/ChoiceRows.tsx": { "raw-button": 1, "hand-grid": 2 },
  "src/components/blocks/field/FieldAppFrame.tsx": { "raw-button": 2 },
  "src/components/blocks/field/FieldHeader.tsx": { "raw-button": 2 },
  "src/components/blocks/field/FieldTabBar.tsx": { "raw-button": 1 },
  "src/components/blocks/field/FloatingCreate.tsx": { "raw-button": 1 },
  "src/components/blocks/field/InboxList.tsx": { "raw-button": 1 },
  "src/components/blocks/field/NextStopCard.tsx": { "raw-button": 1 },
  "src/components/blocks/field/PhotoStrip.tsx": { "raw-button": 1 },
  "src/components/blocks/field/QuickCreate.tsx": { "raw-button": 1 },
  "src/components/blocks/field/StopRow.tsx": { "raw-button": 1 },
  "src/components/blocks/messages/ConversationList.tsx": { "raw-button": 1 },
  "src/components/sections/Header.tsx": { "raw-button": 3, "hand-grid": 3 },
  "src/app/(account)/account/_screens/HomeOffers.tsx": { "hand-grid": 2 },
  "src/app/(admin)/admin/_screens/HomeScreen.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/design/RecordStates.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/design/quotes/ApprovedJobParts.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/design/quotes/PriceChangeDialog.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/design/quotes/QuotesList.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/design/walkthrough/new-job-context.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/field/FieldHome.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/field/SellAtDoor.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/settings-tabs/People.tsx": { "hand-grid": 1 },
  "src/app/(admin)/admin/_screens/settings-tabs/Services.tsx": { "hand-grid": 1 },
  "src/app/(site)/christmas-lights/page.tsx": { "hand-grid": 5 },
  "src/app/(site)/contact/contact-client.tsx": { "hand-grid": 4 },
  "src/app/(site)/first-freeze-dates/page.tsx": { "hand-grid": 2 },
  "src/app/(site)/season-pass/page.tsx": { "hand-grid": 6 },
  "src/app/(site)/services/page.tsx": { "hand-grid": 2 },
  "src/app/(site)/smart-controllers/page.tsx": { "hand-grid": 5 },
  "src/app/(site)/spring-turn-on/page.tsx": { "hand-grid": 2 },
  "src/app/(site)/sprinkler-blowout/page.tsx": { "hand-grid": 2 },
  "src/app/(site)/sprinkler-installation/page.tsx": { "hand-grid": 2 },
  "src/app/(site)/sprinkler-repair/page.tsx": { "hand-grid": 2 },
  "src/app/(site)/sprinkler-tune-up/page.tsx": { "hand-grid": 2 },
  "src/app/(site)/water-efficiency/page.tsx": { "hand-grid": 2 },
  "src/app/_design-system/FieldSpec.tsx": { "hand-grid": 1 },
  "src/app/_design-system/FieldTokens.tsx": { "hand-grid": 5 },
  "src/app/_design-system/FieldWhole.tsx": { "hand-grid": 1 },
  "src/app/_design-system/theme/Foundations.tsx": { "hand-grid": 2 },
  "src/components/blocks/AccessChoice.tsx": { "hand-grid": 1 },
  "src/components/blocks/AdminTabBar.tsx": { "hand-grid": 5 },
  "src/components/blocks/BookingReceipt.tsx": { "hand-grid": 1 },
  "src/components/blocks/CustomerLoading.tsx": { "hand-grid": 1 },
  "src/components/blocks/FormRow.tsx": { "hand-grid": 1 },
  "src/components/blocks/LineItemList.tsx": { "hand-grid": 1 },
  "src/components/blocks/PassCard.tsx": { "hand-grid": 2 },
  "src/components/blocks/Photos.tsx": { "hand-grid": 2 },
  "src/components/blocks/PreferencePicker.tsx": { "hand-grid": 1 },
  "src/components/blocks/PriceLines.tsx": { "hand-grid": 1 },
  "src/components/blocks/RecordPage.tsx": { "hand-grid": 3 },
  "src/components/blocks/RecordPanel.tsx": { "hand-grid": 2 },
  "src/components/blocks/TimeChips.tsx": { "hand-grid": 4 },
  "src/components/blocks/VisitReport.tsx": { "hand-grid": 2 },
  "src/components/blocks/field/ActionBar.tsx": { "hand-grid": 2 },
  "src/components/blocks/field/ContactActions.tsx": { "hand-grid": 3 },
  "src/components/sections/CityLocalSign.tsx": { "hand-grid": 2 },
  "src/components/sections/CityServiceNotes.tsx": { "hand-grid": 3 },
  "src/components/sections/DefinitionList.tsx": { "hand-grid": 5 },
  "src/components/sections/Footer.tsx": { "hand-grid": 3 },
  "src/components/sections/InstallationBand.tsx": { "hand-grid": 1 },
  "src/components/sections/ProblemTiles.tsx": { "hand-grid": 3 },
  "src/components/sections/SeasonPassSection.tsx": { "hand-grid": 2 },
  "src/components/sections/ServiceAreaMap.tsx": { "hand-grid": 2 },
  "src/components/sections/ServiceAreaSection.tsx": { "hand-grid": 2 },
  "src/components/sections/SplitSection.tsx": { "hand-grid": 2 },
  "src/components/sections/TrustStrip.tsx": { "hand-grid": 2 },
}

const SIDE = "(?:-(?:[trbl]|[tb][lr]|[se]{1,2}))?"
const CORNER = new RegExp(`(?<![\\w-])rounded${SIDE}-(?!lg\\b|full\\b|none\\b|\\[inherit\\])(?:[a-z0-9]+|\\[[^\\]\\s]+\\])(?![\\w-])|(?<=["'\`\\s:])rounded(?=["'\`\\s])`, "g")
const TEXT_PX = /(?<![\w-])text-\[\d+(?:\.\d+)?(?:px|rem|em)\]/g
const RAW_SIZE = /(?<![\w-])text-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g
const SITE_BIG = /(?<![\w-])text-[2-9]xl\b/g
const RAW_BUTTON = /<button\b/g
const HAND_GRID = /(?<![\w-])grid-cols-(?:\d+|\[[^\]\s]+\]|[a-z]+)/g
const OFFICE_ROLE = /(?<![\w-])type-admin-[a-z]+\b/g
const CUSTOMER_GROUP = /^\((booking|checkout|account)\)$/
const lineOf = (text, index) => text.slice(0, index).split("\n").length

function run(rel, text, dirs) {
  const src = stripComments(text)
  const found = []
  const add = (rule, m, what) => found.push({ rule, msg: `${rel}:${lineOf(src, m.index)}: ${what}` })
  const customerGroup = dirs.some((d) => CUSTOMER_GROUP.test(d))
  for (const m of src.matchAll(CORNER)) add("corners", m, `corner ${m[0]} (the one corner is rounded-lg; rounded-full for a circle or a chip)`)
  if (!dirs.includes("(admin)")) for (const m of src.matchAll(TEXT_PX)) add("text-px", m, `arbitrary text size ${m[0]} (use a type role or a Tailwind size, never under 12px)`)
  if (customerGroup) for (const m of src.matchAll(RAW_SIZE)) add("customer-raw-size", m, `raw size ${m[0]} on a customer screen (use a type-* role)`)
  if (dirs.includes("(site)") || dirs.includes("sections")) for (const m of src.matchAll(SITE_BIG)) add("site-display-size", m, `typed size ${m[0]} on the website (use a type-site-* role)`)
  if (!dirs.includes("ui")) for (const m of src.matchAll(RAW_BUTTON)) add("raw-button", m, "a hand-made <button> (use the Button, or a block that owns this control)")
  if (!dirs.includes("ui")) for (const m of src.matchAll(HAND_GRID)) add("hand-grid", m, `hand-typed columns ${m[0]} (use the Grid from ui/grid.tsx, or a block that owns this layout)`)
  if (customerGroup || CUSTOMER_BLOCK.test(rel)) for (const m of src.matchAll(OFFICE_ROLE)) add("customer-office-roles", m, `office role ${m[0]} on a customer screen (use the customer's type-* roles)`)
  return found
}

/** What a file's count means against its allowance: the problems to report (none when the two are equal). Pure, for the tests. */
export function judge(rel, rule, msgs, allowed) {
  if (msgs.length === allowed) return []
  if (msgs.length > allowed) return allowed === 0 ? msgs : [`${rel}: ${rule}: ${msgs.length} found, ${allowed} allowed (CONSISTENCY_ALLOW only shrinks; fix the new one)`, ...msgs]
  return [`${rel}: ${rule}: ${msgs.length} found, CONSISTENCY_ALLOW says ${allowed}; ${msgs.length === 0 ? "delete the entry" : `lower it to ${msgs.length}`}`]
}

const seen = new Set()
const tally = new Map()

/** Runs the rules on one file: blocks/, ui/, sections/, every route group and the website's pages. */
// `real` is false when the gate walks a test's fake tree (--dir): a fake file may sit at a listed path with none of the debt, so "fewer than listed" is only judged on the real tree.
export function checkConsistencyRules(abs, { file, dirs, fixture, name, zone, marketing }, { problems }, { allow = CONSISTENCY_ALLOW, real = true } = {}) {
  if (fixture || !/\.tsx?$/.test(name) || zone === "emails" || !(zone || marketing)) return
  const rel = file.split("\\").join("/")
  seen.add(rel)
  const byRule = new Map(RULES.map((r) => [r, []]))
  for (const f of run(rel, readFileSync(abs, "utf8"), dirs)) byRule.get(f.rule).push(f.msg)
  for (const [rule, msgs] of byRule) {
    const allowed = allow[rel]?.[rule] ?? 0
    if (real || msgs.length > allowed) problems.push(...judge(rel, rule, msgs, allowed))
    if (msgs.length && msgs.length === allowed) tally.set(rule, { files: (tally.get(rule)?.files ?? 0) + 1, count: (tally.get(rule)?.count ?? 0) + msgs.length })
  }
}

/** After the walk: one note per rule with what is still allowed; with `gone` (the real tree, not a test's fake one) an entry whose file is gone fails until it is deleted. */
export function checkStaleConsistencyAllow({ problems, notes }, { allow = CONSISTENCY_ALLOW, gone = true } = {}) {
  for (const [rule, { files, count }] of tally) notes.push(`${rule}: ${count} allowed in ${files} files (CONSISTENCY_ALLOW, only shrinks)`)
  if (gone) for (const rel of Object.keys(allow)) if (!seen.has(rel) && !existsSync(rel)) problems.push(`${rel}: CONSISTENCY_ALLOW names a file that is gone; delete the entry`)
}

/** For the tests and the allow-list's first fill: the rules over one text, as if it lived at `rel` under `dirs`. */
export const consistencyProblems = (rel, text, dirs) => run(rel, text, dirs).map((f) => `${f.rule}: ${f.msg}`)
export const consistencyCounts = (rel, text, dirs) => run(rel, text, dirs).reduce((acc, f) => ({ ...acc, [f.rule]: (acc[f.rule] ?? 0) + 1 }), {})
