// Presses through the customer walkthrough in a real browser, saving a screenshot of the frame and the screen's text for every screen:
//   node scripts/customer-press-through.mjs <phone|desktop> <outDir> [port] [from] [to]
// The walkthrough story is the steps rail with the phone frame (or, switched, the Desktop window). Every action is a real click, key or typed word inside the frame. Each screen's text is checked against the
// owner's rules (an exact time, never a range, never "we'll text you the time" for a time that was picked) and written beside its PNG, and a failed action is logged as a FAIL, not skipped.
import { chromium } from "playwright"
import fs from "node:fs"
import sharp from "sharp"
import { MEASURE } from "./lib.mjs"
const screens = []

const [mode = "phone", out = "docs/review/2026-12-03-audit/raw/B", port = "6009", from = "1", to = "99"] = process.argv.slice(2)
const dir = `${out}-${mode}`
fs.mkdirSync(dir, { recursive: true })
const URL = `http://localhost:${port}/iframe.html?id=customer-walkthrough-clickable--walkthrough&viewMode=story`
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1800, height: 900 }, deviceScaleFactor: 1 })
page.__errors = []
page.on("console", (m) => { if (m.type() === "error" && !/vite-inject-mocker|status of 404/.test(m.text())) page.__errors.push("console: " + m.text().slice(0, 200)) })
page.on("pageerror", (e) => page.__errors.push("pageerror: " + String(e).slice(0, 200)))
page.on("response", (r) => { if (r.status() >= 400 && !/favicon|vite-inject-mocker/.test(r.url())) page.__errors.push(`http ${r.status()}: ${r.url().slice(0, 140)}`) })
const fr = page.frameLocator("iframe")
const log = []
const fails = []
let n = 0
let stepNo = 0
const RANGE = /\b\d{1,2}(:\d\d)? ?(am|pm)? ?(to|–|-) ?\d{1,2}(:\d\d)? ?(am|pm)\b/i

async function shot(label, { expect: want = [], not = [], note = "" } = {}) {
  await page.waitForTimeout(350)
  n += 1
  const id = `${String(n).padStart(3, "0")}-s${stepNo}-${label.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 48)}`
  const text = await fr.locator("body").innerText().catch(() => "")
  const problems = []
  if (RANGE.test(text)) problems.push("a time range")
  if (/text you the time/i.test(text)) problems.push("we'll text you the time")
  if (/Lopez|Anderson|412 Briggs|\$120\b/.test(text)) problems.push("a stale name, address or amount")
  for (const t of want) if (!text.includes(t)) problems.push(`missing "${t}"`)
  for (const t of not) if (text.includes(t)) problems.push(`should not say "${t}"`)
  const frameH = await (await page.locator("iframe").first().elementHandle())?.contentFrame()
  const m = frameH ? await frameH.evaluate(MEASURE, { rootSel: null, phone: mode === "phone", frameW: null }).catch((e) => ({ error: String(e) })) : {}
  const png = await page.locator("[data-mode]").screenshot()
  await sharp(png).jpeg({ quality: 70 }).toFile(`${dir}/${id}.jpg`)
  screens.push({ n, prototype: "B", role: "customer (Andrea Dalton)", width: mode === "phone" ? 375 : "desktop window", step: `${stepNo} ${label}`, story: "customer-walkthrough-clickable--walkthrough", image: `${id}.jpg`, text: `${id}.txt`, ...m, consoleErrors: page.__errors.splice(0) })
  fs.writeFileSync(`${dir}/${id}.txt`, text)
  log.push({ n, id, step: stepNo, label, note, problems })
  console.log(`${id}${problems.length ? "   PROBLEMS: " + problems.join("; ") : ""}`)
  return text
}
async function act(label, fn) {
  try {
    await fn()
    await page.waitForTimeout(350)
    return true
  } catch (e) {
    const msg = String(e.message).split("\n")[0].slice(0, 160)
    fails.push({ step: stepNo, label, msg })
    console.log(`   FAILED ACTION: ${label}: ${msg}`)
    return false
  }
}
const rail = (label) => act(`rail: ${label}`, () => page.locator("nav[aria-label=Steps]").getByRole("button", { name: label, exact: true }).first().click({ timeout: 8000 }))
const sit = (label) => act(`situation: ${label}`, () => page.locator("[data-slot=prototype-control]").getByRole("button", { name: label, exact: true }).click({ timeout: 8000 }))
const zero = (label) => act(`zero state: ${label}`, () => page.locator("#zero-states").getByRole("button", { name: label, exact: true }).click({ timeout: 8000 }))
const btn = (name, opts = {}) => act(`click ${name}`, () => fr.getByRole("button", { name, ...opts }).first().click({ timeout: 8000 }))
const link = (name) => act(`link ${name}`, () => fr.getByRole("link", { name }).first().click({ timeout: 8000 }))
const type = (label, value) => act(`type ${label}`, () => fr.getByLabel(label).first().fill(value, { timeout: 8000 }))
const day = (iso) => act(`day ${iso}`, () => fr.locator(`[data-day="${iso}"]`).first().click({ timeout: 8000 }))
const time = (name) => act(`time ${name}`, () => fr.getByText(name, { exact: true }).first().click({ timeout: 8000 }))
const step = (k, label) => {
  stepNo = k
  console.log(`\n== step ${k}: ${label}`)
}
const on = (k) => k >= Number(from) && k <= Number(to)

await page.goto(URL)
await page.waitForSelector("iframe")
await page.waitForTimeout(2500)
if (mode === "desktop") await page.getByRole("button", { name: "desktop", exact: true }).click()
await page.waitForTimeout(1200)

// ---- 1 Sign in
if (on(1)) {
  step(1, "Sign in")
  await rail("Sign in")
  await shot("sign-in form")
  await type("Email", "andrea.dalton@example.com")
  await btn("Email me a link")
  await shot("sign-in link sent", { expect: ["Check your email"] })
  await btn("Email not on file")
  await shot("sign-in email not on file")
  await btn("Not sent")
  await shot("sign-in link not sent")
}
// ---- 2 Nothing booked
if (on(2)) {
  step(2, "Nothing booked")
  await rail("Nothing booked")
  await shot("empty Home, new customer April")
  for (const [s, l] of [["Returning, October", "returning october"], ["Invoice waiting", "invoice waiting"], ["Off season, January", "off season january"], ["Pass, every visit done", "pass every visit done"], ["Nothing on offer", "nothing on offer"], ["Loading", "loading"], ["Something went wrong", "error"]]) {
    await sit(s)
    await shot(`empty Home ${l}`)
  }
  await sit("New, April")
}
// ---- 3 Book a visit (signed in): a repair, on a day and at a time that are not the defaults
if (on(3)) {
  step(3, "Book a visit")
  await rail("Book a visit")
  await shot("book service step")
  await btn(/^Sprinkler repair/)
  await shot("book service chosen")
  await btn("Continue")
  await shot("book day step, soonest day chosen")
  await day("2027-04-20")
  await time("11:00 am")
  await shot("book day Tuesday April 20 11:00 am chosen", { expect: ["Tuesday, April 20", "11:00 am"] })
  await btn("Continue")
  await shot("book review", { expect: ["Tuesday, April 20 at 11:00 am", "Andrea Dalton", "andrea.dalton@example.com"] })
  await btn("Confirm and book")
  await shot("book booked", { expect: ["Tuesday, April 20", "11:00 am", "Ryan is coming tomorrow at 11:00 am"] })
}
// ---- 4 Book again (the public form, the known address)
if (on(4)) {
  step(4, "Book again")
  await rail("Book again")
  await shot("book again address step")
  await act("type address", () => fr.getByRole("combobox", { name: "Street address" }).fill("480 Br"))
  await act("pick the address", () => fr.getByRole("option", { name: /480 Briggs/ }).first().click({ timeout: 8000 }))
  await shot("book again address On file", { expect: ["On file"] })
  await btn("Continue")
  await shot("book again service")
  await btn(/^Fall blowout/)
  await btn("Continue")
  await shot("book again details")
  await btn("Continue")
  await shot("book again day")
  await day("2027-10-05")
  await time("2:00 pm")
  await shot("book again day Tuesday October 5 2:00 pm chosen", { expect: ["Tuesday, October 5", "2:00 pm"] })
  await btn("Continue")
  await shot("book again contact")
  await type("First name", "Andrea")
  await type("Last name", "Dalton")
  await type("Email", "andrea.dalton@example.com")
  await act("phone", () => fr.getByLabel(/Mobile|Phone/).first().fill("9705550123"))
  await btn("Continue")
  await shot("book again card")
  await btn("Continue")
  await shot("book again review", { expect: ["Tuesday, October 5 at 2:00 pm"] })
  await btn("Confirm and book")
  await shot("book again booked", { expect: ["Tuesday, October 5", "2:00 pm", "Ryan is coming tomorrow at 2:00 pm"] })
}
// ---- 5 The texts and emails
if (on(5)) {
  step(5, "The texts and emails")
  await rail("The texts and emails")
  await shot("texts top")
  await act("scroll the thread", () => fr.locator("body").evaluate((b) => (document.scrollingElement ?? b).scrollTo(0, 99999)))
  await shot("texts bottom")
}
// ---- 6 Home, with the Reschedule
if (on(6)) {
  step(6, "Home")
  await rail("Home")
  await shot("Home, what was booked", { expect: ["Tuesday, April 20", "11:00 am"] })
  for (const [s, l] of [["We ask when", "we ask when"], ["Visit tomorrow", "visit tomorrow"], ["Visit canceled", "visit canceled"], ["Just bought a pass", "just bought a pass"], ["Invoice sent", "invoice sent"], ["Invoice past due", "invoice past due"], ["Pass canceled", "pass canceled"], ["Loading", "loading"]]) {
    await sit(s)
    await shot(`Home ${l}`)
  }
  await sit("A visit is coming")
  await shot("Home, a visit is coming")
}
// ---- 7 Your visits
if (on(7)) {
  step(7, "Your visits")
  await rail("Your visits")
  await shot("visits list", { expect: ["Tue, Apr 20 at 11:00 am", "Wed, Apr 28 at 10:30 am", "Tue, Oct 5 at 2:00 pm"] })
  for (const [s, l] of [["None at all", "none"], ["Only past", "only past"], ["Loading", "loading"]]) {
    await sit(s)
    await shot(`visits ${l}`)
  }
  await sit("Some")
}
// ---- 8 A visit
if (on(8)) {
  step(8, "A visit")
  await rail("A visit")
  await shot("a visit page", { expect: ["Tuesday, April 20", "11:00 am"] })
  await btn(/^Pick another day/)
  await shot("reschedule sheet opened")
  await day("2027-04-29")
  await time("1:30 pm")
  await shot("reschedule Thursday April 29 1:30 pm chosen")
  await btn(/^Move it to/)
  await shot("reschedule moved", { expect: ["Moved to Thursday, April 29 at 1:30 pm"] })
  await btn("Done")
  await shot("visit page after the move", { expect: ["Thursday, April 29", "1:30 pm"], not: ["11:00 am"] })
  await rail("Home")
  await shot("Home after the move", { expect: ["Wednesday, April 28", "10:30 am"], not: ["11:00 am"] })
  await rail("Your visits")
  await shot("visits list after the move", { expect: ["Thu, Apr 29 at 1:30 pm"], not: ["Tue, Apr 20 at 11:00 am"] })
  await rail("A visit")
  for (const [s, l] of [["Tomorrow", "tomorrow"], ["Time told", "time told"], ["No day yet", "no day yet"], ["No photos", "no photos"], ["With photos", "with photos"], ["Paid", "paid"], ["Invoice out", "invoice out"], ["Canceled", "canceled"], ["We ask when", "we ask when"], ["Day refused", "day refused"], ["No open day", "no open day"]]) {
    await sit(s)
    await shot(`visit ${l}`)
  }
  await sit("Booked")
  // Cancel the visit that was booked in step 3
  await rail("A visit")
  await btn("Cancel visit")
  await shot("cancel dialog")
  await act("confirm cancel", () => page.frameLocator("iframe").getByRole("button", { name: /^Cancel (the )?visit$/ }).last().click({ timeout: 8000 }))
  await shot("visit canceled")
}
// ---- 9 Pay an invoice
if (on(9)) {
  step(9, "Pay an invoice")
  await rail("Pay an invoice")
  await shot("the invoice message", { expect: ["$145"] })
  await act("open pay link", () => fr.getByRole("button", { name: /trailheadirrigation\.com\/p\// }).first().click({ timeout: 8000 }))
  await shot("pay page", { expect: ["$145", "480 Briggs St"] })
  await btn(/Pay \$145 by card/)
  await shot("stripe card page")
  await btn("Pay $145")
  await shot("processing")
  await page.waitForTimeout(3500)
  await shot("paid", { expect: ["your payment went through"] })
  await link("View the receipt")
  await shot("receipt page", { expect: ["$145", "Andrea Dalton", "480 Briggs St"] })
  await rail("Pay an invoice")
  for (const [s, l] of [["Card on file", "card on file"], ["Already paid", "already paid"], ["Old link", "old link"], ["Loading", "loading"]]) {
    await sit(s)
    await shot(`pay ${l}`)
  }
  await sit("No card on file")
}
// ---- 10 Your receipt
if (on(10)) {
  step(10, "Your receipt")
  await rail("Your receipt")
  await shot("receipt with a card")
  for (const w of ["Check", "Cash", "Venmo", "Refunded"]) {
    await btn(w, { exact: true })
    await shot(`receipt ${w}`)
  }
  await sit("No photos")
  await shot("receipt no photos")
  await sit("With photos")
}
// ---- 11 Buy a Season Pass, in each situation
if (on(11)) {
  step(11, "Buy a Season Pass")
  for (const [s, l, today] of [["April", "april", "2027-04-14"], ["January", "january", "2027-01-12"], ["July", "july", "2027-07-14"], ["October", "october", "2027-10-12"], ["December", "december", "2027-12-14"], ["From the website, August", "website august", "2027-08-10"]]) {
    await rail("Buy a Season Pass")
    await sit(s)
    await shot(`pass ${l} first screen`)
    // walk the form to the end: take whatever the step asks and press Continue; days and times are picked from the calendar
    for (let i = 0; i < 9; i += 1) {
      const h = (await fr.locator("#flow-heading").first().innerText({ timeout: 3000 }).catch(() => "")).trim()
      if (/is reserved\./i.test(await fr.locator("body").innerText().catch(() => ""))) break
      if (h === "Day") {
        const days = fr.locator("[data-day]:not([aria-disabled=true])")
        const count = await days.count()
        // the second open day, and the second time on offer: never the defaults
        await act("pick the second open day", () => days.nth(Math.min(1, count - 1)).click({ timeout: 8000 }))
        await act("pick a time", () => fr.getByText(/^\d{1,2}:\d\d [ap]m$/).nth(1).click({ timeout: 8000 }))
        await shot(`pass ${l} day step picked`)
      } else if (h === "Preference") {
        await shot(`pass ${l} preference`)
      } else {
        await shot(`pass ${l} ${h || "step"}`)
      }
      const label = h === "Review" ? /Reserve my Season Pass/ : /^(Continue|Save card)$/
      const ok = await btn(label)
      if (!ok) break
    }
    await shot(`pass ${l} reserved`)
  }
}
// ---- 12 Your Season Pass
if (on(12)) {
  step(12, "Your Season Pass")
  await rail("Your Season Pass")
  await shot("season pass page")
  await act("scroll", () => fr.locator("body").evaluate((b) => (document.scrollingElement ?? b).scrollTo(0, 99999)))
  await shot("season pass page, lower")
  await btn(/July inspection/)
  await shot("add the July inspection")
  for (const [s, l] of [["Just bought", "just bought"], ["Never held one", "never held"], ["Loading", "loading"]]) {
    await sit(s)
    await shot(`pass ${l}`)
  }
}
// ---- 13 Details
if (on(13)) {
  step(13, "Details")
  await rail("Details")
  await shot("details")
  await act("scroll", () => fr.locator("body").evaluate((b) => (document.scrollingElement ?? b).scrollTo(0, 99999)))
  await shot("details, lower")
  for (const [s, l] of [["Season Pass holder", "pass holder"], ["Loading", "loading"]]) {
    await sit(s)
    await shot(`details ${l}`)
  }
}
// ---- 14 A quote
if (on(14)) {
  step(14, "A quote")
  await rail("A quote")
  await shot("the quote text")
  await act("open quote link", () => fr.getByRole("button", { name: /trailheadirrigation\.com\/q\// }).first().click({ timeout: 8000 }))
  await shot("the quote")
  await btn(/^Approve and pay/)
  await shot("quote deposit")
  for (const [s, l] of [["A quote Ryan replaced", "replaced"], ["An old or wrong link", "old link"]]) {
    await sit(s)
    await shot(`quote ${l}`)
  }
}
// ---- 15 An old link
if (on(15)) {
  step(15, "An old link")
  await rail("An old link")
  await shot("old link, a visit")
  for (const [s, l] of [["An invoice", "invoice"], ["Something went wrong", "error"]]) {
    await sit(s)
    await shot(`old link ${l}`)
  }
}
// ---- the zero, empty, error and loading list under the steps
if (on(16)) {
  step(16, "Zero states")
  const names = await page.locator("#zero-states button").allInnerTexts()
  for (const name of names) {
    await zero(name)
    await shot(`zero ${name}`)
  }
}

fs.writeFileSync(`${dir}/screens.json`, JSON.stringify(screens, null, 1))
fs.writeFileSync(`${dir}/log${from === "1" ? "" : `-${from}-${to}`}.json`, JSON.stringify({ log, fails }, null, 2))
await browser.close()
console.log(`\n${n} screens, ${log.filter((l) => l.problems.length).length} with problems, ${fails.length} failed actions`)
