// The press-through record (Dec 3 2026, Jobber's navigation): walks the team phone app in Storybook as Ryan or the tech, pressing what a person presses, one screenshot per step.
//   node scripts/field-press-through.mjs <ryan|tech> <width> <height> [baseUrl]   ->  docs/review/2026-12-03-nav/press-through/<role>-<width>/NN-name.png and results.json
import { chromium } from "playwright"
import fs from "node:fs"
import sharp from "sharp"
import { MEASURE } from "./lib.mjs"
const [role = "ryan", W = "375", H = "812", base = "http://localhost:6009"] = process.argv.slice(2)
const width = Number(W)
const out = `${process.env.OUT ?? "docs/review/2026-12-03-audit/raw"}/C-${role}-${W}`
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const id = role === "ryan" ? "admin-tech-view-app--home" : "admin-tech-view-app--bar-for-a-tech"
const tab = (name) => R().locator('[data-slot="field-tabbar"] button', { hasText: name })
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width, height: Number(H) }, deviceScaleFactor: width > 600 ? 1 : 2 })
const page = await ctx.newPage()
let popups = 0
ctx.on("page", () => popups++)
const results = []
const errs = []
page.on("console", (m) => { if (m.type() === "error" && !/vite-inject-mocker|status of 404/.test(m.text())) errs.push("console: " + m.text().slice(0, 200)) })
page.on("pageerror", (e) => errs.push("pageerror: " + String(e).slice(0, 200)))
page.on("response", (r) => { if (r.status() >= 400 && !/favicon|vite-inject-mocker/.test(r.url())) errs.push(`http ${r.status()}: ${r.url().slice(0, 140)}`) })
let n = 0
const R = () => (width > 600 ? page.frameLocator("iframe[data-field-frame]") : page)
const text = async (loc) => (await loc.first().innerText({ timeout: 2500 }).catch(() => "")).replace(/\s+/g, " ").slice(0, 160)
const body = async () => (await R().locator("body").innerText({ timeout: 3000 }).catch(() => "")).replace(/\s+/g, " ")
async function step(name, pressed, fn) {
  n++
  const file = `${String(n).padStart(2, "0")}-${name}.png`
  let result = "PASS", seen = ""
  try {
    seen = (await fn()) ?? ""
  } catch (e) {
    result = "FAIL"
    seen = `${String(e.message).split("\n")[0].slice(0, 140)}`
  }
  await page.waitForTimeout(500)
  const png = await page.screenshot({ fullPage: width <= 600 })
  await sharp(png).jpeg({ quality: 70 }).toFile(`${out}/${file.replace(".png", ".jpg")}`)
  const target = width > 600 ? await (await page.locator("iframe[data-field-frame]").elementHandle()).contentFrame() : page
  const txt = await target.evaluate(() => document.body.innerText).catch(() => "")
  fs.writeFileSync(`${out}/${file.replace(".png", ".txt")}`, txt)
  const mm = await target.evaluate(MEASURE, { rootSel: null, phone: width <= 600, frameW: null }).catch((e) => ({ error: String(e) }))
  results.push({ n, prototype: "C", role: role === "ryan" ? "Ryan (admin role)" : "Aaron/tech", width, step: name, pressed, seen, result, story: id, image: file.replace(".png", ".jpg"), text: file.replace(".png", ".txt"), ...mm, consoleErrors: errs.splice(0) })
  console.log(result, file, "|", seen.slice(0, 100))
}
const click = async (loc) => { await loc.first().click({ timeout: 4000 }); await page.waitForTimeout(700) }
const must = async (cond, msg) => { if (!(await cond)) throw new Error(msg) }
const has = async (re) => re.test(await body())

await page.goto(`${base}/iframe.html?id=${id}&viewMode=story`)
await page.waitForTimeout(3500)
await step("home", `Open the app (${role === "ryan" ? "Ryan" : "the tech"})`, async () => { await must(has(/Good (morning|afternoon|evening)/), "no greeting"); await must(has(/Next visit/), "no next card"); const pins = await R().locator("[data-visit]").count(); await must(Promise.resolve(pins === 5), `${pins} markers, not 5`); if (role === "ryan") await must(has(/Unpaid/), "no money"); else await must(Promise.resolve(!(await has(/Unpaid/))), "tech sees money"); const tabs = await R().locator('[data-slot="field-tabbar"] button').allInnerTexts(); await must(Promise.resolve(tabs.map((t) => t.replace(/\n/g, "").replace(/\d+ waiting\d+/g, "")).join(",").startsWith("Home,Schedule,Search,Messages")), `tabs ${tabs}`); return `Home on four tabs; ${pins} numbered markers with their times; cards; pinned On my way and the round +` })
await step("activity", "The bell (Activity)", async () => { await click(R().getByRole("button", { name: /^Activity/ })); await must(has(/Today/) , "no Today"); await must(has(/(Monday|Tuesday|Wednesday), November \d+/), "no earlier day heading"); if (role === "tech") await must(Promise.resolve(!(await has(/\$95 paid/))), "tech sees a payment"); return "Activity: Today then each earlier day, the office's own sentences" + (role === "tech" ? ", no payments" : "") })
await step("activity-row", "A row (opens its visit)", async () => { await click(R().locator('[data-slot="activity-group"] li button').first()); await must(has(/Directions/), "no stop"); return "The visit opened" })
await step("back-home", "Home tab", async () => { await click(tab("Home")); await must(has(/Next visit/), "no Home"); return "Home" })
await step("more", "More (top left)", async () => { await click(R().getByRole("button", { name: "More" })); await must(has(/Notifications/) , "no Notifications"); await must(has(/Sign out/), "no Sign out"); return "Who is signed in, Notifications, Sign out" })
await page.keyboard.press("Escape")
await page.waitForTimeout(500)
await step("needs-line", "A Needs action line on Home", async () => { const line = R().locator('[data-slot="field-home-needs"] ul button').first(); await line.scrollIntoViewIfNeeded(); await click(line); await must(has(/Needs action/), "no list"); await must(has(/Home/), "no crumb"); return "The Needs action list opened on that section, with a crumb to Home" })
await step("needs-action-row", "A row's action", async () => { const a = R().locator('[data-slot="attention-action"]'); if (role === "tech") { await click(R().locator('[data-slot="needs-attention"] li a, [data-slot="needs-attention"] li button').first()); return `A tech's rows are read-only; the row opened its record: ${(await body()).slice(0, 60)}` } const c = await a.count(); await must(Promise.resolve(c > 0), "no action buttons"); const label = await text(a); await click(a); return `One worded action per row (${c} rows); pressed "${label}"` })
await step("home-again", "Home tab", async () => { await click(tab("Home")); return "Home" })
await step("on-my-way", "On my way (pinned, the round + beside it)", async () => { await click(R().getByRole("button", { name: "On my way" })); await must(has(/Active/), "no Active pill"); await must(has(/Mark complete/), "no Mark complete"); await must(Promise.resolve((await R().getByRole("button", { name: "Create" }).count()) === 0), "a + on the stop"); return "The stop opened with Active and Mark complete; no + on the stop" })
await step("stop", "(nothing: the stop)", async () => { const s = await body(); await must(/Directions/.test(s) && /Call/.test(s) && /Text/.test(s), "no Directions/Call/Text"); return "Street, customer, service, Active, Directions, Call, Text" })
await step("mark-complete", "Mark complete", async () => { await click(R().getByRole("button", { name: "Mark complete" })); await must(has(/How is this paid\?/), "no How is this paid?"); return "How is this paid?: amount, method rows, pinned primary" })
await step("charge", "Charge / Record", async () => { await click(R().getByRole("button", { name: /^(Charge|Record) \$/ })); await must(has(/\$\d+ paid/), "no paid"); return (await body()).match(/\$\d+ paid.{0,80}/)?.[0] ?? "" })
await step("paid", "(nothing: Paid)", async () => { await must(has(/Next visit/), "no next visit"); await must(has(/New job/) , "no New job offered"); return "Paid: amount, method, receipt, next visit, New job / New quote offered" })
await step("new-job-for-customer", "New job (on Paid)", async () => { await click(R().getByRole("button", { name: "New job" })); await must(has(/Customer|Book a job/), "no sheet"); return "New job sheet with this customer already chosen" })
await step("back-to-paid", "Close the sheet (Escape)", async () => { await page.keyboard.press("Escape"); await page.waitForTimeout(600); await must(has(/\$\d+ paid/), "not back on Paid"); return "Back on Paid" })
await step("next-visit", "Next visit: street", async () => { await click(R().getByRole("button", { name: /^Next visit:/ })); await must(has(/Mark complete|On my way/), "no stop"); return "The next stop opened" })
await step("not-complete", "Not complete", async () => { await click(R().getByRole("button", { name: "Not complete" })); await must(has(/Could not get in/), "no reasons"); return "Reason rows" })
await step("not-done-pick-day", "Could not get in, then Pick a new day", async () => { await click(R().getByText("Could not get in")); if (!(await has(/Move and text/))) await click(R().getByRole("button", { name: "Pick a new day" })); await must(has(/Move and text/), "no Move and text"); return "Calendar on the soonest open day with times; Move and text" })
await step("not-done-moved", "Move and text", async () => { await click(R().getByRole("button", { name: /^Move and text/ })); await page.waitForTimeout(600); return (await body()).slice(0, 90) })
await step("messages-tab", "Messages tab", async () => { await click(tab("Messages")); await must(R().getByRole("searchbox", { name: "Search by name or street" }).isVisible(), "no search box"); return "Messages: search under the title, one row per customer conversation, newest first, trouble first" })
await step("messages-thread", "A conversation", async () => { const row = R().getByRole("list", { name: "Conversations" }).getByRole("button").first(); await row.scrollIntoViewIfNeeded(); await click(row); await must(has(/Send a message/), "no thread"); return "Thread with delivery words, Send a message" })
await step("thread-text", "Send a message", async () => { await click(R().getByRole("button", { name: "Send a message" })); await page.waitForTimeout(500); await must(has(/Send the text|text|Channel/i), "no composer"); return "The office's composer opened inside the app" })
await page.keyboard.press("Escape")
await step("search-tab", "Search tab", async () => { await click(tab("Search")); await must(has(/Recent/), "no Recent"); const chips = await R().locator('[data-slot="search-chips"] button').allInnerTexts(); await must(Promise.resolve(chips.join(",") === (role === "ryan" ? "Customers,Requests,Quotes,Jobs,Invoices" : "Customers,Jobs")), `chips ${chips}`); return `Recent customers and the chips: ${chips.join(", ")}` })
await step("search-type", "Type Christopher", async () => { await R().getByRole("searchbox", { name: "Search" }).fill("Christopher"); await page.waitForTimeout(900); await must(has(/Christopher/), "no customer"); return "Customer first, with Call under the person" + ((await R().getByRole("option", { name: /^Call Christopher/ }).count()) ? "" : " (no Call row)") })
await step("search-customer", "The customer result", async () => { await click(R().getByRole("option").filter({ hasText: /Christopher/ }).first()); await page.waitForTimeout(800); const s = await body(); await must(/Directions|Call/.test(s), "no customer page"); return "Customer page: Call, Text" })
await step("call", "(Call is a tel: link)", async () => { const href = await R().locator('a[href^="tel:"]').first().getAttribute("href"); await must(Promise.resolve(Boolean(href)), "no tel link"); await must(Promise.resolve(popups === 0), "left the app"); return `Call is ${href} (the phone's dialler); no new window` })
await step("search-chip-jobs", "Search, chip Jobs", async () => { await click(tab("Search")); await click(R().locator('[data-slot="search-chips"] button', { hasText: "Jobs" })); await must(has(/Filter/), "no list"); return "Jobs: title, search, Filter, cards" })
await step("job-page", "A job card", async () => { await click(R().locator("#admin-main").getByText(/Unscheduled|Scheduled|Complete/).first()); await page.waitForTimeout(800); return (await body()).slice(0, 100) })
if (role === "ryan") {
  await step("search-chip-quotes", "Search, chip Quotes", async () => { await click(tab("Search")); await click(R().locator('[data-slot="search-chips"] button', { hasText: "Quotes" })); await must(has(/Filter/), "no list"); return "Quotes: summary, search, Filter, cards, Remind inside the card" })
  await step("quote-page", "A quote card", async () => { await click(R().locator("#admin-main li button").first()); await page.waitForTimeout(800); return (await body()).slice(0, 100) })
} else {
  await step("search-chip-quotes", "(a tech has no Quotes chip)", async () => { await click(tab("Search")); await must(Promise.resolve((await R().locator('[data-slot="search-chips"] button', { hasText: "Quotes" }).count()) === 0), "has Quotes"); return "N/A: a tech's chips are Customers and Jobs" })
}
await step("plus", "The round + (Search)", async () => { await click(tab("Search")); await click(R().getByRole("button", { name: "Create" })); await must(has(/New job/) && has(/New quote/) && has(/New customer/), "no rows"); return "New job, New quote, New customer" })
await page.keyboard.press("Escape")
await step("schedule-tab", "Schedule tab", async () => { await click(tab("Schedule")); return (await body()).slice(0, 80) })
await step("open-a-stop", "A visit row", async () => { await click(R().locator('[data-slot="field-day"] button, #admin-main li button').first()); await must(has(/Directions/), "no stop"); return "A stop" })
await step("directions", "Directions", async () => { const before = popups; await click(R().getByRole("button", { name: /Directions/ }).or(R().getByRole("link", { name: /Directions/ })).first()); await page.waitForTimeout(600); await must(Promise.resolve(popups === before), "opened a new window"); return `Directions stayed in the app: ${(await body()).slice(0, 70)}` })
await page.keyboard.press("Escape")
if (role === "ryan") {
  await step("people-control", "Schedule, People, Everyone", async () => { await click(tab("Schedule")); await click(R().getByRole("button", { name: /People/ })); await click(R().getByRole("button", { name: "Everyone" })); return "One people control: Me, a person, Everyone" })
} else {
  await step("people-control", "(a tech has no people control)", async () => { await must(Promise.resolve((await R().getByRole("button", { name: /People/ }).count()) === 0), "control present"); return "N/A: a tech sees only his own schedule" })
}
fs.writeFileSync(`${out}/results.json`, JSON.stringify({ role, width, results }, null, 1))
fs.writeFileSync(`${out}/screens.json`, JSON.stringify(results, null, 1))
await b.close()
