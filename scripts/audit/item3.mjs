import { chromium } from "playwright"
const b = await chromium.launch()
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
const URL = "http://localhost:6014/iframe.html?id=admin-walkthrough-clickable--laptop&viewMode=story&walkDevice=embedded"
const sleep = (ms) => p.waitForTimeout(ms)
const vis = (l) => l.filter({ visible: true })
for (const name of ["Dale Whitaker", "Sam Ortiz", "Dana Cho", "Ivy Lund", "Andrea Dalton"]) {
  await p.goto(URL); await p.evaluate(() => { localStorage.clear() }); await p.goto(URL); await sleep(2500)
  await vis(p.locator("[data-slot=sidebar] a,[data-slot=sidebar] button").filter({ hasText: /Customers/ })).first().click(); await sleep(800)
  await vis(p.getByText(name, { exact: true })).first().click(); await sleep(1200)
  const msg = vis(p.locator("button,[role=menuitem]").filter({ hasText: /Send a (message|text)/i })).first()
  try { await msg.click({ timeout: 3000 }); await sleep(800) } catch { console.log(name, "no send a message btn") }
  const dlg = await p.getByRole("dialog").first().innerText().catch(() => "(none)")
  console.log("== MSG", name, "::", dlg.replace(/\s+/g, " ").slice(0, 300))
  await p.screenshot({ path: `docs/review/2026-12-04-round4/part1/item3-msg-${name.split(" ")[0].toLowerCase()}.png` })
  await p.keyboard.press("Escape"); await sleep(400)
  // receipt: find a Receipt link
  const rc = vis(p.locator("a,button").filter({ hasText: /receipt/i })).first()
  if (await rc.count()) { await rc.click(); await sleep(1200); console.log("== RECEIPT", name, "::", (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 400)); await p.screenshot({ path: `docs/review/2026-12-04-round4/part1/item3-receipt-${name.split(" ")[0].toLowerCase()}.png` }) } else console.log(name, "no receipt link on customer page")
}
await b.close()
