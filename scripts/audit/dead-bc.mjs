// Dead-control pass for prototype B (customer walkthrough, by rail step) and C (team phone app, by tab / sheet).
//   node scripts/audit/dead-bc.mjs B <phone|desktop>      |      node scripts/audit/dead-bc.mjs C <ryan|tech>
import { chromium } from "playwright"
import fs from "node:fs"
import { OUT, storyUrl, CONTROLS } from "./lib.mjs"

const [proto, arg] = process.argv.slice(2)
const CAP = Number(process.env.CAP ?? 2000)
const b = await chromium.launch()
let page, ctx, rootOf, screens, fresh, dir, label
const sleep = (ms) => page.waitForTimeout(ms)
if (proto === "B") {
  label = `B-${arg}`
  ctx = await b.newContext({ viewport: { width: 1800, height: 900 } })
  page = await ctx.newPage()
  const URL = storyUrl("customer-walkthrough-clickable--walkthrough")
  rootOf = async () => (await (await page.locator("iframe").first().elementHandle()).contentFrame())
  fresh = async () => { await page.goto(URL); await page.waitForSelector("iframe"); await sleep(2500); if (arg === "desktop") await page.locator("button", { hasText: /^desktop$/ }).click(); await sleep(1000) }
  await fresh()
  const rail = (await page.locator("nav[aria-label=Steps] button").allInnerTexts()).map((x) => x.trim()).filter((x) => /^\d+\n/.test(x)).map((x) => x.replace(/^\d+\n/, "").trim())
  const zero = (await page.locator("#zero-states button").allInnerTexts()).map((x) => x.trim())
  screens = [
    ...rail.map((l) => ({ name: `step: ${l}`, go: async () => { await page.locator("nav[aria-label=Steps]").getByRole("button", { name: l, exact: true }).first().click(); await sleep(900) } })),
    ...zero.map((l) => ({ name: `zero state: ${l}`, go: async () => { await page.locator("#zero-states").getByRole("button", { name: l, exact: true }).click(); await sleep(900) } })),
  ]
} else {
  const role = arg
  label = `C-${role}-375`
  ctx = await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, hasTouch: true })
  page = await ctx.newPage()
  const id = role === "ryan" ? "admin-tech-view-app--home" : "admin-tech-view-app--bar-for-a-tech"
  const URL = storyUrl(id)
  rootOf = async () => page
  fresh = async () => { await page.goto(URL); await sleep(3200) }
  const tab = (n) => page.locator('[data-slot="field-tabbar"] button', { hasText: n }).first()
  screens = [
    { name: "Home", go: async () => {} },
    ...["Schedule", "Search", "Messages"].map((n) => ({ name: `tab ${n}`, go: async () => { await tab(n).click(); await sleep(800) } })),
    { name: "Activity (bell)", go: async () => { await page.getByRole("button", { name: /^Activity/ }).click(); await sleep(800) } },
    { name: "More sheet", go: async () => { await page.getByRole("button", { name: "More" }).click(); await sleep(800) } },
    { name: "The stop (On my way)", go: async () => { await page.getByRole("button", { name: "On my way" }).click(); await sleep(900) } },
    { name: "How is this paid?", go: async () => { await page.getByRole("button", { name: "On my way" }).click(); await sleep(700); await page.getByRole("button", { name: "Mark complete" }).click(); await sleep(800) } },
    { name: "Create (+) menu", go: async () => { await tab("Search").click(); await sleep(500); await page.getByRole("button", { name: "Create" }).click(); await sleep(700) } },
  ]
}
const state = async () => { const r = await rootOf(); return r.evaluate(() => ({ t: document.body.innerText.length + ":" + document.body.innerText.slice(0, 4000) + document.body.innerText.slice(-800), d: document.querySelectorAll("[role=dialog],[role=menu],[role=listbox],[data-state=open]").length, h: location.href, sc: document.querySelectorAll("*").length, at: [...document.querySelectorAll("[aria-expanded],[aria-pressed],[aria-selected],[aria-checked],[data-state],input,select,textarea")].map((e) => (e.getAttribute("aria-expanded") ?? "") + (e.getAttribute("aria-pressed") ?? "") + (e.getAttribute("aria-selected") ?? "") + (e.getAttribute("aria-checked") ?? "") + (e.getAttribute("data-state") ?? "") + (e.value ?? "") + (e.checked ?? "")).join("|") })) }
const tested = [], dead = []
const external = (c) => /^(tel:|mailto:|sms:|http)/.test(c.href) || /OpenFreeMap|OpenStreetMap|OpenMapTiles|Directions|^Call\b|^Text\b/i.test(c.name) && /^(tel:|sms:|http|geo|maps)/.test(c.href)
outer: for (const sc of screens) {
  await fresh(); try { await sc.go() } catch (e) { console.log("go failed", sc.name); continue }
  const controls = await (await rootOf()).evaluate(CONTROLS, { rootSel: null })
  console.log("## dead-check", sc.name, controls.length)
  for (const c of controls) {
    if (tested.length >= CAP) break outer
    if (external(c)) { tested.push({ screen: sc.name, ...c, result: "external/excluded" }); continue }
    const before = await state()
    let popups = 0; const onp = () => popups++; ctx.on("page", onp)
    try { await (await rootOf()).locator(`[data-audit-i="${c.i}"]`).first().click({ timeout: 2500, noWaitAfter: true }) } catch { ctx.off("page", onp); tested.push({ screen: sc.name, ...c, result: "not clickable" }); await fresh(); await sc.go().catch(() => {}); await (await rootOf()).evaluate(CONTROLS, { rootSel: null }); continue }
    await sleep(1000)
    const after = await state()
    ctx.off("page", onp)
    const real = before.t !== after.t || before.d !== after.d || before.h !== after.h || before.at !== after.at || popups > 0
      const changed = real || before.sc !== after.sc
    tested.push({ screen: sc.name, ...c, result: real ? "acts" : changed ? "DOM-only change" : "NOTHING" })
    if (!changed) dead.push({ screen: sc.name, ...c })
    else { await fresh(); try { await sc.go() } catch {}; await (await rootOf()).evaluate(CONTROLS, { rootSel: null }) }
  }
}
fs.mkdirSync(`${OUT}/raw/${label}`, { recursive: true })
fs.writeFileSync(`${OUT}/raw/${label}/dead.json`, JSON.stringify({ cap: CAP, tested: tested.length, dead, all: tested }, null, 1))
console.log("tested", tested.length, "dead", dead.length)
await b.close()
