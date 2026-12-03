// The polish round's screenshots (Dec 3 2026): every screen of the team phone app at one width.
//   node scripts/field-polish-shot.mjs <outDir> <width> <baseUrl> [name ...]
import { chromium } from "playwright"
import fs from "node:fs"
const [out, W = "375", base = "http://localhost:6011", ...only] = process.argv.slice(2)
const width = Number(W)
const A = "admin-tech-view-app--"
const S = "admin-tech-view-app-states--"
export const SCREENS = {
  "home": `${A}home`,
  "home-all-complete": "admin-tech-view-home--ryan-all-complete",
  "home-no-visits": "admin-tech-view-home--ryan-no-visits-today",
  "home-tech": "admin-tech-view-home--tech-normal-day",
  "home-tech-all-complete": "admin-tech-view-home--tech-all-complete",
  "home-tech-no-visits": "admin-tech-view-home--tech-no-visits-today",
  "home-1-person": "admin-tech-view-home-team-size--one-person",
  "home-3-people": "admin-tech-view-home-team-size--three-people",
  "home-8-people": "admin-tech-view-home-team-size--eight-people",
  "home-25-people": "admin-tech-view-home-team-size--twenty-five-people",
  "ryan-schedule": `${A}ryan-schedule`,
  "ryan-schedule-week": `${A}ryan-schedule@Week`,
  "tech-schedule": `${A}tech-schedule`,
  "tech-schedule-week": `${A}tech-schedule@Week`,
  "stop-before": "admin-tech-view-at-the-visit--at-the-visit",
  "stop-active": `${A}home@On my way`,
  "stop-complete": `${A}home@On my way|Mark done`,
  "stop-paid": `${A}home@On my way|Mark done|Charge $95`,
  "stop-undo-toast": `${A}home@On my way`,
  "not-done": "admin-tech-view-at-the-visit--not-done",
  "needs-action-admin": `${A}needs-action-for-an-admin`,
  "needs-action-chips": `${A}needs-action-chips`,
  "needs-action-tech": `${A}needs-action-on-my-day`,
  "messages": `${A}messages-for-an-admin`,
  "message-thread": `${A}message-thread`,
  "search-admin": `${A}search-for-an-admin`,
  "search-tech": `${A}search-for-a-tech`,
  "plus-sheet": `${A}quick-create`,
  "new-job": `${A}book-a-job`,
  "new-quote": `${A}send-a-quote`,
  "jobs": `${A}jobs-for-an-admin`,
  "office-jobs": `${A}office-jobs`,
  "office-quotes": `${A}office-quotes`,
  "office-invoices": `${A}office-invoices`,
  "office-requests": `${A}office-requests`,
  "office-customers": `${A}office-customers`,
  "open-customer": `${A}open-customer`,
  "open-quote": `${A}open-quote`,
  "open-job": `${A}open-job`,
  "open-request": `${A}open-request`,
  "open-invoice": `${A}open-invoice`,
  "more": `${A}more-for-an-admin`,
  "bar-tech": `${A}bar-for-a-tech`,
  "state-sign-in": `${S}sign-in`,
  "state-permission": `${S}permission`,
  "state-offline": `${S}offline`,
  "state-failed": `${S}failed`,
  "state-loading": `${S}loading`,
  "state-empty-day": `${S}empty-day`,
  "state-update": `${S}update`,
}
fs.mkdirSync(out, { recursive: true })
const b = await chromium.launch()
const p = await b.newPage({ viewport: { width, height: width >= 900 ? 900 : 812 }, deviceScaleFactor: width > 600 ? 1 : 2 })
for (const [name, spec] of Object.entries(SCREENS)) {
  if (only.length && !only.includes(name)) continue
  const [id, steps] = spec.split("@")
  await p.goto(`${base}/iframe.html?id=${id}&viewMode=story`)
  await p.waitForSelector("#storybook-root *", { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(2200)
  const R = width > 600 ? p.frameLocator("iframe[data-field-frame]") : p
  for (const step of (steps ?? "").split("|").filter(Boolean)) {
    await R.locator(`button:text-is("${step}"), [role=radio]:has-text("${step}"), [role=tab]:has-text("${step}")`).last().click({ timeout: 5000 }).catch((e) => console.log("step fail", name, step))
    await p.waitForTimeout(700)
  }
  const seen = await R.locator("body").innerText({ timeout: 3000 }).catch(() => "")
  const range = seen.match(/\b(between \d{1,2}(:\d\d)? ?(am|pm)? ?(and|to)|\d{1,2}(:\d\d)? ?(am|pm)? ?(to|-|\u2013) ?\d{1,2}(:\d\d)? ?(am|pm))\b/i)
  if (range) console.log("TIME RANGE rendered in", name, ":", range[0])
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: false })
  console.log("shot", name)
}
await b.close()
