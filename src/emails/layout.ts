// The one email frame (docs/plans/2026-11-20-customer-messages-inventory.md section 6, live since Dec 15 2026): table-based HTML that survives Outlook and Gmail.
// An email supplies its words and picks parts; it never writes a size, a colour or a margin. Five sizes only (24 headline, 20 key figure, 16 lead, 15 everything
// you read, 13 labels and footer; the owner, Dec 26 2026: "the font is way too large", so the scale is the common one of a transactional email), one filled button, text links for the rest. Every part returns its HTML and its plain-text lines together, so the two never drift.
// Email cannot read CSS variables, so the brand hex values live in ONE block below; the design gate allows hex there and nowhere else under src/emails.
import { ACCOUNT_NAME, SIGN_OFF, businessOf, type Company } from "./format"

// email-colors:start
export const EMAIL_COLORS = {
  navy: "#1E293B",
  charcoal: "#0F172A",
  primary: "#B45309",
  accent: "#D97706",
  primaryLight: "#F59E0B",
  cream: "#F8FAFC",
  stone: "#F1F5F9",
  border: "#E2E8F0",
  muted: "#64748B",
  quiet: "#475569",
  white: "#FFFFFF",
  text: "#0F172A",
}
// email-colors:end

const C = EMAIL_COLORS

export const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

// ---- the greeting -------------------------------------------------------------------------------------------------------

/**
 * The name a greeting uses. The first word of what was stored (a full name is trimmed to its first name); a name typed all in
 * lower case or all in capitals gets its first letter capitalised and the rest lower ("andrea", "ANDREA" read "Andrea"), while
 * "McKay" and "O'Brien" stay as typed. A blank value, or one that is not made of letters (an email address, a digit, "N/A"), is not a name: null. Initials of three letters or fewer ("AJ") stay as typed.
 */
export function greetingName(firstName: string | null | undefined): string | null {
  const word = (firstName?.trim().split(/\s+/)[0] ?? "").replace(/[,.;:]+$/, "")
  if (!/^\p{L}[\p{L}'’-]*$/u.test(word)) return null
  // initials ("AJ", "DJ") stay as typed; a longer name typed all in lower case or all in capitals is capitalised
  const shouted = word === word.toUpperCase() && word.length > 3
  return shouted || word === word.toLowerCase() ? `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}` : word
}

/** "Hi Andrea,"; "Hi there," when no usable name is stored. The one greeting every customer email carries, on its own line under the heading. */
export const greetingLine = (firstName: string | null | undefined) => `Hi ${greetingName(firstName) ?? "there"},`

/** What a message says where a name goes in a sentence: the first name, or "there". */
export const nameOrThere = (firstName: string | null | undefined) => greetingName(firstName) ?? "there"

/** Body face. An email loads no web font (no `<link>`, a standing rule), so Helvetica Neue / Helvetica / Arial is what is read; Inter, the site's body face, leads the stack for a device that has it. */
export const BODY = "'Inter','Helvetica Neue',Helvetica,Arial,sans-serif"
/** Headline face: Outfit, the site's headline face, for a device that has it; otherwise the body's own fallbacks, bold (Outfit is not condensed, so Arial Narrow no longer stands in). */
export const HEAD = "'Outfit','Helvetica Neue',Helvetica,Arial,sans-serif"
/** The five sizes an email may use: the headline, the key figure of the summary, the lead sentence, everything read, labels and the footer. Body text is never under 15px, on a phone or a laptop. */
export const SIZES = { headline: 24, key: 20, lead: 16, body: 15, small: 13 } as const
/** The line height that goes with each size. */
export const LINES = { headline: 30, key: 26, lead: 24, body: 22, small: 19 } as const

/** A part of the body: its HTML and its plain-text lines. */
export interface Part {
  html: string
  text: string[]
}

const TNUM = "font-variant-numeric:tabular-nums;font-feature-settings:'tnum'"
const t = (size: number, line: number, color: string, extra = "") => `font-family:${BODY};font-size:${size}px;line-height:${line}px;color:${color};${extra}`
const spacer = (px: number) => `<tr><td height="${px}" style="height:${px}px;font-size:1px;line-height:1px">&nbsp;</td></tr>`
const dot = (text: string) => esc(text)

// ---- text parts -----------------------------------------------------------------------------------------------------------

export const headline = (text: string): Part => ({
  html: `<h1 class="hl" style="margin:0 0 12px;font-family:${HEAD};mso-font-alt:'Arial';font-size:${SIZES.headline}px;line-height:${LINES.headline}px;font-weight:700;color:${C.navy}">${dot(text)}</h1>`,
  text: [text, ""],
})
export const greeting = (line: string): Part => ({ html: `<p class="ink" style="margin:0 0 12px;${t(SIZES.body, LINES.body, C.text)}">${dot(line)}</p>`, text: [line, ""] })
/** The one sentence that says what happened, to which service, at which address. */
export const lead = (text: string): Part => ({ html: `<p class="ink" style="margin:0 0 24px;${t(SIZES.lead, LINES.lead, C.text)}">${dot(text)}</p>`, text: [text, ""] })
export const paragraph = (text: string): Part => ({ html: `<p class="ink" style="margin:0 0 16px;${t(SIZES.body, LINES.body, C.text)}">${dot(text)}</p>`, text: [text, ""] })
/** A paragraph with a phone link inside (the caller escapes what it passes). */
export const paragraphHtml = (inner: string, plain: string): Part => ({ html: `<p class="ink" style="margin:0 0 16px;${t(SIZES.body, LINES.body, C.text)}">${inner}</p>`, text: [plain, ""] })
export const small = (text: string): Part => ({ html: `<p class="q" style="margin:0 0 24px;${t(SIZES.small, LINES.small, C.quiet, "overflow-wrap:anywhere;word-break:break-word")}">${dot(text)}</p>`, text: [text, ""] })

/** A short name standing directly over what it names (a visit's name over its calendar links). */
export const label = (text: string): Part => ({ html: `<p class="ink" style="margin:0 0 2px;${t(SIZES.body, LINES.body, C.text, "font-weight:700")}">${dot(text)}</p>`, text: [text] })

// ---- the summary ----------------------------------------------------------------------------------------------------------

export interface SummaryInput {
  /** what the block lists, when it has no key figure: "Your visits" */
  title?: string
  /** small print inside the block, under the facts: what happens to a row that has no day yet, said once */
  notes?: string[]
  /** the figure a person opened the email for: what is owed, what was paid, when someone comes */
  key?: { label: string; value: string; note?: string }
  /** label and value rows: Invoice, Where, Done */
  facts?: [string, string][]
  /** money rows, each with an optional 14px detail under its name ("2 x $10"), and what comes under them */
  lines?: { label: string; value: string; detail?: string }[]
  totals?: { label: string; value: string }[]
  total?: [string, string]
}

const WRAP = `border:1px solid ${C.border};border-radius:8px;background:${C.cream};border-collapse:separate`

/** The quiet bordered block: the key figure on top, then facts, then the money rows with a ruled bold total. Amounts are right-aligned in tabular figures. */
export function summary(s: SummaryInput): Part {
  const sections: string[] = []
  const text: string[] = []
  if (s.key) {
    sections.push(`<td class="sp" style="padding:20px 20px 16px"><p class="q" style="margin:0 0 4px;${t(SIZES.small, LINES.small, C.quiet)}">${dot(s.key.label)}</p><p class="kf" style="margin:0;${t(SIZES.key, LINES.key, C.navy, `font-weight:700;${TNUM}`)}">${dot(s.key.value)}</p>${s.key.note ? `<p class="ink" style="margin:4px 0 0;${t(SIZES.body, LINES.body, C.text)}">${dot(s.key.note)}</p>` : ""}</td>`)
    text.push(`${s.key.label}: ${s.key.value}${s.key.note ? ` (${s.key.note})` : ""}`)
  }
  if (s.title && !s.key) {
    sections.push(`<td class="sp" style="padding:16px 20px 0"><p class="tr" style="margin:0;${t(SIZES.lead, LINES.lead, C.navy, "font-weight:700")}">${dot(s.title)}</p></td>`)
    text.push(s.title)
  }
  const rule = `border-top:1px solid ${C.border}`
  // a row with nothing to say is left out (Where, while the property has no address)
  const facts = (s.facts ?? []).filter(([, value]) => value)
  if (facts.length) {
    const rows = facts
      .map(([k, v]) => `<tr><td class="k q" width="104" style="width:104px;padding:6px 12px 6px 0;${t(SIZES.small, LINES.body, C.quiet, "vertical-align:top")}">${dot(k)}</td><td class="v ink" style="padding:6px 0;${t(SIZES.body, LINES.body, C.text, `vertical-align:top;${TNUM}`)}">${dot(v)}</td></tr>`)
      .join("")
    const notes = (s.notes ?? []).map((n) => `<p class="q" style="margin:6px 0 4px;${t(SIZES.small, LINES.small, C.quiet)}">${dot(n)}</p>`).join("")
    sections.push(`<td class="sp rl" style="padding:10px 20px 10px;${s.key ? rule : ""}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${notes}</td>`)
    text.push(...facts.map(([k, v]) => `${k}: ${v}`), ...(s.notes ?? []))
  }
  if (s.lines?.length) {
    const money = (extra: string) => t(SIZES.body, LINES.body, C.text, `${extra};${TNUM}`)
    const body = s.lines
      .map((l) => `<tr><td class="ink" style="padding:8px 12px 8px 0;${money("vertical-align:top")}">${dot(l.label)}${l.detail ? `<br><span class="q" style="${t(SIZES.small, LINES.small, C.quiet)}">${dot(l.detail)}</span>` : ""}</td><td class="ink" align="right" style="padding:8px 0;${money("vertical-align:top;white-space:nowrap")}">${dot(l.value)}</td></tr>`)
      .join("")
    const totals = (s.totals ?? [])
      .map((r) => `<tr><td class="q" style="padding:4px 12px 4px 0;${t(SIZES.body, LINES.body, C.quiet, TNUM)}">${dot(r.label)}</td><td class="q" align="right" style="padding:4px 0;${t(SIZES.body, LINES.body, C.quiet, `white-space:nowrap;${TNUM}`)}">${dot(r.value)}</td></tr>`)
      .join("")
    const strong = s.total ? `<tr><td class="ink tr" style="padding:10px 12px 0 0;border-top:2px solid ${C.navy};${t(SIZES.body, LINES.body, C.text, `font-weight:700;${TNUM}`)}">${dot(s.total[0])}</td><td class="ink tr" align="right" style="padding:10px 0 0;border-top:2px solid ${C.navy};${t(SIZES.body, LINES.body, C.text, `font-weight:700;white-space:nowrap;${TNUM}`)}">${dot(s.total[1])}</td></tr>` : ""
    sections.push(`<td class="sp rl" style="padding:12px 20px 14px;${s.key || s.facts?.length ? rule : ""}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${body}${totals}${strong}</table></td>`)
    const width = 44
    const pad = (a: string, b: string) => `${a}${" ".repeat(Math.max(2, width - a.length - b.length))}${b}`
    text.push(...(text.length ? [""] : []), ...s.lines.map((l) => pad(l.label + (l.detail ? ` (${l.detail})` : ""), l.value)), ...(s.totals ?? []).map((r) => pad(r.label, r.value)), ...(s.total ? [pad(s.total[0], s.total[1])] : []))
  }
  const html = `<table role="presentation" class="sum" width="100%" cellpadding="0" cellspacing="0" style="${WRAP}">${sections.map((cell) => `<tr>${cell}</tr>`).join("")}</table>${`<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${spacer(24)}</table>`}`
  return { html, text: [...text, ""] }
}

// ---- actions --------------------------------------------------------------------------------------------------------------

/**
 * The one button: a one-cell table (Outlook paints the cell), 44px tall (12px of padding round a 20px line), filled brand orange with white 15px bold
 * text at 5.0:1, left-aligned, full width on a phone. The label says what happens.
 */
export function button(href: string, label: string): Part {
  return {
    html: `<table role="presentation" class="cta" cellpadding="0" cellspacing="0">${spacer(4)}<tr><td class="btn" style="border-radius:8px;background:${C.primary};mso-padding-alt:12px 28px"><a href="${esc(href)}" style="display:block;min-width:120px;padding:12px 28px;${t(SIZES.body, 20, C.white, "font-weight:700;text-decoration:none;text-align:center")}">${dot(label)}</a></td></tr>${spacer(20)}</table>`,
    text: [`${label}: ${href}`, ""],
  }
}

/** Secondary actions under the button: text links, one per line, never buttons. */
export function links(items: { href: string; label: string }[]): Part {
  if (!items.length) return { html: "", text: [] }
  return {
    html: `<p style="margin:0 0 24px;${t(SIZES.body, 26, C.text)}">${items.map((i) => `<a class="lnk" href="${esc(i.href)}" style="color:${C.primary};font-weight:700;text-decoration:underline">${dot(i.label)}</a>`).join("<br>")}</p>`,
    text: [...items.map((i) => `${i.label}: ${i.href}`), ""],
  }
}

/** What to do when the button does not work, for the one-time sign-in link: the address in its own small block, free to wrap. */
export const fallbackLink = (url: string): Part => ({
  html: `<p class="q" style="margin:0 0 24px;${t(SIZES.small, LINES.small, C.quiet, "overflow-wrap:anywhere;word-break:break-word")}">If the button doesn't work, paste this link into your browser:<br><a class="lnk" href="${esc(url)}" style="color:${C.primary};text-decoration:underline">${dot(url)}</a></p>`,
  text: ["If the button doesn't work, paste this link into your browser:", url, ""],
})

// ---- the frame ------------------------------------------------------------------------------------------------------------

export interface Doc {
  origin: string
  /** the grey line an inbox shows beside the subject: adds to the subject and the headline, never the lead; the frame pads it */
  preheader: string
  title: string
  /** "Hi Andrea,": a greeting line; leave out on a staff email and on the sign-in link */
  greeting?: string
  lead?: string
  parts: Part[]
  /** one sentence saying why this arrived, always */
  why: string
  /** "The Trailhead crew" on every customer email, none on the office's own */
  signOff?: string
  /** the customer's account page for the footer link; left out on the office's own emails */
  accountUrl?: string
  /** marketing only: the opt-out link */
  unsubscribeUrl?: string
  /** the business's details for the footer and the title (Settings, Company settings); absent reads the seed */
  company?: Company
}

const PAD = "&zwnj;&nbsp;".repeat(40)

/** The phone rules and the dark palette. Both are progressive: a client that drops `<style>` still gets the readable light two-column layout from the inline styles. */
const STYLE = `@media (max-width:480px){.px{padding-left:20px!important;padding-right:20px!important}.cta{width:100%!important}.cta td{display:block!important}.k,.v{display:block!important;width:auto!important}.k{padding-bottom:0!important}.v{padding-top:0!important}.hl{font-size:22px!important;line-height:28px!important}}@media (prefers-color-scheme:dark){body,.pg{background:${C.charcoal}!important}.card{background:${C.navy}!important}.hl,.kf,.tr{color:${C.white}!important}.ink{color:${C.cream}!important}.q{color:${C.border}!important}.sum{background:${C.charcoal}!important;border-color:${C.muted}!important}.rl{border-color:${C.muted}!important}.lnk{color:${C.primaryLight}!important}.ft{background:${C.charcoal}!important;border-color:${C.muted}!important}.ft a{color:${C.border}!important}}`

export function compose(d: Doc): { html: string; text: string } {
  const BUSINESS = businessOf(d.company)
  const head = [headline(d.title), ...(d.greeting ? [greeting(d.greeting)] : []), ...(d.lead ? [lead(d.lead)] : []), ...d.parts]
  const footerLinks = [`<a href="${BUSINESS.phoneTel}" style="color:${C.quiet};text-decoration:underline">${esc(BUSINESS.phone)}</a>`, ...(d.accountUrl ? [`<a href="${esc(d.accountUrl)}" style="color:${C.quiet};text-decoration:underline">Your ${ACCOUNT_NAME}</a>`] : [])]
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(BUSINESS.name)}</title><style>${STYLE}</style></head>
<body class="pg" style="margin:0;padding:0;background:${C.stone}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${C.stone}">${esc(d.preheader)}${PAD}</div>
<table role="presentation" class="pg" width="100%" cellpadding="0" cellspacing="0" style="background:${C.stone}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" class="card" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${C.white};border-radius:8px;overflow:hidden">
<tr><td class="px" style="background:${C.white};padding:20px 32px 16px"><a href="${esc(d.origin)}" style="text-decoration:none"><img src="${esc(d.origin)}/images/logo-horizontal-trim.png" alt="${esc(BUSINESS.name)}" width="190" height="59" style="display:block;width:190px;height:59px;border:0"></a></td></tr>
<tr><td style="padding:0;font-size:0;line-height:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="64" height="4" style="width:64px;height:4px;background:${C.accent};font-size:0;line-height:0">&nbsp;</td><td height="4" style="height:4px;background:${C.navy};font-size:0;line-height:0">&nbsp;</td></tr></table></td></tr>
<tr><td class="px" style="padding:32px 32px 8px">${head.map((p) => p.html).join("")}</td></tr>
${d.signOff ? `<tr><td class="px ink" style="padding:0 32px 32px;${t(SIZES.body, LINES.body, C.text)}">${esc(d.signOff)}</td></tr>` : `<tr><td style="padding:0 0 8px"></td></tr>`}
<tr><td class="px ft" style="background:${C.cream};padding:24px 32px;border-top:1px solid ${C.border}">
<p class="q" style="margin:0 0 4px;${t(SIZES.small, LINES.small, C.navy, "font-weight:700")}">${esc(BUSINESS.name)}</p>
<p class="q" style="margin:0 0 12px;${t(SIZES.small, LINES.small, C.quiet)}">${esc(BUSINESS.address)}<br>${footerLinks.join(" &nbsp;|&nbsp; ")}</p>
<p class="q" style="margin:0;${t(SIZES.small, LINES.small, C.quiet)}">${esc(d.why)}${d.unsubscribeUrl ? ` <a href="${esc(d.unsubscribeUrl)}" style="color:${C.quiet};text-decoration:underline">Unsubscribe</a>` : ""}</p>
</td></tr></table></td></tr></table></body></html>`
  const text = [
    ...head.flatMap((p) => p.text),
    ...(d.signOff ? [d.signOff, ""] : []),
    BUSINESS.name, BUSINESS.address, BUSINESS.phone,
    ...(d.accountUrl ? [`Your ${ACCOUNT_NAME}: ${d.accountUrl}`] : []),
    d.why,
    ...(d.unsubscribeUrl ? [`Unsubscribe: ${d.unsubscribeUrl}`] : []),
  ].join("\n")
  return { html, text }
}

/** A customer email: the frame with the customer's greeting, the account link and "The Trailhead crew" filled in. */
export const customerDoc = (d: { origin: string; firstName: string; accountUrl: string; company?: Company }, o: Omit<Doc, "origin" | "greeting" | "accountUrl"> & { signOff?: string }) =>
  compose({ origin: d.origin, greeting: greetingLine(d.firstName), accountUrl: d.accountUrl, signOff: SIGN_OFF, company: d.company, ...o })
