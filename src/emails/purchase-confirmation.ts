import { googleCalendarUrl } from "./calendar"
import { ACCOUNT_NAME, ADD_CARD_LINE, atVisitMoneyLine, dollars, moneyLine, whenText, whoIsComingFirst } from "./format"
import { lineRows } from "./account-messages"
import { SCHEDULE_NOTE, SCHEDULE_NOTE_EACH } from "@/lib/booking/pass-words"
import { NOT_SCHEDULED } from "@/lib/portal/preference-words"
import { button, customerDoc, esc, greetingName, label, links, paragraph, summary, type Part } from "./layout"
import type { PurchaseConfirmationData, RenderedEmail } from "./types"

/** The one email whose sign-off is the tagline: the start of the season. */
const PURCHASE_SIGN_OFF = "Less time in the yard. More time on the trail."
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`

/**
 * The pass card in the email: the 1280 by 800 picture (`renderPassImage`) shown at most 440px wide, so a phone and a laptop both get more than two pixels of picture for every pixel
 * drawn and nothing is ever scaled up. The width and height are both stated, so the mail client holds the right shape (8 by 5) before the picture arrives. Email clients run no CSS
 * effects, so this is the card's still picture; the shimmer is on the account's pass page.
 */
export const PASS_IMAGE_SHOWN = { width: 440, height: 275 }

/**
 * The Season Pass confirmation, built like the booking form's Booked screen for a pass (the owner, Dec 26 2026): one headline, one sentence, the card, ONE "Your visits" block with a line
 * per visit (its day and exact time, else its preference in the account's words), where, who is coming once a visit has a day, then the season's money rows and when the card is charged.
 * The pass number is in the footer.
 */
export function purchaseConfirmationEmail(d: PurchaseConfirmationData): RenderedEmail {
  // A pass sold by the office: no card and no link means the money comes at each visit; a link means the card is still to be added.
  const addCard = !d.cardLast4 && d.cardUpdateUrl ? d.cardUpdateUrl : null
  const money = !d.cardLast4 && !addCard ? atVisitMoneyLine(d.visits) : moneyLine(d.visits, d.cardLast4)
  const lines = d.lines ?? []
  const name = greetingName(d.firstName)
  const image: Part = {
    html: `<p style="margin:0 0 24px"><a href="${esc(d.signInUrl)}"><img src="${esc(d.passImageUrl)}" width="${PASS_IMAGE_SHOWN.width}" height="${PASS_IMAGE_SHOWN.height}" alt="Season Pass ${d.season}${name ? ` for ${esc(name)}` : ""}, ${esc(d.town)}" style="display:block;width:100%;max-width:${PASS_IMAGE_SHOWN.width}px;height:auto;border:0;border-radius:8px"></a></p>`,
    text: [],
  }
  const dated = d.visits.flatMap((v) => (v.visit ? [v.visit] : []))
  // One line per visit: the day and exact time, else the preference it holds, else (no day and no preference: an office sale, a day nobody could pick) the account's "Not scheduled yet".
  const rows = d.visits.map((v): [string, string] => [capital(v.name), v.visit ? whenText(v.visit.day, v.visit.startTime) : v.preference ? `Preference: ${v.preference}` : NOT_SCHEDULED])
  const waiting = d.visits.filter((v) => !v.visit && v.preference).length
  // what happens to a visit that is not scheduled, said once however many there are
  const unset = [...new Set(d.visits.flatMap((v) => (!v.visit && !v.preference && v.fallback ? [v.fallback] : [])))]
  const who = [...new Set(dated.map(whoIsComingFirst))]
  const visits = summary({
    title: "Your visits",
    facts: [...rows, ...(d.address ? ([["Where", `${d.address}, ${d.town}`]] as [string, string][]) : []), ...(who.length === 1 ? ([["Who is coming", who[0]!]] as [string, string][]) : [])],
    // said once, however many visits wait on a preference; a day that filled up says so under the list
    notes: [...(waiting ? [waiting > 1 ? SCHEDULE_NOTE_EACH : SCHEDULE_NOTE] : []), ...unset, ...d.visits.flatMap((v) => (v.note ? [v.note] : []))],
  })
  // The calendar links of each visit with a day; with two the visit's name stands over its own pair.
  const calendar: Part[] = dated.flatMap((v) => [
    ...(dated.length > 1 ? [label(capital(v.name))] : []),
    links([{ href: googleCalendarUrl(v, d.company), label: "Add to Google Calendar" }, { href: v.icsUrl, label: "Add to Apple or Outlook calendar" }]),
  ])
  const out = customerDoc(d, {
    preheader: "We haven't charged you today. Your visits and what you pay are below.",
    title: `Welcome to the ${d.season} season`,
    lead: `Your Season Pass for ${d.town} is reserved for ${d.season}.`,
    parts: [
      image,
      visits,
      ...(lines.length ? [summary({ lines: lineRows(lines), total: ["Season total", dollars(lines.reduce((sum, l) => sum + l.amount, 0))] })] : []),
      paragraph(money),
      ...(addCard ? [paragraph(ADD_CARD_LINE)] : []),
      addCard ? button(addCard, "Add your card") : button(d.signInUrl, `Open your ${ACCOUNT_NAME}`),
      ...(addCard ? [links([{ href: d.signInUrl, label: `Open your ${ACCOUNT_NAME}` }])] : []),
      ...calendar,
    ],
    why: `You are getting this because you bought Season Pass ${d.passNumber}.`,
    signOff: PURCHASE_SIGN_OFF,
  })
  return { subject: `Your ${d.season} Season Pass is reserved`, ...out }
}
