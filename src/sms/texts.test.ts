import { describe, expect, it } from "vitest"
import { callLine, companyOf } from "@/lib/settings/company"
import { dateConfirmText, dateMovedText, dateSetText, dayBeforeText, invoiceReminderText, invoiceText, onTheWayText, SMS_TEMPLATES, visitCancelledByUsText, visitCancelledText } from "./texts"
import { openText, withoutOpening } from "./opening"
import type { VisitFacts } from "@/emails/format"

const origin = "https://www.trailheadirrigation.com"
const base = { origin, firstName: "Andrea", accountUrl: `${origin}/account`, signInUrl: `${origin}/account/sign-in?email=andrea%40example.com` }
const visit: VisitFacts = { id: "v1", name: "spring turn-on", day: "2027-05-05", startTime: "08:00", who: "Ryan", address: "412 Ash St", location: "412 Ash St, Erie", icsUrl: `${origin}/api/visits/v1/calendar.ics?token=abc` }
const blowout: VisitFacts = { ...visit, name: "fall blowout", day: "2027-10-14" }
const link = `Your Trailhead account: ${origin}/account`
const STOP = "Reply STOP to opt out."
const HEY = "Hey, this is Ryan with Trailhead Lawn & Irrigation."
const HELLO = "Hello from Trailhead Lawn & Irrigation."

describe("the day-of texts, worded as section 4 of the messages design", () => {
  it("date-set opens with who is coming and names the day and the exact time, their name said once", () => {
    expect(dateSetText({ ...base, visit: blowout })).toBe(`${HEY} Your fall blowout is confirmed for Thu, Oct 14 at 8:00 am. ${link} ${STOP}`)
  })
  it("date-set says nothing about who when the visit has no one, and drops the time when there is none", () => {
    expect(dateSetText({ ...base, visit: { ...blowout, who: null, startTime: null } })).toBe(`${HELLO} Your fall blowout is confirmed for Thu, Oct 14. ${link} ${STOP}`)
  })
  it("date-moved", () => {
    expect(dateMovedText({ ...base, visit: { ...blowout, day: "2027-10-21" } })).toBe(`${HEY} Your fall blowout is now Thu, Oct 21 at 8:00 am. ${link} ${STOP}`)
  })
  it("date-moved carries Ryan's line, in plain ASCII, after the words", () => {
    const moved = { ...blowout, day: "2027-10-21", visitUrl: `${origin}/account/visits/v1?t=abc` }
    expect(dateMovedText({ ...base, visit: { ...moved, note: "Rain on the 14th \u2014 sorry!" } })).toBe(`${HEY} Your fall blowout is now Thu, Oct 21 at 8:00 am. Rain on the 14th - sorry! Need a different time? ${moved.visitUrl} ${STOP}`)
    expect(dateMovedText({ ...base, visit: { ...moved, note: "  Gate will be open  " } })).toContain("Gate will be open. Need a different time?")
    expect(dateMovedText({ ...base, visit: { ...moved, note: "   " } })).not.toContain("  ")
  })
  it("date-moved for a property that must be home asks for the YES and still has the signed link", () => {
    const moved = { ...blowout, day: "2027-10-21", startTime: null, asked: true, visitUrl: `${origin}/account/visits/v1?t=abc` }
    expect(dateMovedText({ ...base, visit: { ...moved, note: "Rain on the 14th" } })).toBe(`${HEY} Your fall blowout is now Thu, Oct 21. Rain on the 14th. Reply YES or pick another day: ${moved.visitUrl} ${STOP}`)
    // asked applies to a move only: the day-before text never asks
    expect(dayBeforeText({ ...base, visit: moved })).not.toContain("Reply YES")
  })
  it("date-confirm", () => {
    expect(dateConfirmText({ ...base, visit: blowout })).toBe(`${HEY} Your fall blowout is coming up on Thu, Oct 14 at 8:00 am. ${link} ${STOP}`)
  })
  it("day-before names who is coming, never a truck", () => {
    const t = dayBeforeText({ ...base, visit })
    expect(t).toBe(`Hey, this is Ryan with Trailhead Lawn & Irrigation. I'll see you tomorrow at 8:00 am for your spring turn-on. Need to change it? Text Ryan at (970) 692-7270. ${link} ${STOP}`)
    expect(t).not.toMatch(/truck/i)
  })
  it("day-before gives the number our texts are sent from; a line that says text or call keeps the company's phone", () => {
    const company = companyOf(null, "+15555550100")
    expect(dayBeforeText({ ...base, visit }, { company })).toContain("Need to change it? Text Ryan at (555) 555-0100. ")
    expect(callLine(company)).toBe("Text or call Ryan at (970) 692-7270.")
  })
  it("day-before says we will see you when the visit has no person, with nothing left dangling", () => {
    const t = dayBeforeText({ ...base, visit: { ...visit, who: null } })
    expect(t).toBe(`Hello from Trailhead Lawn & Irrigation. We will see you tomorrow at 8:00 am for your spring turn-on. Need to change it? Text Ryan at (970) 692-7270. ${link} ${STOP}`)
    expect(t).not.toMatch(/will be there|  |, ,/)
  })
  it("on the way names the person and the address", () => {
    expect(onTheWayText({ ...base, visit })).toBe(`Hey, this is Ryan with Trailhead Lawn & Irrigation. I'm on the way to 412 Ash St for your spring turn-on. ${link} ${STOP}`)
    expect(onTheWayText({ ...base, visit: { ...visit, who: null } })).toBe(`Hello from Trailhead Lawn & Irrigation. We're on the way to 412 Ash St for your spring turn-on. ${link} ${STOP}`)
  })
  it("leaves the opt-out line off a number that has had a text before", () => {
    expect(dayBeforeText({ ...base, visit }, { optOut: false })).toBe(`Hey, this is Ryan with Trailhead Lawn & Irrigation. I'll see you tomorrow at 8:00 am for your spring turn-on. Need to change it? Text Ryan at (970) 692-7270. ${link}`)
    expect(dateSetText({ ...base, visit }, { optOut: true }).match(/STOP/g)).toHaveLength(1)
  })
  it("uses the words the office saved, filled the same way", () => {
    const templates = { "day-before:sms": "{who} is coming tomorrow for your {service} at {address}." }
    expect(dayBeforeText({ ...base, visit }, { templates })).toBe(`Hey, this is Ryan with Trailhead Lawn & Irrigation. I'm coming tomorrow for your spring turn-on at 412 Ash St. Need to change it? Text Ryan at (970) 692-7270. ${link} ${STOP}`)
  })
})

describe("the invoice texts", () => {
  const bill = { ...base, invoiceNumber: "INV-2027-0001", visitName: "repair", address: "412 Ash St", lines: [{ name: "Repair", amount: 145 }], amount: 145, tax: 0, total: 145, dueOn: "2027-05-21", payUrl: `${origin}/pay/inv1?token=abc` }
  it("says the amount, the due day and the pay link, in the word invoice", () => {
    expect(invoiceText(bill)).toBe(`${HELLO} Your invoice for the repair is $145, due May 21. You can pay here: ${origin}/pay/inv1?token=abc ${STOP}`)
    expect(invoiceReminderText(bill)).toBe(`Hello from Trailhead Lawn & Irrigation. A quick reminder that $145 for your repair is due May 21. You can pay here: ${origin}/pay/inv1?token=abc ${STOP}`)
    expect(invoiceText(bill).match(/STOP/g)).toHaveLength(1)
    expect(`${invoiceText(bill)} ${invoiceReminderText(bill)}`).not.toMatch(/\bbill|owed|overdue/i)
  })
  it("are the invoice and invoice-reminder templates", () => {
    expect(SMS_TEMPLATES.invoice).toBe(invoiceText)
    expect(SMS_TEMPLATES["invoice-reminder"]).toBe(invoiceReminderText)
  })
})

describe("the visit canceled by us text", () => {
  const d = { ...base, serviceName: "repair", address: "412 Ash St", day: "2027-05-05", paid: 0, visitUrl: `${origin}/account/visits/v1?t=abc` }
  it("says the fact, what was not charged, the phone and the visit's link, and the opt-out line only on a first text", () => {
    expect(visitCancelledByUsText(d)).toBe(`${HELLO} Your repair at 412 Ash St on Wed, May 5 is canceled, and nothing was charged. Text or call Ryan at (970) 692-7270. See your visit: ${origin}/account/visits/v1?t=abc ${STOP}`)
    expect(visitCancelledByUsText(d, { optOut: false })).not.toContain(STOP)
  })
  it("says the money that stays, and puts Ryan's line, made plain and ending in a full stop, after it", () => {
    expect(visitCancelledByUsText({ ...d, paid: 145, note: "Rain on Tuesday" }, { optOut: false })).toContain("is canceled. The $145 you paid stays as it is. Rain on Tuesday. Text or call Ryan at (970) 692-7270.")
  })
  it("is the visit-cancelled-by-us template", () => {
    expect(SMS_TEMPLATES["visit-cancelled-by-us"]).toBe(visitCancelledByUsText)
  })
})

describe("every text", () => {
  const bill = { ...base, invoiceNumber: "INV-2027-0001", visitName: "repair", address: "412 Ash St", lines: [{ name: "Repair", amount: 145 }], amount: 145, tax: 0, total: 145, dueOn: "2027-05-21", payUrl: `${origin}/pay/inv1?token=abc` }
  const all = [
    dateSetText({ ...base, visit }), dateMovedText({ ...base, visit }), dateConfirmText({ ...base, visit }), dayBeforeText({ ...base, visit }), onTheWayText({ ...base, visit }),
    dateSetText({ ...base, visit: { ...visit, who: null } }), dayBeforeText({ ...base, visit: { ...visit, who: null } }),
    invoiceText(bill), invoiceReminderText(bill),
    visitCancelledByUsText({ ...base, serviceName: "repair", address: "412 Ash St", day: "2027-05-05", paid: 0, visitUrl: `${origin}/account/visits/v1?t=abc`, note: "Rain on Tuesday" }),
    visitCancelledByUsText({ ...base, serviceName: "repair", address: "412 Ash St", day: null, paid: 145, visitUrl: `${origin}/account/visits/v1?t=abc` }),
  ]
  it("is plain ASCII, so a part holds 160 characters", () => {
    for (const t of all) expect(t).toMatch(/^[\x20-\x7E]+$/)
  })
  it("has no em dash, no exclamation mark, no pass number and no mention of a pass", () => {
    for (const t of all) {
      expect(t).not.toMatch(/—|!|TH-\d|your pass|season pass/i)
      expect(/^(?:Hey, this is Ryan with|Hello from) Trailhead Lawn & Irrigation\. [A-Z]/.test(t)).toBe(true)
    }
  })
  it("ends every text about a visit with that visit's own signed link: the approved asks on the day texts, See your visit on my way and the cancel note", () => {
    const v = { ...visit, visitUrl: `${origin}/account/visits/v1?t=1900000000.sig` }
    const urlText = `${origin}/account/visits/v1?t=1900000000.sig`
    expect(dateSetText({ ...base, visit: v })).toContain(`at 8:00 am. Need to move it? ${urlText}`)
    expect(dateMovedText({ ...base, visit: v })).toContain(`8:00 am. Need a different time? ${urlText}`)
    // a move that kept its day keeps the words it had
    expect(dateMovedText({ ...base, visit: { ...v, sameDay: true } }, { optOut: false })).toBe(`${HEY} Your spring turn-on is still Wed, May 5, now at 8:00 am. Doesn't work? Pick another day: ${urlText}`)
    // the day-before text is past the online cut-off: it sends the customer to Ryan, never to another day
    expect(dayBeforeText({ ...base, visit: v })).toContain(`Need to change it? Text Ryan at (970) 692-7270. Here are the details: ${urlText}`)
    expect(dayBeforeText({ ...base, visit: v })).not.toMatch(/pick another day/i)
    expect(dayBeforeText({ ...base, visit })).toContain("Need to change it? Text Ryan at (970) 692-7270. Your Trailhead account:")
    // the two-week text keeps its ask and says the last day to change online (the Monday before a Wednesday visit)
    expect(dateConfirmText({ ...base, visit: v })).toContain(`Need to move it? You can until Mon, May 3: ${urlText}`)
    // two closed days (Settings › Services, "Changes online") move the last day one earlier
    expect(dateConfirmText({ ...base, visit: { ...v, cutoffDays: 2 } })).toContain(`Need to move it? You can until Sun, May 2: ${urlText}`)
    expect(onTheWayText({ ...base, visit: v })).toContain(`See your visit: ${urlText}`)
    expect(visitCancelledText({ ...base, serviceName: "spring turn-on", address: "412 Ash St", day: "2027-05-05", paid: 0, visitUrl: urlText })).toContain(`See your visit: ${urlText}`)
    // without a signed link (an older row) it is the plain account link
    expect(dateSetText({ ...base, visit })).toContain(link)
  })
  it("no text asks twice: at most one question mark in any text, with or without a signed link, and for a move that asks for the YES", () => {
    const signed = { ...visit, visitUrl: `${origin}/account/visits/v1?t=1900000000.sig` }
    const count = (t: string) => t.replace(/https?:\S+/g, "").match(/\?/g)?.length ?? 0
    // the approved wordings: one ask on the day texts, none on my way
    expect([dateSetText, dateMovedText, dateConfirmText, dayBeforeText, onTheWayText].map((text) => count(text({ ...base, visit: signed })))).toEqual([1, 1, 1, 1, 0])
    for (const v of [visit, signed, { ...signed, sameDay: true }, { ...signed, asked: true, note: "Rain on the 14th" }]) {
      for (const t of [dateSetText({ ...base, visit: v }), dateMovedText({ ...base, visit: v }), dateConfirmText({ ...base, visit: v }), dayBeforeText({ ...base, visit: v }), onTheWayText({ ...base, visit: v })]) {
        expect(count(t), t).toBeLessThanOrEqual(1)
      }
    }
    // the shipped moved and two-weeks-out bodies end in a statement; the one ask is the link line
    expect(dateMovedText({ ...base, visit: signed })).toContain("8:00 am. Need a different time?")
    expect(dateConfirmText({ ...base, visit: signed })).not.toContain("Need another day?")
  })
  it("names the account in the words of the portal design", () => {
    for (const t of all.slice(0, 7)) expect(t).toContain("Your Trailhead account: ")
  })
})

describe("the business's details come from Settings, Company settings", () => {
  it("a saved phone and first name reach the day-before text and the canceled-by-us text", async () => {
    const { companyOf } = await import("@/lib/settings/company")
    const company = companyOf({ phone: "+13035550199", contactName: "Sam" })
    expect(SMS_TEMPLATES["day-before"]({ ...base, visit }, { company })).toContain("Need to change it? Text Sam at (303) 555-0199.")
    expect(SMS_TEMPLATES["day-before"]({ ...base, visit }, { company })).not.toContain("692-7270")
    // at the seed the words are what they always were
    expect(SMS_TEMPLATES["day-before"]({ ...base, visit }, {})).toContain("Need to change it? Text Ryan at (970) 692-7270.")
  })
})

describe("the opening", () => {
  const signed = { ...visit, visitUrl: `${origin}/account/visits/v1?t=abc` }
  it("says the name saved in Settings, on every kind", async () => {
    const { companyOf } = await import("@/lib/settings/company")
    const company = companyOf({ textsName: "Front Range Sprinklers" })
    const bill = { ...base, invoiceNumber: "INV-1", visitName: "repair", address: "412 Ash St", lines: [], amount: 145, tax: 0, total: 145, dueOn: "2027-05-21", payUrl: `${origin}/pay/inv1` }
    const quote = { ...base, serviceName: "installation", address: "675 Moffat St", number: "Q-1", lines: [], total: 4000, quoteUrl: `${origin}/quote/Q-1` }
    const canceled = { ...base, serviceName: "repair", address: "412 Ash St", day: "2027-05-05", paid: 0, visitUrl: signed.visitUrl }
    for (const [kind, text] of Object.entries(SMS_TEMPLATES)) {
      const data = kind.startsWith("quote") ? quote : kind.startsWith("invoice") ? bill : kind.startsWith("visit-cancelled") ? canceled : { ...base, visit: signed }
      expect((text as (d: unknown, o: unknown) => string)(data, { company }), kind).toMatch(/^(?:Hey, this is Ryan with|Hello from) Front Range Sprinklers\. [A-Z]/)
    }
  })
  it("refuses a name that would break the opening and reads the seed instead", async () => {
    const { companyOf, companyProblem } = await import("@/lib/settings/company")
    for (const bad of ["", "Trailhead Inc.", "Trailhead!", "Caf\u00e9", "x".repeat(41)]) {
      expect(companyProblem("textsName", bad), bad).not.toBeNull()
      expect(companyOf({ textsName: bad }).textsName).toBe("Trailhead Lawn & Irrigation")
    }
  })
  it("is the company's own name when no other is saved, in letters a text can carry", async () => {
    const { companyOf, companySettingsOf } = await import("@/lib/settings/company")
    expect(companyOf({ name: "Front Range Sprinklers, Inc." }).textsName).toBe("Front Range Sprinklers, Inc")
    // saving the whole company does not freeze the old name into the texts
    expect(companySettingsOf(companyOf({}))).not.toHaveProperty("textsName")
    expect(companySettingsOf(companyOf({ textsName: "Trailhead Sprinklers" }))).toMatchObject({ textsName: "Trailhead Sprinklers" })
  })
  it("names the person on the visit even before the customer is told who comes, and never twice", () => {
    const early = { ...signed, who: null, person: "Aaron" }
    const at = (text: typeof dateSetText) => text({ ...base, visit: early }, { optOut: false })
    for (const text of [dateSetText, dateMovedText, dateConfirmText, dayBeforeText, onTheWayText]) {
      expect(at(text)).toMatch(/^Hey, this is Aaron with Trailhead Lawn & Irrigation\. /)
      expect(at(text).match(/Aaron/g)).toHaveLength(1)
    }
    expect(at(dayBeforeText)).toContain("I'll see you tomorrow at 8:00 am")
    expect(at(onTheWayText)).toContain("I'm on the way to 412 Ash St")
  })
  it("says Hello when nobody is on the visit, and the person's name on a canceled visit that had one", () => {
    const nobody = { ...signed, who: null }
    for (const text of [dateSetText, dateMovedText, dateConfirmText, dayBeforeText, onTheWayText]) expect(text({ ...base, visit: nobody })).toMatch(/^Hello from Trailhead Lawn & Irrigation\. /)
    const canceled = { ...base, serviceName: "repair", address: "412 Ash St", day: "2027-05-05", paid: 0, visitUrl: signed.visitUrl }
    for (const text of [visitCancelledText, visitCancelledByUsText]) {
      expect(text({ ...canceled, person: "Aaron" })).toMatch(/^Hey, this is Aaron with .+ Your repair at/)
      expect(text(canceled)).toMatch(/^Hello from .+ Your repair at/)
    }
  })
  it("a saved sentence works under both openings: first person when the opening names them, we when no one is on the visit", () => {
    const say = (body: string, person: string | null) => dateSetText({ ...base, visit: { ...signed, who: null, person } }, { optOut: false, templates: { "date-set:sms": body } })
    // a body that names who is coming, as the office may have saved
    const old = "Your {service} is confirmed for {day} at {time}, and {who} will be there."
    expect(say(old, "Aaron")).toContain("at 8:00 am, and I'll be there. Need to move it?")
    expect(say(old, null)).toContain("at 8:00 am. Need to move it?")
    expect(say("{who} can come {day}. {who} has the parts.", "Aaron")).toContain("I can come Wed, May 5. I have the parts.")
    expect(say("Your visit with {who} is {day}.", "Aaron")).toContain("Your visit with Aaron is Wed, May 5.")
  })
  it("carries an accented name in plain letters", () => {
    expect(openText("your repair is Friday.", undefined, "Zo\u00eb")).toBe("Hey, this is Zoe with Trailhead Lawn & Irrigation. Your repair is Friday.")
    expect(withoutOpening("Hey, this is Zoe with Trailhead Lawn & Irrigation. Your repair is Friday.")).toBe("Your repair is Friday.")
  })
  it("comes off again, today's and the one from before", () => {
    expect(withoutOpening("Hello from Front Range Sprinklers. Your repair is now Mon.")).toBe("Your repair is now Mon.")
    expect(withoutOpening("Trailhead: your repair moved.")).toBe("your repair moved.")
    expect(withoutOpening("Running late.")).toBe("Running late.")
  })
  it("leaves words that start with a link as they are", () => {
    expect(openText("https://x.test/l/abc")).toBe("Hello from Trailhead Lawn & Irrigation. https://x.test/l/abc")
  })
  it("a sentence saved under the old opening starts with a capital, and loses a hello of its own", () => {
    const say = (body: string) => dateSetText({ ...base, visit: signed }, { optOut: false, templates: { "date-set:sms": body } })
    expect(say("your {service} is on {day}.")).toMatch(/^Hey, this is Ryan with Trailhead Lawn & Irrigation\. Your spring turn-on is on Wed, May 5\. Need to move it\? /)
    expect(say("Hi there, your {service} is on {day}.")).toMatch(/^Hey, this is Ryan with Trailhead Lawn & Irrigation\. Your spring turn-on is on/)
  })
})

describe("the canceled text", () => {
  const d = { ...base, serviceName: "repair", address: "480 Briggs St", day: "2026-12-31", paid: 0, visitUrl: `${origin}/account/visits/v1?t=abc` }
  it("joins the nothing-charged words to the fact, and keeps money that was paid as its own sentence", () => {
    expect(visitCancelledText(d, { optOut: false })).toBe(`${HELLO} Your repair at 480 Briggs St on Thu, Dec 31 is canceled, and nothing was charged. See your visit: ${d.visitUrl}`)
    expect(visitCancelledText({ ...d, paid: 145 }, { optOut: false })).toContain("is canceled. The $145 you paid stays as it is. See your visit:")
  })
})

describe("the quote texts", () => {
  const q = { ...base, serviceName: "installation", address: "675 Moffat St", number: "Q-2027-0007", lines: [], total: 4000, quoteUrl: `${origin}/l/abcd2345` } as never
  it("are the approved words", () => {
    expect(SMS_TEMPLATES.quote(q, { optOut: false })).toBe(`${HELLO} Your quote for installation at 675 Moffat St is ready: $4,000. Take a look and approve here: ${origin}/l/abcd2345`)
    expect(SMS_TEMPLATES["quote-reminder"](q, { optOut: false })).toBe(`Hello from Trailhead Lawn & Irrigation. A reminder about your quote for installation at 675 Moffat St, $4,000. Approve or decline here: ${origin}/l/abcd2345`)
  })
})
