// Prototype A, the clickable office admin. node scripts/audit/walk-a.mjs <desktop|phone>
// Walks every nav item, a record of each kind, each record's primary dialog and More menu, New job, New quote, Cmd+K; captures each screen,
// then (unless NODEAD=1) presses every control of each screen in a fresh visit to find the ones that do nothing.
import { chromium } from "playwright"
import fs from "node:fs"
import { OUT, storyUrl, newCollector, watchErrors, CONTROLS } from "./lib.mjs"

const mode = process.argv[2] ?? "desktop"
const phone = mode === "phone"
const W = phone ? 375 : 1440
const H = phone ? 812 : 900
const dir = `${OUT}/raw/A-${mode}`
const col = newCollector("A", dir)
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null
let prior = []
if (ONLY && fs.existsSync(`${dir}/screens.json`)) { prior = JSON.parse(fs.readFileSync(`${dir}/screens.json`)).filter((x) => x.n); col.setSeq(Math.max(...prior.map((x) => x.n))) }
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone })
const page = await ctx.newPage()
watchErrors(page)
const STORY = "admin-walkthrough-clickable--laptop"
const URL = storyUrl(STORY, "&walkDevice=embedded")
const sleep = (ms) => page.waitForTimeout(ms)
const fresh = async () => { await page.goto(URL); await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear() } catch {} }); await page.goto(URL); await page.waitForSelector("[data-slot=sidebar], [data-slot=field-tabbar]", { timeout: 90000 }).catch(() => undefined); await sleep(1800) }
const vis = (loc) => loc.filter({ visible: true })
const clickText = async (text, { exact = false, scope } = {}) => {
  const root = scope ? page.locator(scope) : page
  const re = exact ? new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`) : new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")
  await vis(root.locator("a,button,[role=button],[role=tab],[role=menuitem],[role=option]").filter({ hasText: re })).first().click({ timeout: 5000 })
  await sleep(800)
}
const nav = async (n) => {
  if (!phone) return clickText(n, { exact: false, scope: "[data-slot=sidebar]" })
  const label = n === "Home" ? "My day" : n
  const direct = vis(page.locator("[data-slot=admin-tabbar] a, [data-slot=admin-tabbar] button").filter({ hasText: new RegExp("^\\s*(\\d+\\s*)?" + label) }))
  if (await direct.count()) { await direct.first().click(); await sleep(800); return }
  await vis(page.locator("[data-slot=admin-tabbar] button").filter({ hasText: /More/ })).first().click(); await sleep(700)
  await vis(page.getByRole("dialog").locator("a,button").filter({ hasText: new RegExp("^\\s*" + n) })).first().click(); await sleep(900)
}
const open = async (list, text) => { await nav(list); await sleep(300); await vis(page.getByText(text, { exact: true })).first().click({ timeout: 6000 }); await sleep(1000) }
const esc = async () => { await page.keyboard.press("Escape"); await sleep(400) }

// each screen: name, go (from a fresh load), then optional `after` actions capturing more states
const screens = []
const S = (name, go, more) => screens.push({ name, go, more })
for (const n of ["Home", "Schedule", "Customers", "Requests", "Quotes", "Jobs", "Invoices", "Reports", "Settings"]) S(`nav ${n}`, () => nav(n))
S("Schedule, Day", async () => { await nav("Schedule"); await clickText("Day", { exact: true }) })
S("Schedule, Month", async () => { await nav("Schedule"); await clickText("Month", { exact: true }) })
S("Schedule, List", async () => { await nav("Schedule"); await clickText("List", { exact: true }) })
S("Schedule, Unscheduled panel", async () => { await nav("Schedule"); await clickText("Unscheduled") })
S("Schedule, Map panel", async () => { await nav("Schedule"); await clickText("Map", { exact: true }) })
S("Schedule, People menu", async () => { await nav("Schedule"); await clickText("People") })
for (const e of ["Services", "Billing", "Messages", "API keys"]) S(`Settings, ${e}`, async () => { await nav("Settings"); if (phone) { await page.locator("main a, main button, #admin-main button, #admin-main a").filter({ hasText: /^\s*Settings\s*$/ }).first().click({ timeout: 4000 }); await sleep(700) } await clickText(e, { exact: !phone }) })
const RECORDS = [
  ["Customers", "Andrea Dalton", "customer"],
  ["Customers", "Dale Whitaker", "customer, season pass holder"],
  ["Requests", "Rosa Delgado", "request"],
  ["Quotes", "Q-2026-0007", "quote"],
  ["Jobs", "Sprinkler repair", "job, one-off"],
  ["Jobs", "Season Pass TH-2026-0003", "job, Season Pass"],
  ["Invoices", "INV-2026-0003", "invoice"],
]
for (const [list, text, kind] of RECORDS) {
  S(`record ${kind} (${text})`, () => open(list, text), "record")
}
// round 4 (Dec 4 2026): every record of every list, by row, not a sample
const rowsOf = async (list) => { await fresh(); await nav(list); return page.evaluate(() => [...document.querySelectorAll("main tbody tr, [data-slot=requests-list] li")].map((tr) => (tr.querySelector("a,button")?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 30))) }
if (!process.env.NOSWEEP && !phone && !process.env.DEADONLY) {
  for (const list of ["Customers", "Jobs", "Invoices", "Quotes", "Requests"]) {
    const names = await rowsOf(list)
    names.forEach((nm, i) => { if (nm) S(`sweep ${list} #${i + 1} ${nm}`, async () => { await nav(list); await sleep(300); await vis(page.locator("main tbody tr, [data-slot=requests-list] li")).nth(i).locator("a,button").first().click({ timeout: 6000 }); await sleep(900) }) })
  }
}
S("visit from Schedule", async () => { await nav("Schedule"); await page.locator("button[data-slot=time-block-button]:not([aria-disabled=true])").first().click({ timeout: 5000 }); await sleep(900) }, "visit")
S("visit from Schedule (a done visit)", async () => { await nav("Schedule"); await page.locator("button[data-slot=time-block-button][aria-disabled=true]").first().click({ timeout: 5000, force: true }); await sleep(900) }, "visit")
S("visit > Edit dialog (day, time, length)", async () => { await nav("Schedule"); await page.locator("button[data-slot=time-block-button]:not([aria-disabled=true])").first().click({ timeout: 5000 }); await sleep(900); await clickText("Edit") })
S("visit > Mark complete", async () => { await nav("Schedule"); await page.locator("button[data-slot=time-block-button]:not([aria-disabled=true])").first().click({ timeout: 5000 }); await sleep(900); await clickText("Mark complete") })
S("Schedule, drag a visit to another day", async () => { await nav("Schedule"); const b = page.locator("button[data-slot=time-block-button]:not([aria-disabled=true])").first(); const box = await b.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + 10); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 120, box.y + 40, { steps: 8 }); await page.mouse.move(box.x + box.width / 2 + 220, box.y + 60, { steps: 8 }); await sleep(300); await page.mouse.up(); await sleep(900) })
S("New job", async () => { await vis(page.getByRole("button", { name: /^New job/ })).first().click(); await sleep(900) })
S("New quote", async () => { await nav("Quotes"); await clickText("New quote") })
S("Cmd+K search", async () => { await page.keyboard.press("Control+KeyK"); await sleep(700) })
S("Cmd+K search, typed Andrea", async () => { await page.keyboard.press("Control+KeyK"); await sleep(500); await page.keyboard.type("Andrea"); await sleep(700) })
S("Customers, Show archived", async () => { await nav("Customers"); await clickText("Show archived") })
S("Customers, Status filter", async () => { await nav("Customers"); await clickText("Status") })
S("Jobs, Status filter", async () => { await nav("Jobs"); await clickText("Status", { exact: true }) })

const results = []
async function runScreen(sc) {
  await fresh()
  try { await sc.go() } catch (e) { console.log("  go failed", sc.name, String(e).split("\n")[0]); col.screens.push({ n: 0, prototype: "A", step: sc.name, failed: String(e).split("\n")[0] }); return }
  const rec = await col.capture(page, { role: "office (Ryan)", width: W, step: sc.name, story: STORY, phone })
  results.push(rec)
  if (sc.more === "record" || sc.more === "visit") {
    // primary action: first button of the footer / header actions that is not More
    const btns = page.locator("[data-slot=record-footer] button, [data-slot=record-page-actions] button")
    const names = (await btns.allInnerTexts().catch(() => [])).map((s) => s.trim().replace(/\s+/g, " "))
    const pi = names.findIndex((n) => n && !/^More/.test(n))
    if (pi >= 0) {
      try {
        await btns.nth(pi).click({ timeout: 4000 }); await sleep(700)
        await col.capture(page, { role: "office (Ryan)", width: W, step: `${sc.name} > primary "${names[pi]}"`, story: STORY, phone })
        await esc(); await esc()
      } catch (e) { console.log("  primary failed", sc.name, String(e).split("\n")[0]) }
    }
    try {
      const more = vis(page.locator("button").filter({ hasText: /^More/ })).first()
      await more.click({ timeout: 3000 }); await sleep(600)
      await col.capture(page, { role: "office (Ryan)", width: W, step: `${sc.name} > More menu`, story: STORY, phone })
      await esc()
    } catch (e) { console.log("  no More", sc.name) }
  }
}
for (const sc of screens) { if (process.env.DEADONLY) break; if (ONLY && !ONLY.test(sc.name)) continue; console.log("##", sc.name); await runScreen(sc) }
if (!process.env.DEADONLY && !process.env.NOSAVE) fs.writeFileSync(`${dir}/screens.json`, JSON.stringify([...prior, ...col.screens], null, 1))
if (ONLY && !process.env.DEADONLY) { await browser.close(); process.exit(0) }

// ---- dead controls
if (!process.env.NODEAD) {
  const dead = [], tested = []
  const CAP = Number(process.env.CAP ?? 400)
  const external = (c) => /^(tel:|mailto:|http)/.test(c.href) || /OpenFreeMap|OpenStreetMap|OpenMapTiles|Start over/.test(c.name)
  const state = () => page.evaluate(() => ({ t: document.body.innerText.length + ":" + document.body.innerText.slice(0, 4000) + document.body.innerText.slice(-1000), d: document.querySelectorAll("[role=dialog],[role=menu],[role=listbox],[data-state=open]").length, h: location.href, sc: document.querySelectorAll("*").length, at: [...document.querySelectorAll("[aria-expanded],[aria-pressed],[aria-selected],[aria-checked],[data-state],input,select,textarea")].map((e) => (e.getAttribute("aria-expanded") ?? "") + (e.getAttribute("aria-pressed") ?? "") + (e.getAttribute("aria-selected") ?? "") + (e.getAttribute("aria-checked") ?? "") + (e.getAttribute("data-state") ?? "") + (e.value ?? "") + (e.checked ?? "")).join("|") }))
  const [sh, shn] = (process.env.SHARD ?? "0/1").split("/").map(Number)
  outer: for (const [si, sc] of screens.entries()) {
    if (si % shn !== sh) continue
    if (process.env.DEADSCREENS && !new RegExp(process.env.DEADSCREENS, "i").test(sc.name)) continue
    if (tested.length >= CAP) break
    await fresh(); try { await sc.go() } catch { continue }
    fs.writeFileSync(`${dir}/dead${process.env.SHARD ? "-" + process.env.SHARD.replace("/", "of") : ""}.partial.json`, JSON.stringify({ tested: tested.length, dead, all: tested }, null, 1))
    const controls = await page.evaluate(CONTROLS, { rootSel: null })
    console.log("## dead-check", sc.name, controls.length)
    const seenName = {}
    for (const c of controls) {
      // the same label repeated (a row button in a list) is pressed twice, not every time
      seenName[c.name] = (seenName[c.name] ?? 0) + 1
      if (seenName[c.name] > 2) { tested.push({ screen: sc.name, ...c, result: "same label as two pressed already" }); continue }
      if (tested.length >= CAP) break outer
      if (external(c)) { tested.push({ screen: sc.name, ...c, result: "external/excluded" }); continue }
      const before = await state()
      let popups = 0; const onp = () => popups++; ctx.on("page", onp)
      try { await page.locator(`[data-audit-i="${c.i}"]`).first().click({ timeout: 2500, noWaitAfter: true }) } catch { ctx.off("page", onp); tested.push({ screen: sc.name, ...c, result: "not clickable" }); await fresh(); await sc.go().catch(() => {}); await page.evaluate(CONTROLS, { rootSel: null }); continue }
      await sleep(700)
      const after = await state()
      ctx.off("page", onp)
      const real = before.t !== after.t || before.d !== after.d || before.h !== after.h || before.at !== after.at || popups > 0
      const changed = real || before.sc !== after.sc
      tested.push({ screen: sc.name, ...c, result: real ? "acts" : changed ? "DOM-only change" : "NOTHING" })
      if (!changed) dead.push({ screen: sc.name, ...c })
      if (changed) { await fresh(); try { await sc.go() } catch {} ; await page.evaluate(CONTROLS, { rootSel: null }) }
    }
  }
  fs.writeFileSync(`${dir}/dead${process.env.SHARD ? "-" + process.env.SHARD.replace("/", "of") : ""}.json`, JSON.stringify({ cap: CAP, tested: tested.length, dead, all: tested }, null, 1))
  console.log("tested", tested.length, "dead", dead.length)
}
await browser.close()
