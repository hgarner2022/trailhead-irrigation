import { googleCalendarUrl } from "./calendar"
import { ACCOUNT_NAME, ADD_CARD_LINE, RYAN_DOES, atVisitMoneyLine, dollars, moneyLine, whenText } from "./format"
import { lineRows } from "./account-messages"
import { button, customerDoc, esc, greetingName, links, paragraph, summary, type Part } from "./layout"
import type { PurchaseConfirmationData, RenderedEmail } from "./types"

/** The one email whose sign-off is the tagline: the start of the season. */
const PURCHASE_SIGN_OFF = "Less time in the yard. More time on the trail."
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`

export function purchaseConfirmationEmail(d: PurchaseConfirmationData): RenderedEmail {
  // Never "your days are set" while a visit has no day: those are Ryan's to set.
  const allDated = d.visits.every((v) => v.visit)
  // A pass sold by the office: no card and no link means the money comes at each visit; a link means the card is still to be added.
  const addCard = !d.cardLast4 && d.cardUpdateUrl ? d.cardUpdateUrl : null
  const money = !d.cardLast4 && !addCard ? atVisitMoneyLine(d.visits) : moneyLine(d.visits, d.cardLast4)
  const lines = d.lines ?? []
  const name = greetingName(d.firstName)
  const image: Part = {
    html: `<p style="margin:0 0 24px"><a href="${esc(d.signInUrl)}"><img src="${esc(d.passImageUrl)}" width="536" alt="Season Pass ${d.season}${name ? ` for ${esc(name)}` : ""}, ${esc(d.town)}" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:8px"></a></p>`,
    text: [],
  }
  const visits: Part[] = d.visits.map((v) => {
    const day = v.visit ? whenText(v.visit.day, v.visit.startTime) : v.fallback
    const block = summary({ key: { label: capital(v.name), value: day, note: v.note }, facts: v.visit ? [["What Ryan does", RYAN_DOES[v.kind]]] : [] })
    const cal = v.visit ? links([{ href: googleCalendarUrl(v.visit), label: "Add to Google Calendar" }, { href: v.visit.icsUrl, label: "Add to Apple or Outlook calendar" }]) : { html: "", text: [] }
    return { html: block.html + cal.html, text: [...block.text, ...cal.text] }
  })
  const out = customerDoc(d, {
    preheader: "We haven't charged you today. Your days and what you pay are below.",
    title: `Welcome to the ${d.season} season`,
    lead: `Your Season Pass for ${d.town} is reserved for ${d.season}. ${allDated ? "Here are your days." : "Ryan sets the days that are missing and we text them to you."}`,
    parts: [
      image,
      ...visits,
      ...(d.address ? [summary({ facts: [["Where", d.address]] })] : []),
      ...(lines.length ? [summary({ lines: lineRows(lines), total: ["Season total", dollars(lines.reduce((sum, l) => sum + l.amount, 0))] })] : []),
      paragraph(money),
      ...(addCard ? [paragraph(ADD_CARD_LINE)] : []),
      addCard ? button(addCard, "Add your card") : button(d.signInUrl, `Open your ${ACCOUNT_NAME}`),
      ...(addCard ? [links([{ href: d.signInUrl, label: `Open your ${ACCOUNT_NAME}` }])] : []),
    ],
    why: `You are getting this because you bought Season Pass ${d.passNumber}.`,
    signOff: PURCHASE_SIGN_OFF,
  })
  return { subject: `Your ${d.season} Season Pass is reserved`, ...out }
}
