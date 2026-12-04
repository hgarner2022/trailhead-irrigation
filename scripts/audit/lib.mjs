// Shared evidence helpers: capture a screen (image, text, measurements) and find dead controls.
import fs from "node:fs"
import path from "node:path"
import sharp from "sharp"

export const BASE = process.env.BASE ?? "http://localhost:6009"
export const OUT = process.env.OUT ?? "docs/review/2026-12-03-audit"
export const storyUrl = (id, extra = "") => `${BASE}/iframe.html?id=${id}&viewMode=story${extra}`

// Runs in the page (or a frame). `rootSel` limits the scan; `phone` turns on the 44px target check.
export const MEASURE = ({ rootSel, phone, frameW }) => {
  const root = (rootSel && document.querySelector(rootSel)) || document.body
  const vw = frameW || document.documentElement.clientWidth
  const snip = (e) => (e.innerText || e.getAttribute("aria-label") || e.getAttribute("title") || e.value || "").replace(/\s+/g, " ").trim().slice(0, 60)
  const sel = (e) => {
    let s = e.tagName.toLowerCase()
    if (e.id) s += "#" + e.id
    const sl = e.getAttribute("data-slot")
    if (sl) s += `[data-slot=${sl}]`
    else if (typeof e.className === "string" && e.className.trim()) s += "." + e.className.trim().split(/\s+/).slice(0, 2).join(".")
    return s
  }
  const visible = (e) => {
    const r = e.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return false
    const cs = getComputedStyle(e)
    // content of a closed <details> and the like has a box in the tree but is not rendered: not on screen, not counted (Dec 3 2026, round 2; the first audit counted it)
    if (typeof e.checkVisibility === "function" && !e.checkVisibility()) return false
    return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0"
  }
  const all = [...root.querySelectorAll("*")].filter(visible)
  const overflowX = [], clipped = [], smallTargets = [], unnamed = [], dupHeadings = []
  for (const e of all) {
    const cs = getComputedStyle(e)
    const r = e.getBoundingClientRect()
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && ["visible"].includes(cs.overflowX) && !["svg", "path", "tr", "td", "th", "table", "tbody", "thead"].includes(e.tagName.toLowerCase()) && cs.display !== "inline") {
      // visible overflow: content spills out of the box
      overflowX.push({ kind: "spill", sel: sel(e), text: snip(e), scrollW: e.scrollWidth, clientW: e.clientWidth })
    }
    if (r.right > vw + 1 && cs.position !== "fixed" && !e.closest("[data-scroll-x],[class*=overflow-x],[class*=overflow-auto]")) {
      overflowX.push({ kind: "past-viewport", sel: sel(e), text: snip(e), right: Math.round(r.right), vw })
    }
    // an sr-only input (a hidden file or radio input) is not text on screen
    if (cs.textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1 && !e.classList.contains("sr-only")) clipped.push({ sel: sel(e), text: (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80) })
    const tag = e.tagName.toLowerCase()
    const role = e.getAttribute("role")
    const interactive = tag === "button" || tag === "a" && e.hasAttribute("href") || role === "button" || role === "link" || role === "tab" || role === "menuitem" || role === "option"
    if (interactive) {
      // a box inside a <label> is pressed through its label: the label's row is the target (the Details yard form's checkbox)
      const lab = e.closest("label")?.getBoundingClientRect()
      const tr = lab && lab.width >= 44 && lab.height >= 44 ? lab : r
      if (phone && (tr.width < 43.5 || tr.height < 43.5) && !e.closest("[aria-hidden=true]")) smallTargets.push({ name: snip(e) || sel(e), w: Math.round(r.width), h: Math.round(r.height), sel: sel(e) })
    }
    if (interactive || tag === "input" || tag === "select" || tag === "textarea") {
      if (tag === "input" && ["hidden"].includes(e.type)) continue
      const labelled = e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.getAttribute("title") || (e.labels && e.labels.length) || (e.innerText || "").trim() || e.getAttribute("placeholder") || (tag === "input" && ["submit", "button"].includes(e.type) && e.value) || e.querySelector("img[alt]:not([alt=''])")
      if (!labelled) unnamed.push({ sel: sel(e), outer: e.outerHTML.slice(0, 120) })
    }
  }
  const heads = [...root.querySelectorAll("h1,h2,h3,h4,h5,h6,[role=heading]")].filter(visible)
  const emptyHeadings = heads.filter((h) => !(h.innerText || "").trim()).map((h) => sel(h))
  for (let i = 1; i < heads.length; i++) {
    const a = (heads[i - 1].innerText || "").trim(), b = (heads[i].innerText || "").trim()
    if (a && a === b) dupHeadings.push(a)
  }
  return { overflowX: overflowX.slice(0, 30), clipped: clipped.slice(0, 30), smallTargets: smallTargets.slice(0, 80), unnamed: unnamed.slice(0, 30), emptyHeadings, dupHeadings, counts: { overflowX: overflowX.length, clipped: clipped.length, smallTargets: smallTargets.length, unnamed: unnamed.length } }
}

export function newCollector(proto, dir) {
  fs.mkdirSync(dir, { recursive: true })
  const screens = []
  let seq = 0
  return {
    screens,
    dir,
    setSeq(n) { seq = n },
    async capture(page, { role, width, step, story, rootSel, frame, phone, fullPage = true, extra = {} }) {
      seq++
      const slug = step.replace(/[^a-z0-9]+/gi, "-").toLowerCase().slice(0, 50)
      const base = `${String(seq).padStart(3, "0")}-${role.replace(/[^a-z0-9]+/gi, "-").toLowerCase().replace(/-$/, "")}-${width}-${slug}`
      const target = frame ?? page
      await page.waitForTimeout(1300)
      const text = await target.evaluate((s) => (s && document.querySelector(s) || document.body).innerText, rootSel ?? null).catch(() => "")
      const m = await target.evaluate(MEASURE, { rootSel: rootSel ?? null, phone: phone ?? width <= 600, frameW: null }).catch((e) => ({ error: String(e) }))
      const png = await page.screenshot({ fullPage }).catch(() => null)
      if (png) await sharp(png).jpeg({ quality: 70 }).toFile(`${dir}/${base}.jpg`)
      fs.writeFileSync(`${dir}/${base}.txt`, text)
      const errs = page.__errors?.splice(0) ?? []
      const rec = { n: seq, prototype: proto, role, width, step, story, image: `${base}.jpg`, text: `${base}.txt`, ...m, consoleErrors: errs, ...extra }
      screens.push(rec)
      console.log(base, `ovf=${m.counts?.overflowX} clip=${m.counts?.clipped} small=${m.counts?.smallTargets} unnamed=${m.counts?.unnamed} err=${errs.length}`)
      return rec
    },
  }
}

export function watchErrors(page) {
  page.__errors = []
  // The Storybook dev server 404s its own mocker entry on every load; that is not the prototype's.
  const noise = (t) => /vite-inject-mocker-entry|Failed to load resource: the server responded with a status of 404/.test(t)
  page.on("console", (m) => { if (m.type() === "error" && !noise(m.text())) page.__errors.push("console: " + m.text().slice(0, 200)) })
  page.on("pageerror", (e) => page.__errors.push("pageerror: " + String(e).slice(0, 200)))
  page.on("requestfailed", (r) => { if (!/fonts|favicon|\.map$|vite-inject-mocker/.test(r.url())) page.__errors.push("requestfailed: " + r.url().slice(0, 140)) })
  page.on("response", (r) => { if (r.status() >= 400 && !/favicon|vite-inject-mocker/.test(r.url())) page.__errors.push(`http ${r.status()}: ${r.url().slice(0, 140)}`) })
}

// Controls on the current screen, as stable descriptors.
export const CONTROLS = ({ rootSel }) => {
  const root = (rootSel && document.querySelector(rootSel)) || document.body
  const out = []
  let i = 0
  for (const e of root.querySelectorAll("button,a[href],[role=button],[role=tab],[role=menuitem],[role=link]")) {
    const r = e.getBoundingClientRect()
    const cs = getComputedStyle(e)
    if (r.width === 0 || r.height === 0 || cs.visibility === "hidden" || cs.display === "none") continue
    if (e.disabled || e.getAttribute("aria-disabled") === "true") continue
    if (r.bottom < 0 || r.top > 20000) continue
    e.setAttribute("data-audit-i", String(i))
    const name = (e.innerText || e.getAttribute("aria-label") || e.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 50)
    out.push({ i, name, tag: e.tagName.toLowerCase(), href: e.getAttribute("href") || "" })
    i++
  }
  return out
}
