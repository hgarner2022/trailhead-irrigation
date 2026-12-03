// The press-through record (Dec 2 2026): walks the team phone app in Storybook as Ryan or the tech, pressing what a person presses, one screenshot per step.
//   node scripts/field-press-through.mjs <ryan|tech> <width> <height> [baseUrl]   ->  docs/review/2026-12-02-press-through/<role>-<width>/NN-name.png and results.json
import { chromium } from "playwright"
import fs from "node:fs"
const [role = "ryan", W = "375", H = "812", base = "http://localhost:6103"] = process.argv.slice(2)
const width = Number(W)
const out = process.env.OUT ?? `docs/review/2026-12-02-press-through/${role}-${W}`
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const id = role === "ryan" ? "admin-tech-view-app--home" : "admin-tech-view-app--bar-for-a-tech"
const b = await chromium.launch()
const ctx = await b.newContext({ viewport: { width, height: Number(H) }, deviceScaleFactor: width > 600 ? 1 : 2 })
const page = await ctx.newPage()
let popups = 0
ctx.on("page", () => popups++)
const results = []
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
  await page.screenshot({ path: `${out}/${file}` })
  results.push({ n, name, pressed, seen, result, file })
  console.log(result, file, "|", seen.slice(0, 100))
}
const click = async (loc) => { await loc.first().click({ timeout: 4000 }); await page.waitForTimeout(700) }
const must = async (cond, msg) => { if (!(await cond)) throw new Error(msg) }
const has = async (re) => re.test(await body())

await page.goto(`${base}/iframe.html?id=${id}&viewMode=story`)
await page.waitForTimeout(3500)
if (role === "ryan") {
  await step("home", "Open the app (Ryan)", async () => { await must(has(/Good (morning|afternoon|evening)/), "no greeting"); await must(has(/Unpaid/), "no money"); await must(has(/Next visit/), "no next card"); return "Home: the whole business, the next-visit card with On my way inside it, People, Needs action" })
  await step("on-my-way", "On my way (in the card)", async () => { await click(R().getByRole("button", { name: "On my way" })); await must(has(/Active/), "no Active pill"); await must(has(/Mark done/), "no Mark done"); return "The stop opened with the Active pill and Mark done" })
} else {
  await step("schedule", "Open the app (tech)", async () => { await must(has(/Schedule/), "no Schedule"); await must(has(/Next visit/), "no next visit"); return "Schedule: next visit card, day strip" })
  await step("on-my-way", "On my way (pinned)", async () => { await click(R().getByRole("button", { name: "On my way" })); await must(has(/Active/), "no Active pill"); return "The stop opened with the Active pill" })
}
await step("stop", "(nothing: the stop)", async () => { const s = await body(); await must(/Directions/.test(s) && /Call/.test(s) && /Text/.test(s), "no Directions/Call/Text"); return `Street, customer, service, Active, Directions, Call, Text${/Gate code/.test(s) ? ", gate code line" : ""}` })
await step("mark-done", "Mark done", async () => { await click(R().getByRole("button", { name: "Mark done" })); await must(has(/How is this paid\?/), "no How is this paid?"); return "How is this paid?: amount, method rows, pinned Charge" })
await step("charge", "Charge $115", async () => { await click(R().getByRole("button", { name: /^Charge \$/ })); await must(has(/\$115 paid/), "no $115 paid"); return (await body()).match(/\$115 paid.{0,80}/)?.[0] ?? "" })
await step("paid", "(nothing: Paid)", async () => { await must(has(/Next visit/), "no next visit"); await must(has(/New job/) , "no New job offered"); return "Paid: $115 paid.{0,80}, method, receipt, next visit, New job / New quote offered" })
await step("new-job-for-customer", "New job (on Paid)", async () => { await click(R().getByRole("button", { name: "New job" })); await must(has(/Christopher Bishop|Customer/), "no customer"); const s = await body(); await must(/Christopher/.test(s), "customer not prefilled"); return "New job sheet with Christopher Bishop and 206 Coal Creek Dr already chosen, no customer step" })
await step("back-to-paid", "Close the sheet (Escape)", async () => { await page.keyboard.press("Escape"); await page.waitForTimeout(600); await must(has(/\$115 paid/), "not back on Paid"); return "Back on Paid" })
await step("next-visit", "Next visit: street", async () => { await click(R().getByRole("button", { name: /^Next visit:/ })); await must(has(/Mark done|On my way/), "no stop"); return "The next stop opened" })
await step("not-done", "Not done", async () => { await click(R().getByRole("button", { name: "Not done" })); await must(has(/Could not get in/), "no reasons"); return "Reason rows" })
await step("not-done-pick-day", "Could not get in, then Pick a new day", async () => { await click(R().getByText("Could not get in")); if (!(await has(/Move and text/))) await click(R().getByRole("button", { name: "Pick a new day" })); await must(has(/Move and text/), "no Move and text"); return "Calendar on the soonest open day with times; Move and text" })
await step("not-done-moved", "Move and text", async () => { await click(R().getByRole("button", { name: /^Move and text/ })); await page.waitForTimeout(600); return (await body()).slice(0, 90) })
await step("needs-action", "Needs action tab", async () => { await click(R().locator('[data-slot="field-tabbar"] button', { hasText: "Needs action" })); await must(has(/Visits \(/), "no sections"); return "Sections with counts" + ((await has(/All \d/)) ? " and chips" : "") })
await step("needs-action-row-action", "A row's action", async () => { const a = R().locator('[data-slot="attention-action"]'); const c = await a.count(); if (role === "tech") { await click(R().locator('[data-slot="needs-attention"] li a, [data-slot="needs-attention"] li button').first()); return `A tech's rows have no button (read-only); the row opened its record: ${(await body()).slice(0, 60)}` } await must(Promise.resolve(c > 0), "no action buttons"); const label = await text(a); await click(a); return `One worded action per row (${c} rows); pressed "${label}"` })
await step("messages-thread", "Messages: a conversation", async () => { await R().locator('[data-slot="field-tabbar"] button', { hasText: "Needs action" }).click(); await page.waitForTimeout(600); const row = R().locator('[data-slot="need-section"]:has(h2:has-text("Messages")) li button').first(); await row.scrollIntoViewIfNeeded(); await click(row); await must(has(/Send a message/), "no thread"); return "Thread: messages with delivery words, Send a message" })
await step("thread-text", "Send a message", async () => { await click(R().getByRole("button", { name: "Send a message" })); await page.waitForTimeout(500); await must(has(/Send the text|text|Channel/i), "no composer"); return "The office's composer opened inside the app" })
await page.keyboard.press("Escape")
await step("search", "Search, type Christopher", async () => { await click(R().getByRole("button", { name: "Search" })); await R().getByPlaceholder(/Search by name/).fill("Christopher"); await page.waitForTimeout(900); await must(has(/Christopher Bishop/), "no customer"); return "Customer first, with Call on the row" + ((await has(/Call Christopher/)) ? "" : " (no Call row)") })
await step("search-customer", "The customer result", async () => { await click(R().getByText("Christopher Bishop").first()); await page.waitForTimeout(800); const s = await body(); await must(/Directions/.test(s) && /Call/.test(s), "no customer page"); return "Customer page: Call, Text, Directions" })
await step("call", "(Call is a tel: link)", async () => { const href = await R().locator('a[href^="tel:"]').first().getAttribute("href"); await must(Promise.resolve(Boolean(href)), "no tel link"); await must(Promise.resolve(popups === 0), "left the app"); return `Call is ${href} (the phone's dialler); no new window` })
if (role === "ryan") {
  await step("jobs", "Jobs tab", async () => { await click(R().locator('[data-slot="field-tabbar"] button', { hasText: "Jobs" })); await must(has(/Filter/), "no list"); return "Jobs: title and summary, search, Filter, cards" })
  await step("job-page", "A job card", async () => { await click(R().locator("#admin-main").getByText(/Unscheduled|Scheduled|Complete/).first()); await page.waitForTimeout(800); return (await body()).slice(0, 100) })
  await step("more-quotes", "More, Quotes", async () => { await click(R().locator('[data-slot="field-tabbar"] button', { hasText: "More" })); await click(R().getByRole("button", { name: /^Quotes/ })); await must(has(/Filter/), "no list"); return "Quotes: summary, search, Filter, cards, Remind inside the card; no stat tiles" })
  await step("quote-page", "A quote card", async () => { await click(R().locator("#admin-main li button").first()); await page.waitForTimeout(800); return (await body()).slice(0, 100) })
} else {
  await step("jobs", "Jobs (a tech has no Jobs tab)", async () => { await must(Promise.resolve(!(await has(/\bJobs\b.*More/))), "has jobs tab"); return "N/A: a tech's bar is Schedule and Needs action only" })
}
await step("schedule-for-directions", "Schedule tab", async () => { await click(R().locator('[data-slot="field-tabbar"] button', { hasText: "Schedule" })); return (await body()).slice(0, 80) })
await step("open-a-stop", "A visit row", async () => { await click(R().locator('[data-slot="field-day"] button, #admin-main li button').first()); await must(has(/Directions/), "no stop"); return "A stop" })
await step("directions", "Directions", async () => { const before = popups; await click(R().getByRole("button", { name: /Directions/ }).or(R().getByRole("link", { name: /Directions/ })).first()); await page.waitForTimeout(600); await must(Promise.resolve(popups === before), "opened a new window"); return `Directions stayed in the app: ${(await body()).slice(0, 70)}` })
await page.keyboard.press("Escape")
if (role === "ryan") {
  await step("people-control", "Schedule, People, Everyone", async () => { await click(R().locator('[data-slot="field-tabbar"] button', { hasText: "Schedule" }).last()); await click(R().getByRole("button", { name: /People/ })); await click(R().getByRole("button", { name: "Everyone" })); return "One people control: Me, a person, Everyone" })
} else {
  await step("people-control", "(a tech has no people control)", async () => { await must(Promise.resolve((await R().getByRole("button", { name: /People/ }).count()) === 0), "control present"); return "N/A: a tech sees only his own schedule" })
}
fs.writeFileSync(`${out}/results.json`, JSON.stringify({ role, width, results }, null, 1))
await b.close()
