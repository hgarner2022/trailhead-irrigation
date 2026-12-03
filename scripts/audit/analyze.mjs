// Machine cross-checks over every saved screen text. node scripts/audit/analyze.mjs  ->  docs/review/2026-12-03-audit/README.md
import fs from "node:fs"
import { OUT } from "./lib.mjs"

const raw = `${OUT}/raw`
const dirs = fs.readdirSync(raw).filter((d) => fs.existsSync(`${raw}/${d}/screens.json`))
const screens = []
const isNoise = (e) => /^requestfailed: .*(\/index\.json|\.tsx?$|\.tsx?\?)/.test(e) // aborted module and index fetches when the harness reloads the story
let noiseN = 0
for (const d of dirs) for (const s of JSON.parse(fs.readFileSync(`${raw}/${d}/screens.json`))) if (s.image) {
  if (s.consoleErrors) { const keep = s.consoleErrors.filter((e) => !isNoise(e)); noiseN += s.consoleErrors.length - keep.length; s.consoleErrors = keep }
  const tf = `${raw}/${d}/${s.text}`
  screens.push({ ...s, dir: d, proto: s.prototype, text: fs.existsSync(tf) ? fs.readFileSync(tf, "utf8") : "", textFile: `${d}/${s.text}` })
}
const ref = (s) => `${s.textFile.replace(/^.*\//, "").slice(0, 44)} [${s.dir}]`
const esc = (x) => String(x).replace(/\|/g, "\\|").replace(/\n/g, " ")
const md = []
const P = (...a) => md.push(a.join(""))
const table = (head, rows) => { P("| ", head.join(" | "), " |"); P("|", head.map(() => "---").join("|"), "|"); for (const r of rows) P("| ", r.map(esc).join(" | "), " |"); P("") }
const lines = (s) => s.text.split("\n").map((l) => l.trim()).filter(Boolean)
const protoOf = (s) => s.proto + (s.proto === "A" ? (s.width <= 600 ? " phone" : " desktop") : s.proto === "B" ? (s.width === 375 ? " phone" : " desktop") : ` ${s.role.split(" ")[0]} ${s.width}`)

P("# Audit evidence, Dec 3 2026\n")
P("Captured from Storybook on :6009 (build of `origin/review-prototypes`). Facts only. Raw images, text and measurements are in `raw/<group>/` (`screens.json` per group); contact sheets in `sheets/`.\n")
const byGroup = {}
for (const s of screens) byGroup[s.dir] = (byGroup[s.dir] ?? 0) + 1
P("## Notes and limits\n")
P("- A is walked through `admin-walkthrough-clickable--laptop&walkDevice=embedded` (the app without the story's Who-are-you strip), as Ryan the office, at 1440x900 and 375x812. Screens are full-page screenshots; on phone the fixed bottom tab bar therefore appears mid-image where the page is taller than the viewport.")
P("- A phone: the tab bar is My day, Schedule, Customers, Jobs, More; 'My day' opens the field app, so phone Home is not the desktop Home. A phone could not reach, with the harness: the Customers and Jobs Status filter dialogs and the done-visit block (listed as `failed` in A-phone/screens.json); the customer-record primary button on phone timed out (4 s).")
P("- A desktop: records opened were Andrea Dalton and Dale Whitaker (customers), Rosa Delgado (request), Q-2026-0007 (quote), Sprinkler repair and Season Pass TH-2026-0021 (jobs), INV-2026-0003 (invoice). A record's primary action is the first non-More button of its footer; destructive dialogs were not confirmed.")
P("- B is `customer-walkthrough-clickable--walkthrough` via a copy of `scripts/customer-press-through.mjs` (all 15 steps, situations and zero states). C is `admin-tech-view-app--home` (Ryan, admin role) and `--bar-for-a-tech` (tech role: the Aaron Lee row's person) via a copy of `scripts/field-press-through.mjs`; at 320 and 375 the page, at 1440 the app inside its frame.")
P("- Measurements run in the page after a 450 ms settle. `overflowX` counts elements whose content spills (scrollWidth > clientWidth with visible overflow) or whose box passes the viewport edge outside a scroll container; `smallTargets` is phone widths only. `unnamed` means no text, aria-label, title, label or placeholder.")
P("- Dead-control pass: each control is pressed in a fresh visit of its screen; 'changed nothing' means no change to the page text, URL, dialog or menu count, or any aria/state attribute or input value within 1 s, and no new window. 'DOM-only change' (node count changed only) is listed separately. Cap 400 controls per prototype: A stopped after the first screens in walk order (A desktop reached Settings, Schedule Day; A phone reached the Schedule views); B covered the 15 rail steps then the zero states (phone and desktop each to the cap or the end); C covered every tab and sheet. Story-shell controls (Start over, Phone/Desktop) and external/tel/map links are excluded.")
P("- Section 4c is a text heuristic (amounts on the lines above a Total line); a DIFFERS there needs a look at the image, it is not a verdict.\n")
P("## Screens captured\n")
table(["group", "screens"], Object.entries(byGroup))

// ---------- 1 people
P("## 1. People\n")
const STOP = new Set("Sprinkler Repair Season Pass Spring Turn Fall Blowout Mid Inspection Water Efficiency Drip Christmas Lights Valve Replacement Rachio Smart Controller New Job Quote Quotes Jobs Invoice Invoices Customer Customers Request Requests Home Schedule Reports Settings Messages Search Today Tomorrow Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Mon Tue Wed Thu Fri Sat Sun Jan Feb Mar Apr Jun Jul Aug Sep Oct Nov Dec Notes History Photos Billing Contact Property Consent Add Edit Open Send Mark Done Paid Unpaid Past Due Sent Draft Approved Declined Replaced Archived Status Total Visit Visits Line Lines Payment Payments Reminders Details Account Sign Out Trailhead Lawn Irrigation Front Range Colorado Reply STOP Call Text Directions Cancel Save Close Back Next Continue Book Online Check Cash Venmo Card Refund More Customer Your Our The Not Need Last Day First Early Late Mid Recommended Pick Another Change Move Undo Show Hide Clear Filter Columns Export Start Over Who Prototype Desktop Phone Ryan Aaron Hannah Tech Two Erie Longmont Louisville Lafayette Firestone Broomfield Boulder Briggs Main Aspen Pine Oak Elm Birch Cedar Willow Laurel Shadow Park Rose Way Street Drive Lane Court Coal Creek Cherry Ave Cottonwood Cir Weld County Toggle Sidebar From Blvd Dr Ct Ln Rd Pl Skip Content Needs Action Sent Reminded Updated Received Season Reserved Fall Spring Larger Invoice Free Home Visit Mark Next Pause Resume Remind Archive Archived Reply Waiting Customer Past What Texted Created Added Replied Opened Dismiss Open Larger Note Quoted Approved Request Photo Photos Mon Check Delivery Charge Record Receipt Reference".split(" "))
const FIRST_SEEN = new Map()
const NAME = /\b([A-Z][a-z]{2,}) ([A-Z][a-z]{2,})\b/g
const nameHits = new Map() // full -> {n, screens:Set, protos:Set}
for (const s of screens) for (const l of lines(s)) for (const m of l.matchAll(NAME)) {
  if (STOP.has(m[1]) || STOP.has(m[2])) continue
  const k = m[0]
  const e = nameHits.get(k) ?? { n: 0, screens: new Set(), protos: new Set(), refs: [] }
  e.n++; e.screens.add(s.textFile); e.protos.add(s.proto); if (e.refs.length < 2) e.refs.push(ref(s))
  nameHits.set(k, e)
}
const byFirst = new Map()
for (const [k, e] of nameHits) { const f = k.split(" ")[0]; byFirst.set(f, [...(byFirst.get(f) ?? []), [k, e]]) }
const staffNames = ["Ryan Garner", "Aaron Lee", "Tech Two", "Hannah Garner", "Hannahn.garner", "Second truck"]
P("### 1a. Every two-word capitalised name seen (stoplist removes service, month, UI and street words; candidate list, not guaranteed people)\n")
table(["name", "mentions", "screens", "prototypes", "example screens"], [...nameHits].sort((a, b) => b[1].screens.size - a[1].screens.size).filter(([, e]) => e.screens.size >= 1).slice(0, 160).map(([k, e]) => [k, e.n, e.screens.size, [...e.protos].join(","), e.refs.join("; ")]))
P("### 1b. Same first name with more than one surname (possible same role under different names)\n")
table(["first name", "full names", "prototypes per name"], [...byFirst].filter(([, v]) => v.length > 1).map(([f, v]) => [f, v.map(([k]) => k).join(" / "), v.map(([k, e]) => `${k}: ${[...e.protos].join(",")}`).join("; ")]))
P("### 1c. Staff names: prototypes and screens\n")
table(["staff name", "A", "B", "C", "example"], ["Ryan Garner", "Ryan", "Aaron Lee", "Aaron", "Tech Two", "Second truck", "Hannah Garner", "Hannah", "Hannahn.garner"].map((n) => { const c = (p) => screens.filter((s) => s.proto === p && s.text.includes(n)).length; const ex = screens.find((s) => s.text.includes(n)); return [n, c("A"), c("B"), c("C"), ex ? ref(ex) : ""] }))
// customer -> addresses/zones/phones per screen
const ADDR = /\b(\d{1,5} [A-Z][a-z]+(?: [A-Z][a-z]+)? (?:St|Ln|Dr|Ct|Way|Ave|Rd|Blvd|Pl))\b/g
const customerNames = [...nameHits].filter(([k, e]) => e.screens.size >= 2 && !staffNames.includes(k)).map(([k]) => k)
const facts = new Map()
for (const s of screens) for (const n of customerNames) {
  if (!s.text.includes(n)) continue
  const f = facts.get(n) ?? { addr: new Map(), zones: new Map(), phone: new Map() }
  const t = s.text
  for (const a of new Set([...t.matchAll(ADDR)].map((m) => m[1]))) f.addr.set(a, (f.addr.get(a) ?? 0) + 1)
  for (const z of new Set([...t.matchAll(/\b(\d{1,2}) zones?\b/gi)].map((m) => m[1]))) f.zones.set(z, (f.zones.get(z) ?? 0) + 1)
  for (const p of new Set([...t.matchAll(/\(?\b(\d{3})\)?[ -.](\d{3})[ -.](\d{4})\b/g)].map((m) => `(${m[1]}) ${m[2]}-${m[3]}`))) f.phone.set(p, (f.phone.get(p) ?? 0) + 1)
  facts.set(n, f)
}
P("### 1d. Per customer name, every address, zone count and phone number on any screen that names them (screens are whole pages, so other people's addresses on the same screen also appear: treat as co-occurrence, with counts)\n")
table(["customer", "addresses (screens)", "zone counts (screens)", "phones (screens)"], [...facts].filter(([, f]) => f.addr.size + f.zones.size + f.phone.size).sort().map(([n, f]) => [n, [...f.addr].map(([a, c]) => `${a} (${c})`).join("; "), [...f.zones].map(([a, c]) => `${a} (${c})`).join("; "), [...f.phone].map(([a, c]) => `${a} (${c})`).join("; ")]).slice(0, 120))

// ---------- 2 time words
P("## 2. Time ranges and stale time words\n")
const RANGES = [/\b\d{1,2}(:\d\d)? ?(am|pm)? ?(to|–|-) ?\d{1,2}(:\d\d)? ?(am|pm)\b/gi, /\bbetween \d{1,2}(:\d\d)? ?(am|pm)? and \d{1,2}(:\d\d)? ?(am|pm)?\b/gi]
const customerFacing = (l) => /^Trailhead:|Reply STOP|Your |We'll text|we'll text|Hi [A-Z]|Dear /.test(l)
const rangeRows = []
for (const s of screens) for (const l of lines(s)) for (const r of RANGES) { r.lastIndex = 0; const m = l.match(r); if (m) rangeRows.push([s.proto === "B" ? "customer screen" : customerFacing(l) ? "staff screen, customer-facing text" : "staff screen", protoOf(s), m[0], l.slice(0, 110), ref(s)]) }
P(`Total range hits: ${rangeRows.length}. By kind: ${["customer screen", "staff screen, customer-facing text", "staff screen"].map((k) => `${k} ${rangeRows.filter((r) => r[0] === k).length}`).join("; ")}.\n`)
table(["kind", "prototype", "match", "line", "file"], rangeRows.slice(0, 250))
if (rangeRows.length > 250) P(`(first 250 of ${rangeRows.length})\n`)
const WORDS = [["window", /\bwindow\b/i], ["We'll text you the time", /text you the time/i], ["tell you the day. (no 'and time')", /tell you the day\./i], ["Any time", /any time/i], ["between N and N", /between \d/i], ["Time window", /time window/i]]
table(["phrase", "A screens", "B screens", "C screens", "examples"], WORDS.map(([n, r]) => { const hit = screens.filter((s) => r.test(s.text)); const c = (p) => hit.filter((s) => s.proto === p).length; return [n, c("A"), c("B"), c("C"), hit.slice(0, 3).map((s) => { const l = lines(s).find((x) => r.test(x)); return `"${(l ?? "").slice(0, 70)}" ${ref(s)}` }).join(" || ")] }))

// ---------- 3 state words
P("## 3. State words (screens containing the word, total occurrences)\n")
const PAIRS = [
  ["Done", /\bDone\b/g], ["Complete / Completed", /\bComplete(d)?\b/g],
  ["Late", /\bLate\b/g], ["Past its window", /Past its window/gi], ["Past due", /Past due/gi], ["Overdue", /Overdue/gi],
  ["Unpaid", /Unpaid/gi], ["Owed", /\bOwed\b/gi],
  ["Canceled", /Canceled/g], ["Cancelled", /Cancelled/g],
  ["stop / stops", /\bstops?\b/gi], ["visit / visits", /\bvisits?\b/gi],
  ["Bill / Billing / bill", /\bBill(ing|ed)?\b/gi], ["Invoice", /\bInvoices?\b/gi],
  ["truck", /\btrucks?\b/gi], ["trip", /\btrips?\b/gi],
  ["request", /\brequests?\b/gi], ["job", /\bjobs?\b/gi], ["Scheduled", /\bScheduled\b/g], ["Unscheduled", /\bUnscheduled\b/g], ["Active", /\bActive\b/g], ["Skipped", /\bSkipped\b/g], ["Paid", /\bPaid\b/g],
]
const protosList = ["A desktop", "A phone", "B", "C"]
const grp = (s) => (s.proto === "A" ? (s.width <= 600 ? "A phone" : "A desktop") : s.proto)
const rows3 = []
for (const [n, r] of PAIRS) {
  const row = [n]
  for (const g of protosList) {
    const ss = screens.filter((s) => grp(s) === g)
    let screensN = 0, occ = 0, ex
    for (const s of ss) { const m = s.text.match(r); if (m) { screensN++; occ += m.length; ex ??= ref(s) } }
    row.push(`${screensN} screens / ${occ}${ex ? ` (e.g. ${ex})` : ""}`)
  }
  rows3.push(row)
}
table(["word", ...protosList], rows3)
P("Words that should not be on customer screens (B), with lines:\n")
const bad = []
for (const s of screens.filter((x) => x.proto === "B")) for (const l of lines(s)) for (const [n, r] of [["request", /\brequests?\b/i], ["job", /\bjobs?\b/i], ["truck", /\btrucks?\b/i], ["trip", /\btrips?\b/i], ["Bill", /\bbill\b/i], ["Overdue", /overdue/i], ["Cancelled", /cancelled/i], ["Complete", /\bcomplete(d)?\b/i], ["stop", /\bstops?\b/i], ["window", /\bwindow\b/i]]) if (r.test(l)) bad.push([n, l.slice(0, 120), ref(s)])
table(["word", "line", "file"], bad.slice(0, 120)); if (bad.length > 120) P(`(first 120 of ${bad.length})\n`)

// ---------- 4 money
P("## 4. Money\n")
const base = { repair: [145, 99, 0], "turn-on": [145, 8, 10], inspection: [145, 8, 10], blowout: [95, 6, 10], rachio8: [350, 8, 0], rachio16: [420, 16, 0], "water efficiency": [145, 99, 0] }
const SVC = [["Spring turn-on|turn-on|turn on|startup", "turn-on"], ["Mid-season inspection|inspection", "inspection"], ["Fall blowout|blowout|winteriz", "blowout"], ["repair", "repair"], ["Season Pass|pass", "pass"], ["Rachio", "rachio"], ["Christmas|lights", "lights"], ["valve", "valve"], ["water efficiency|drip", "water efficiency"], ["install", "install"]]
const svcOf = (l) => { for (const [re, k] of SVC) if (new RegExp(re, "i").test(l)) return k }
const price = (kind, z) => (base[kind] ? base[kind][0] + Math.max(0, z - base[kind][1]) * base[kind][2] : undefined)
const moneyRows = [], flags = []
for (const s of screens) {
  const zset = [...new Set([...s.text.matchAll(/\b(\d{1,2}) zones?\b/gi)].map((m) => +m[1]))]
  for (const l of lines(s)) {
    const ms = [...l.matchAll(/\$\s?([\d,]+(?:\.\d\d)?)/g)]
    if (!ms.length) continue
    const sv = svcOf(l)
    for (const m of ms) {
      const v = Number(m[1].replace(/,/g, ""))
      let status = ""
      if (sv && base[sv] && v && !/larger|quote/i.test(l)) {
        const fits = base[sv][2] ? (v >= base[sv][0] && (v - base[sv][0]) % base[sv][2] === 0) : v === base[sv][0]
        if (!fits) status = `NOT derivable: ${sv} is ${base[sv][0]}${base[sv][2] ? ` +${base[sv][2]}/zone over ${base[sv][1]}` : ""}`
        else if (zset.length === 1 && price(sv, zset[0]) !== v) status = `zones ${zset[0]} on screen -> ${price(sv, zset[0])}, shown ${v}`
      }
      if (sv === "pass" && v && /\b(Season Pass|pass)\b/i.test(l) && v < 240 && v > 100 && !/per|each/i.test(l)) status = status || `pass total below turn-on+blowout minimum 240`
      moneyRows.push([protoOf(s), `$${m[1]}`, sv ?? "", l.slice(0, 100), zset.join(","), status, ref(s)])
      if (status) flags.push(moneyRows[moneyRows.length - 1])
    }
  }
}
P(`Catalogue read from \`src/lib/services.ts\`, \`src/lib/season-pass.ts\`, \`src/lib/rachio-data.ts\`: repair $145; turn-on $145 up to 8 zones, +$10 a zone; inspection $145 up to 8, +$10; blowout $95 up to 6, +$10; Rachio 8 zones $350, 16 zones $420; water efficiency $145; install, larger repair, lights quoted. Pass = turn-on + blowout (+ inspection add-on).\n`)
P(`Dollar amounts found: ${moneyRows.length}. Flagged against the catalogue: ${flags.length}.\n`)
P("### 4a. Flagged amounts\n")
table(["prototype", "amount", "service word", "line", "zones on screen", "flag", "file"], flags.slice(0, 200))
// distinct (service, amount) summary
const sum = new Map()
for (const r of moneyRows) { if (!r[2]) continue; const k = `${r[2]}|${r[1]}`; const e = sum.get(k) ?? { n: 0, protos: new Set(), ref: r[6], flag: r[5] }; e.n++; e.protos.add(r[0]); sum.set(k, e) }
P("### 4b. Every distinct service and amount on a line together\n")
table(["service word", "amount", "lines", "prototypes", "flag", "example"], [...sum].sort().map(([k, e]) => [...k.split("|"), e.n, [...e.protos].join(", "), e.flag, e.ref]))
// totals vs rows
P("### 4c. Totals against the rows on the same screen (heuristic: the dollar amounts on the lines directly above a 'Total' line, back to the previous heading/blank, summed)\n")
const tot = []
for (const s of screens) {
  const L = s.text.split("\n").map((l) => l.trim())
  for (let i = 0; i < L.length; i++) {
    const m = L[i].match(/^(Total|Invoice total|Season total|Amount due|Balance)\b[^$]*\$\s?([\d,]+(?:\.\d\d)?)/i) || (/^(Total|Invoice total|Season total|Amount due|Balance)$/i.test(L[i]) && L[i + 1]?.match(/^\$\s?([\d,]+(?:\.\d\d)?)/) ? [0, L[i], null, L[i + 1].match(/\$\s?([\d,]+(?:\.\d\d)?)/)[1]] : null)
    if (!m) continue
    const totalV = Number((m[2] ?? m[3]).replace(/,/g, ""))
    const rows = []
    for (let j = i - 1; j >= 0 && j > i - 14; j--) { if (/^(Total|Subtotal|Tax)/i.test(L[j]) || /^[A-Z][A-Za-z ]+$/.test(L[j]) && /^(Lines|Payments|Billing|Items)$/i.test(L[j])) break; const a = L[j].match(/^\$\s?([\d,]+(?:\.\d\d)?)$/); if (a) rows.push(Number(a[1].replace(/,/g, ""))); else { const b = L[j].match(/\$\s?([\d,]+(?:\.\d\d)?)\s*$/); if (b && !/paid|due|total/i.test(L[j])) rows.push(Number(b[1].replace(/,/g, ""))) } }
    const sumRows = rows.reduce((a, b) => a + b, 0)
    tot.push([protoOf(s), L[i].slice(0, 60) + (m[3] ? ` ${L[i + 1]}` : ""), totalV, rows.reverse().join(" + ") || "(none above)", sumRows || "", rows.length ? (sumRows === totalV ? "match" : "DIFFERS") : "no rows found", ref(s)])
  }
}
table(["prototype", "total line", "total", "rows above", "sum", "result", "file"], tot.slice(0, 150))
// Home strip
P("### 4d. Home money strips (Today / Done / Ahead / Unpaid) as shown\n")
const strips = []
for (const s of screens) { const t = s.text; const m = t.match(/Today[\s\S]{0,40}\$[\d,]+[\s\S]{0,200}?Unpaid[\s\S]{0,30}\$[\d,]+/i); if (m && /Ahead/.test(m[0])) strips.push([protoOf(s), m[0].replace(/\s+/g, " ").slice(0, 160), ref(s)]) }
table(["prototype", "strip text", "file"], strips.slice(0, 40))

// ---------- 5 dates
P("## 5. Dates\n")
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }
const WD = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 }
const DATE = /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})\b/g
const dateRows = [], mism = []
for (const s of screens) for (const l of lines(s)) for (const m of l.matchAll(DATE)) {
  const wd = WD[m[1].toLowerCase()], mo = MONTHS[m[2].toLowerCase()], d = +m[3]
  const years = [2025, 2026, 2027, 2028].filter((y) => new Date(Date.UTC(y, mo, d)).getUTCDay() === wd)
  const ok = years.filter((y) => y === 2026 || y === 2027)
  const row = [protoOf(s), m[0], years.join("/") || "none", ok.length ? "" : "WEEKDAY MISMATCH for 2026 and 2027", l.slice(0, 100), ref(s)]
  dateRows.push(row)
  if (!ok.length) mism.push(row)
}
P(`Weekday+date strings found: ${dateRows.length}. Matching neither 2026 nor 2027: ${mism.length}.\n`)
P("### 5a. Weekday/date mismatches\n"); table(["prototype", "date", "years where that weekday matches", "flag", "line", "file"], mism.slice(0, 100))
const distinct = new Map()
for (const r of dateRows) { const k = `${r[0]}|${r[1]}|${r[2]}`; distinct.set(k, (distinct.get(k) ?? 0) + 1) }
P("### 5b. Every distinct weekday+date string, per prototype, with the year(s) it is valid in\n"); table(["prototype", "date", "valid years", "count"], [...distinct].sort().map(([k, c]) => [...k.split("|"), c]).slice(0, 300))
P("### 5c. Stated 'today' and similar anchors\n")
const anchors = []
for (const s of screens) for (const l of lines(s)) if (/\btoday\b/i.test(l) && l.length < 110) anchors.push([protoOf(s), l, ref(s)])
const seenA = new Set(); table(["prototype", "line", "file"], anchors.filter((a) => { const k = a[0] + a[1]; if (seenA.has(k)) return false; seenA.add(k); return true }).slice(0, 80))
P("### 5d. Blowout dated outside Sep to Nov; turn-on dated outside Apr 15 to May 31; invoice 'due' before 'sent'\n")
const seasonal = []
for (const s of screens) for (const l of lines(s)) {
  const dm = [...l.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{1,2})\b/g)]
  if (/blowout|winteriz/i.test(l)) for (const m of dm) { const mo = MONTHS[m[1].toLowerCase()]; if (mo < 8 || mo > 10) seasonal.push([protoOf(s), "blowout", m[0], l.slice(0, 100), ref(s)]) }
  if (/turn-on|turn on/i.test(l)) for (const m of dm) { const mo = MONTHS[m[1].toLowerCase()], d = +m[2]; if (mo < 3 || mo > 4 || (mo === 3 && d < 15)) seasonal.push([protoOf(s), "turn-on", m[0], l.slice(0, 100), ref(s)]) }
  const sent = l.match(/sent (?:on )?((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2})/i), due = l.match(/due (?:on |since )?((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2})/i)
  if (sent && due) { const f = (x) => MONTHS[x.slice(0, 3).toLowerCase()] * 100 + +x.match(/\d+/)[0]; if (f(due[1]) < f(sent[1])) seasonal.push([protoOf(s), "due before sent", `${sent[1]} / ${due[1]}`, l.slice(0, 100), ref(s)]) }
}
table(["prototype", "check", "date", "line", "file"], seasonal.slice(0, 120)); if (seasonal.length > 120) P(`(first 120 of ${seasonal.length})\n`)
P("Past dates shown as upcoming cannot be decided from text alone: compare 5c's 'today' with 5b by hand, per prototype.\n")

// ---------- 6 nav
P("## 6. Navigation labels\n")
const navRows = []
const firstA = screens.find((s) => s.dir === "A-desktop")
if (firstA) { const L = lines(firstA); const i = L.indexOf("Lawn & Irrigation"), j = L.indexOf("Toggle Sidebar"); navRows.push(["A desktop sidebar order", L.slice(i + 1, j).filter((x) => !/^\d+$/.test(x) && !/^HG$|^Hannah$/.test(x)).join(" > ")]) }
for (const f of dirs.filter((d) => d.startsWith("A-"))) { const f0 = fs.existsSync(`${raw}/${f}/nav.json`) ? JSON.parse(fs.readFileSync(`${raw}/${f}/nav.json`)) : null; if (f0) navRows.push([`${f} nav (DOM)`, JSON.stringify(f0)]) }
for (const f of dirs.filter((d) => d.startsWith("C-"))) { const f0 = fs.existsSync(`${raw}/${f}/nav.json`) ? JSON.parse(fs.readFileSync(`${raw}/${f}/nav.json`)) : null; if (f0) navRows.push([`${f} tab bar (DOM)`, JSON.stringify(f0)]) }
table(["where", "labels in order"], navRows)
P("Title shown after each nav click (A, first line after the story shell's 'Start over'):\n")
const titles = []
for (const s of screens.filter((x) => x.dir.startsWith("A-") && /^nav /.test(x.step))) { const L = lines(s); const k = L.includes("Toggle Sidebar") ? L.indexOf("Toggle Sidebar") : L.indexOf("Start over"); titles.push([protoOf(s), s.step.replace("nav ", ""), (L[k + 1] ?? "").slice(0, 60), L[k + 1] === s.step.replace("nav ", "") ? "same" : "DIFFERENT"]) }
table(["prototype", "nav label clicked", "title shown", "same?"], titles)
P("Record pages: the first lines of the page (back/crumb labels and title) after opening from a list:\n")
const crumbs = []
for (const s of screens.filter((x) => x.dir.startsWith("A-") && /^record /.test(x.step) && !/>/.test(x.step))) { const L = lines(s); const k = L.includes("Toggle Sidebar") ? L.indexOf("Toggle Sidebar") : L.indexOf("Start over"); crumbs.push([protoOf(s), s.step, L.slice(k + 1, k + 9).join(" | ").slice(0, 200), ref(s)]) }
table(["prototype", "opened", "first lines", "file"], crumbs)

// ---------- 8 measurements
P("## 8. Measurements per prototype (from Part 1)\n")
const m = (s, k) => s.counts?.[k] ?? 0
const protoGroups = ["A desktop", "A phone", "B phone", "B desktop", "C ryan 375", "C tech 375", "C ryan 320", "C tech 320", "C ryan 1440", "C tech 1440"]
const keyOf = (s) => (s.proto === "A" ? (s.width <= 600 ? "A phone" : "A desktop") : s.proto === "B" ? (s.width === 375 ? "B phone" : "B desktop") : `C ${s.role.startsWith("Ryan") ? "ryan" : "tech"} ${s.width}`)
table(["group", "screens", "overflowX (elements)", "screens with overflowX", "clipped", "small targets (<44)", "unnamed", "console/network errors", "empty headings", "duplicate consecutive headings"], protoGroups.map((g) => { const ss = screens.filter((s) => keyOf(s) === g); const sum = (k) => ss.reduce((a, s) => a + m(s, k), 0); return [g, ss.length, sum("overflowX"), ss.filter((s) => m(s, "overflowX")).length, sum("clipped"), sum("smallTargets"), sum("unnamed"), ss.reduce((a, s) => a + (s.consoleErrors?.length ?? 0), 0), ss.reduce((a, s) => a + (s.emptyHeadings?.length ?? 0), 0), ss.reduce((a, s) => a + (s.dupHeadings?.length ?? 0), 0)] }))
const worst = (k, label, fmt) => {
  P(`### 8. Worst 20 screens by ${label}\n`)
  const ss = screens.filter((s) => m(s, k)).sort((a, b) => m(b, k) - m(a, k)).slice(0, 20)
  table(["group", "step", "count", "first examples", "file"], ss.map((s) => [keyOf(s), s.step.slice(0, 50), m(s, k), (s[k] ?? []).slice(0, 3).map(fmt).join(" ; ").slice(0, 220), s.image]))
}
worst("overflowX", "overflow", (o) => `${o.kind} ${o.sel} "${o.text}"`)
worst("clipped", "ellipsis-clipped text", (o) => `${o.sel} "${o.text}"`)
worst("smallTargets", "targets under 44x44 (phone widths)", (o) => `${o.name} ${o.w}x${o.h}`)
worst("unnamed", "controls with no accessible name", (o) => `${o.sel} ${o.outer.slice(0, 70)}`)
P(`(${noiseN} aborted module or index.json fetches caused by the harness reloading the story were dropped from the error counts; the Storybook dev server's own 404 for vite-inject-mocker-entry.js is also excluded.)\n`)
P("### 8. Screens with console or network errors\n")
table(["group", "step", "errors", "file"], screens.filter((s) => s.consoleErrors?.length).slice(0, 40).map((s) => [keyOf(s), s.step.slice(0, 50), s.consoleErrors.slice(0, 2).join(" ; ").slice(0, 200), s.image]))

// ---------- 7 dead (written by dead scripts)
P("## 7. Controls that do nothing\n")
for (const d of dirs) {
  const f = `${raw}/${d}/dead.json`
  if (!fs.existsSync(f)) continue
  const j = JSON.parse(fs.readFileSync(f))
  P(`### ${d}: ${j.tested} controls pressed (cap ${j.cap}); ${j.dead.length} changed nothing within 1 s; ${j.all.filter((a) => a.result === "external/excluded").length} external/tel/mailto/map/story-shell controls excluded; ${j.all.filter((a) => a.result === "not clickable").length} not clickable\n`)
  table(["screen", "control", "tag", "href"], j.dead.map((x) => [x.screen, x.name || "(no text)", x.tag, x.href]))
  const dom = j.all.filter((a) => a.result === "DOM-only change")
  if (dom.length) { P(`${dom.length} controls changed only the number of DOM nodes (no text, URL, dialog or state attribute change); listed for completeness:\n`); table(["screen", "control", "tag"], dom.map((x) => [x.screen, x.name || "(no text)", x.tag])) }
}
fs.writeFileSync(`${OUT}/README.md`, md.join("\n"))
console.log("README written", md.length, "lines")
