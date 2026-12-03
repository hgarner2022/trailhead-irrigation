import { chromium } from "playwright"
const [id, w = "375"] = process.argv.slice(2)
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: Number(w), height: 812 } })
await p.goto(`http://localhost:6103/iframe.html?id=${id}&viewMode=story`); await p.waitForTimeout(3500)
console.log(id, w, await p.evaluate(() => Math.round(document.querySelector("[data-slot=field-shell]").getBoundingClientRect().height))); await b.close()
