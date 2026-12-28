import { googleCalendarUrl } from "./calendar"
import { bodyOf, capitalFirst, defaultBody, fillTemplate, withoutGreeting, type EditableMessage, type Overrides } from "./editable"
import { ACCOUNT_NAME, visitDoes, businessOf, longDay, noteLine, timeText, whenText, whoIsComing, whoIsComingFirst, type Company } from "./format"
import { textLine, textName } from "@/lib/settings/company"
import { EMAIL_COLORS, button, customerDoc, esc, greetingName, links, paragraph, paragraphHtml, summary, type Part } from "./layout"
import { lastChangeDay } from "@/sms/texts"
import type { RenderedEmail, VisitData } from "./types"

// The four timing emails (the fallback for a customer with no mobile), on the one frame (src/emails/layout.ts). The first sentence of each is the office's to edit
// (Settings › Messages); the subject, headline, greeting, summary, button and sign-off are fixed.

interface Opts {
  templates?: Overrides
}

const WHY = "You are getting this because Trailhead is coming to your property."
const account = `your ${ACCOUNT_NAME}`

/** The editable first sentence, filled from the visit. A saved sentence that opens with its own greeting loses it: the greeting is its own line. */
const intro = (key: EditableMessage["key"], d: VisitData, o?: Opts) => {
  const v = d.visit
  if (key === "date-moved" && v.sameDay === true && v.startTime) return `Your ${v.name} is still ${longDay(v.day)}, now at ${timeText(v.startTime)}.`
  let body = withoutGreeting(bodyOf(o?.templates, key, "email")) || defaultBody(key, "email")
  const name = greetingName(d.firstName)
  // With no usable name a saved "{firstName}, your ..." or "Thanks, {firstName}." loses the placeholder and its comma, never reads "there, your ..."
  if (!name) body = body.replace(/,?\s*\{firstName\}\s*([,.])?/g, (_m, p: string | undefined) => (p === "." ? "." : "")).trim() || defaultBody(key, "email")
  return capitalFirst(fillTemplate(body, { firstName: name ?? "", service: v.name, address: v.address, day: longDay(v.day), time: v.startTime ? timeText(v.startTime) : null, who: whoIsComing(v) }))
}

/** The same calendar links the visit emails carry, as text links. */
export const calendarLinks = (v: VisitData["visit"], company?: Company) => links([{ href: googleCalendarUrl(v, company), label: "Add to Google Calendar" }, { href: v.icsUrl, label: "Add to Apple or Outlook calendar" }])

/** The visit summary: the day and exact time as the key figure, who is coming and where under it. */
export const visitSummary = (v: VisitData["visit"]) => summary({ key: { label: "Your visit", value: whenText(v.day, v.startTime) }, facts: [["Who is coming", whoIsComingFirst(v)], ["Where", v.location]] })

/** The line under the summary and the one button: none and "Open your Trailhead account" the day before (`dayBefore`); "Need to change it? Text Ryan" for a reader with no account (`late`); else the last day to change online, else the account. */
export function visitAsk(d: { signInUrl: string; visit: VisitData["visit"]; company?: Company }, o: { late?: boolean; dayBefore?: boolean } = {}): { ask: Part | null; action: Part } {
  const v = d.visit
  // The day before, the online cut-off has passed: no line about changing (Hannah, Dec 28 2026), and the one button opens the visit.
  if (o.dayBefore) return { ask: null, action: button(v.visitUrl ?? d.signInUrl, `Open your ${ACCOUNT_NAME}`) }
  const BUSINESS = businessOf(d.company)
  const phone = `<a class="lnk" href="${esc(BUSINESS.company.phoneSms)}" style="color:${EMAIL_COLORS.primary};font-weight:700;text-decoration:underline">${esc(BUSINESS.company.textDisplay)}</a>`
  const ask: Part = o.late
    ? paragraphHtml(`Need to change it? ${esc(textName(BUSINESS.company))} at ${phone}.`, textLine(BUSINESS.company))
    : v.visitUrl
      ? paragraph(`Need another day? Last day to change online: ${lastChangeDay(v.day, v.cutoffDays)}.`)
      : paragraph(`Need another day? Change it, or anything else, in ${account}.`)
  const action = o.late ? button(BUSINESS.company.phoneSms, textName(BUSINESS.company)) : v.visitUrl ? button(v.visitUrl, "Change this visit") : button(d.signInUrl, `Open your ${ACCOUNT_NAME}`)
  return { ask, action }
}

function build(d: VisitData, subject: string, title: string, sentence: string, preheader: string, o: { late?: boolean; dayBefore?: boolean } = {}): RenderedEmail {
  const { ask, action } = visitAsk(d, o)
  return { subject, ...customerDoc(d, { preheader, title, lead: sentence, parts: [visitSummary(d.visit), ...(ask ? [ask] : []), action, calendarLinks(d.visit, d.company)], why: WHY }) }
}

export const dateSetEmail = (d: VisitData, o?: Opts): RenderedEmail =>
  build(d, `Your ${d.visit.name} is ${longDay(d.visit.day)}`, `Your ${d.visit.name} is booked`, intro("date-set", d, o), "Add it to your calendar below, or pick another day in your Trailhead account.")

/** What Ryan added to a move: his line, and for a property that must be home the ask to confirm the day. */
const movedSentence = (d: VisitData, o?: Opts) => [intro("date-moved", d, o), noteLine(d.visit.note), d.visit.asked ? "Someone needs to be home, so please confirm that day works, or pick another day in your Trailhead account." : ""].filter(Boolean).join(" ")

export const dateMovedEmail = (d: VisitData, o?: Opts): RenderedEmail =>
  d.visit.sameDay === true && d.visit.startTime
    ? build(d, `Your ${d.visit.name} now has a time`, `Your ${d.visit.name} has a time`, movedSentence(d, o), "Add the time to your calendar below, or pick another day in your Trailhead account.")
    : build(d, `Your ${d.visit.name} moved to ${longDay(d.visit.day)}`, `Your ${d.visit.name} moved`, movedSentence(d, o), "Add the new day to your calendar below, or pick another day in your Trailhead account.")

const doesLine = (v: VisitData["visit"]) => visitDoes(v.name.includes("inspection") ? "inspection" : v.name.includes("blowout") ? "blowout" : "turn-on", whoIsComingFirst(v))

export const dateConfirmEmail = (d: VisitData, o?: Opts): RenderedEmail =>
  build(d, `Your ${d.visit.name} is ${longDay(d.visit.day)}`, `Your ${d.visit.name} is coming up`, `${intro("date-confirm", d, o)} ${doesLine(d.visit)}`, "We remind you again the day before. Pick another day in your Trailhead account if you need to.")

// CP 7 (inventory section 3): with no time the preheader states the fact and promises nothing.
export const dayBeforeEmail = (d: VisitData, o?: Opts): RenderedEmail =>
  build(d, `Tomorrow: your ${d.visit.name}`, `We're coming tomorrow`, intro("day-before", d, o), d.visit.startTime ? `${whoIsComingFirst(d.visit)} will be there at ${timeText(d.visit.startTime)}.` : `${whoIsComingFirst(d.visit)} is coming tomorrow.`, { dayBefore: true })
