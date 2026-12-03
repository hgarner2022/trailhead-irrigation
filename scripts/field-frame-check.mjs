// At 1440 wide the team phone app must sit in a centred phone frame with the phone's bottom tab bar, never the office rail, and never link out of the app:
// node scripts/field-frame-check.mjs [http://localhost:6006]. (A story cannot do this itself: the frame is an iframe of the story, and the story test browser is not served at iframe.html.)
import { chromium } from "playwright"
const base = process.argv[2] ?? "http://localhost:6006"
const stories = ["admin-tech-view-app--my-day-for-a-tech", "admin-tech-view-app--ryan-schedule"]
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
let bad = 0
for (const id of stories) {
  await p.goto(`${base}/iframe.html?id=${id}&viewMode=story`)
  await p.waitForSelector("iframe[data-field-frame]", { timeout: 30000 })
  const label = await p.locator("[data-story-chrome] p").first().innerText()
  const inner = p.frameLocator("iframe[data-field-frame]")
  await inner.locator("nav").first().waitFor({ timeout: 60000 })
  const frame = p.frames().find((f) => f !== p.mainFrame())
  const r = await frame.evaluate(() => {
    const navs = [...document.querySelectorAll("nav")].map((n) => n.innerText)
    return { width: innerWidth, railItems: navs.some((t) => /Requests|Quotes|Invoices/.test(t) && /Customers/.test(t) && document.querySelector("aside, [data-slot='admin-rail']")), tab: navs.some((t) => /Schedule/.test(t) && /Needs action/.test(t)), links: document.querySelectorAll("a[href^='sms:'], a[href*='google.com/maps']").length }
  })
  const ok = /^Team phone app: (Aaron, tech|Ryan, admin)$/.test(label) && r.width <= 440 && !r.railItems && r.tab && r.links === 0
  console.log(ok ? "ok  " : "FAIL", id, label, JSON.stringify(r))
  if (!ok) bad++
}
await b.close()
process.exit(bad ? 1 : 0)
