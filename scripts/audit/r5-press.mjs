// Round 5 press pass (no cap): presses every control on each screen of one prototype and reports the ones that change nothing.
//   node scripts/audit/r5-press.mjs A            (office walkthrough, laptop)   SHARD=1/4 splits the screens
//   node scripts/audit/r5-press.mjs C ryan|tech  (team app at 375)
//   node scripts/audit/r5-press.mjs B phone|desktop (customer walkthrough; steps and zero states)
// Waits 1.5 s for a screen to settle before pressing; a control that did nothing is pressed AGAIN from a fresh load after a longer settle before it is reported.
import { chromium } from "playwright"
import fs from "node:fs"
import { CONTROLS } from "./lib.mjs"
import { A_URL, aScreens } from "./r5-screens.mjs"

const BASE = process.env.BASE ?? "http://localhost:6015"
const OUT = "docs/review/2026-12-04-round5/raw"
const [proto, arg] = process.argv.slice(2)
const [si, sn] = (process.env.SHARD ?? "1/1").split("/").map(Number)
const b = await chromium.launch()
let page, ctx, rootOf, screens, fresh, label
const sleep = (ms) => page.waitForTimeout(ms)
const storyUrl = (id) => `${BASE}/iframe.html?id=${id}&viewMode=story`
if (proto === "A") {
  label = "A-laptop"
  ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })
  page = await ctx.newPage()
  rootOf = async () => page
  fresh = async () => { await page.goto(A_URL(BASE)); await sleep(3200) }
  screens = aScreens(page)
} else if (proto === "B") {
  label = `B-${arg}`
  ctx = await b.newContext({ viewport: { width: 1800, height: 900 } })
  page = await ctx.newPage()
  const URL = storyUrl("customer-walkthrough-clickable--walkthrough")
  rootOf = async () => (await (await page.locator("iframe").first().elementHandle()).contentFrame())
  fresh = async () => { await page.goto(URL); await page.waitForSelector("iframe"); await sleep(2800); if (arg === "desktop") await page.locator("button", { hasText: /^desktop$/ }).click(); await sleep(1200) }
  await fresh()
  const rail = (await page.locator("nav[aria-label=Steps] button").allInnerTexts()).map((x) => x.trim()).filter((x) => /^\d+\n/.test(x)).map((x) => x.replace(/^\d+\n/, "").trim())
  const zero = (await page.locator("#zero-states button").allInnerTexts()).map((x) => x.trim())
  screens = [
    ...rail.map((l) => ({ name: `step: ${l}`, go: async () => { await page.locator("nav[aria-label=Steps]").getByRole("button", { name: l, exact: true }).first().click(); await sleep(1500) } })),
    ...zero.map((l) => ({ name: `zero state: ${l}`, go: async () => { await page.locator("#zero-states").getByRole("button", { name: l, exact: true }).click(); await sleep(1500) } })),
  ]
} else {
  const role = arg
  label = `C-${role}-375`
  ctx = await b.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true })
  page = await ctx.newPage()
  const URL = storyUrl(role === "ryan" ? "admin-tech-view-app--home" : "admin-tech-view-app--bar-for-a-tech")
  rootOf = async () => page
  fresh = async () => { await page.goto(URL); await sleep(3500) }
  const tab = (n) => page.locator('[data-slot="field-tabbar"] button', { hasText: n }).first()
  const press = async (name) => { await page.getByRole("button", { name }).first().click(); await sleep(1200) }
  screens = [
    { name: "Home", go: async () => {} },
    ...["Schedule", "Search", "Messages"].map((n) => ({ name: `tab ${n}`, go: async () => { await tab(n).click(); await sleep(1200) } })),
    { name: "Activity (bell)", go: async () => press(/^Activity/) },
    { name: "More sheet", go: async () => press("More") },
    { name: "Needs action list", go: async () => { await page.getByText(/Needs action/).first().click(); await sleep(1200) } },
    { name: "The stop (On my way)", go: async () => press("On my way") },
    { name: "How is this paid?", go: async () => { await press("On my way"); await press("Mark complete") } },
    { name: "Create (+) menu", go: async () => { await tab("Search").click(); await sleep(800); await press("Create") } },
    { name: "Search, typed", go: async () => { await tab("Search").click(); await sleep(800); await page.getByRole("searchbox").or(page.getByPlaceholder(/Search/)).first().fill("Dalton"); await sleep(1200) } },
    { name: "Messages thread", go: async () => { await tab("Messages").click(); await sleep(1000); await page.locator("main button, main a").first().click(); await sleep(1200) } },
    { name: "Schedule week", go: async () => { await tab("Schedule").click(); await sleep(1000); const w = page.getByRole("button", { name: /^Week/ }).first(); if (await w.count()) await w.click(); await sleep(1200) } },
  ]
}
const state = async () => (await rootOf()).evaluate(() => ({ t: document.body.innerText.length + ":" + document.body.innerText.slice(0, 4000) + document.body.innerText.slice(-800), d: document.querySelectorAll("[role=dialog],[role=menu],[role=listbox],[data-state=open]").length, h: location.href, sc: document.querySelectorAll("*").length, y: Math.round(scrollY) + ":" + (document.querySelector("main")?.scrollTop ?? 0), at: [...document.querySelectorAll("[aria-expanded],[aria-pressed],[aria-selected],[aria-checked],[data-state],input,select,textarea")].map((e) => (e.getAttribute("aria-expanded") ?? "") + (e.getAttribute("aria-pressed") ?? "") + (e.getAttribute("aria-selected") ?? "") + (e.getAttribute("aria-checked") ?? "") + (e.getAttribute("data-state") ?? "") + (e.value ?? "") + (e.checked ?? "")).join("|") }))
const same = (a, c) => a.t === c.t && a.d === c.d && a.h === c.h && a.at === c.at && a.sc === c.sc && a.y === c.y
const external = (c) => /^(tel:|mailto:|sms:|http|geo|maps|blob:)/.test(c.href) || /OpenFreeMap|OpenStreetMap|OpenMapTiles|Directions/i.test(c.name)
const tested = [], dead = [], totals = {}
let downloads = 0, popups = 0
const mine = screens.filter((_, i) => i % sn === si - 1)
for (const sc of mine) {
  await fresh(); try { await sc.go() } catch (e) { console.log("go failed", sc.name, String(e).slice(0, 80)); tested.push({ screen: sc.name, name: "(screen did not open)", result: "go failed" }); continue }
  await sleep(1500)
  const controls = await (await rootOf()).evaluate(CONTROLS, { rootSel: null })
  console.log("##", sc.name, controls.length, "controls")
  totals[sc.name] = controls.length
  for (const c of controls) {
    if (external(c)) { tested.push({ screen: sc.name, ...c, result: "external" }); continue }
    const attempt = async (settle) => {
      const before = await state()
      const onp = () => popups++, ond = () => downloads++
      ctx.on("page", onp); page.on("download", ond)
      const d0 = downloads, p0 = popups
      try { await (await rootOf()).locator(`[data-audit-i="${c.i}"]`).first().click({ timeout: 3000, noWaitAfter: true }) } catch { ctx.off("page", onp); page.off("download", ond); return "not clickable" }
      await sleep(settle)
      const after = await state()
      ctx.off("page", onp); page.off("download", ond)
      return downloads > d0 || popups > p0 ? "acts (download/new tab)" : same(before, after) ? "NOTHING" : "acts"
    }
    let r = await attempt(1200)
    if (r === "NOTHING") {
      // re-press from a fresh load after a longer settle: a press that came too early is not a dead control
      await fresh(); try { await sc.go() } catch {}
      await sleep(2500)
      await (await rootOf()).evaluate(CONTROLS, { rootSel: null })
      r = await attempt(2000)
    }
    tested.push({ screen: sc.name, ...c, result: r })
    if (r === "NOTHING") dead.push({ screen: sc.name, ...c })
    if (r !== "NOTHING" && r !== "not clickable") { await fresh(); try { await sc.go() } catch {} ; await sleep(1500); await (await rootOf()).evaluate(CONTROLS, { rootSel: null }) }
  }
}
fs.mkdirSync(OUT, { recursive: true })
fs.writeFileSync(`${OUT}/${label}${sn > 1 ? `-shard${si}of${sn}` : ""}.json`, JSON.stringify({ tested: tested.length, totals, dead, all: tested }, null, 1))
console.log("tested", tested.length, "dead", dead.length)
for (const d of dead) console.log("DEAD", d.screen, "|", d.name, "|", d.tag, d.href)
await b.close()
