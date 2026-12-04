// Presses each Needs action button on the office Home (laptop walkthrough) and reports what changed.
import { chromium } from "playwright"
const BASE = process.env.BASE ?? "http://localhost:6015"
const b = await chromium.launch()
const labels = ["Mark complete", "Open visit", "Open customer", "Retry", "Send card link"]
for (const label of labels) {
  const page = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  await page.goto(`${BASE}/iframe.html?id=admin-walkthrough-clickable--laptop&viewMode=story`)
  await page.waitForTimeout(3500)
  await page.getByRole("link", { name: /^Home/ }).first().click()
  await page.waitForTimeout(1800)
  const rows = () => page.evaluate(() => document.querySelectorAll("[data-slot=needs-attention] li:not([data-dismissed])").length)
  const before = { rows: await rows(), text: (await page.evaluate(() => document.body.innerText)).length }
  await page.locator(`[data-slot=attention-action]`, { hasText: label }).first().click()
  await page.waitForTimeout(1500)
  const dlg = await page.evaluate(() => [...document.querySelectorAll("[role=dialog]")].map((d) => d.innerText.replace(/\s+/g, " ").slice(0, 100)))
  const head = await page.evaluate(() => [...document.querySelectorAll("h1,h2")].map((h) => h.innerText).filter(Boolean).filter((t) => t !== "No Preview").slice(0, 3).map((h) => h).join(" / "))
  console.log(label, JSON.stringify({ before, afterRows: await rows(), dialogs: dlg, h1: head, toast: await page.evaluate(() => document.querySelector("[data-slot=toast],[data-slot=undo-toast]")?.innerText ?? "") }))
  if (label === "Mark complete" && dlg.length) {
    await page.getByRole("button", { name: /Charge|Record the|Not now/ }).first().click().catch(() => {})
    await page.waitForTimeout(1200)
    console.log("  after collect:", await rows(), await page.evaluate(() => document.querySelector("[data-slot=toast]")?.innerText ?? ""))
  }
  await page.context().close()
}
await b.close()
