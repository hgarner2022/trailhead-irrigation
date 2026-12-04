// Marketing buttons at 375, branch (3014) against main (3015): the box and the computed button styles of each, plus a screenshot of the top and the bottom of the home page.
import { chromium } from "playwright"
import fs from "node:fs"
const out = process.argv[2]
const b = await chromium.launch()
const res = {}
for (const [name, port] of [["branch", 3014], ["main", 3015]]) {
  const p = await (await b.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1 })).newPage()
  await p.goto(`http://localhost:${port}/`, { waitUntil: "load", timeout: 120000 })
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}/marketing-${name}-top.png` })
  res[name] = await p.evaluate(() => {
    const pick = (label, el) => { if (!el) return { label, missing: true }; const r = el.getBoundingClientRect(), c = getComputedStyle(el); return { label, text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, minH: c.minHeight, padding: c.padding, radius: c.borderRadius, bg: c.backgroundColor, font: c.fontSize + " " + c.fontWeight } }
    const links = [...document.querySelectorAll("a,button")].filter((e) => e.getBoundingClientRect().width > 0)
    const rows = []
    for (const e of links) { const t = (e.innerText || "").trim(); if (/^(Book Online|Call|Call now|Get a|Sign in)/i.test(t) || e.closest("[data-sticky-bar],[class*=sticky],[class*=fixed]")) rows.push(pick(t.slice(0, 20) + " @" + Math.round(e.getBoundingClientRect().top), e)) }
    return rows
  })
  // CTAStrip at the bottom
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight - 1400))
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${out}/marketing-${name}-cta.png` })
  res[name + "Cta"] = await p.evaluate(() => [...document.querySelectorAll("section a")].filter((e) => /Book Online|Call/i.test(e.innerText) && e.getBoundingClientRect().height > 0).slice(-3).map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { text: e.innerText.trim().slice(0, 20), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, minH: c.minHeight, padding: c.padding } }))
}
fs.writeFileSync(`${out}/marketing-compare.json`, JSON.stringify(res, null, 1))
console.log(JSON.stringify(res.branch.map((r) => `${r.label} ${r.w}x${r.h} min ${r.minH}`), null, 0)); console.log(JSON.stringify(res.main.map((r) => `${r.label} ${r.w}x${r.h} min ${r.minH}`), null, 0)); console.log(JSON.stringify(res.branchCta), JSON.stringify(res.mainCta))
await b.close()
