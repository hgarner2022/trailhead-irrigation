import { describe, expect, it } from "vitest"
import { PREFERENCE_REQUEST } from "../messages/fixtures"
import { voiceProblems } from "../messages/voice"
import { preferenceRequestEmail, preferenceRequestText } from "./preference-request"

// The Preference request prototype: the facts only, Hannah's one sentence about scheduling, the three choices from the data model, and "Reply STOP to opt out." only on a number's first text.
const d = PREFERENCE_REQUEST

describe("the preference request text", () => {
  it("says what is asked and the one sentence Hannah allowed, then one link, and nothing else", () => {
    expect(preferenceRequestText(d, { optOut: false })).toBe("Hello from Trailhead Lawn & Irrigation. Tell us when you'd like your fall blowout at 480 Briggs St. We'll schedule it about two weeks before and tell you the day and time. We'll still set a time for you, and you can change it later. Pick when: https://www.trailheadirrigation.com/account/visits/v3?t=def")
  })
  it("says what happens with no answer once, in Hannah's words (Nov 30 2026)", () => {
    expect(preferenceRequestText(d, { optOut: false }).split("We'll still set a time for you, and you can change it later.")).toHaveLength(2)
    expect(preferenceRequestEmail(d).text.split("We'll still set a time for you, and you can change it later.")).toHaveLength(2)
  })
  it("ends with the opt-out line only when it is the first text a number gets", () => {
    expect(preferenceRequestText(d, { optOut: true }).endsWith("Reply STOP to opt out.")).toBe(true)
    expect(preferenceRequestText(d, { optOut: false })).not.toContain("STOP")
  })
  it("follows the voice rules", () => {
    expect(voiceProblems({ channel: "text", words: preferenceRequestText(d, { optOut: true }) })).toEqual([])
  })
})

describe("the preference request email", () => {
  const email = preferenceRequestEmail(d)
  it("names the visit and the street, lists the three choices with their months, and has one button to the visit's page", () => {
    expect(email.subject).toBe("Tell us when you'd like your fall blowout")
    for (const w of ["Early season", "Early October", "Our recommended", "Mid October", "Late season", "Early November", "We'll schedule it about two weeks before and tell you the day and time."]) expect(email.text).toContain(w)
    expect(email.html.match(/class="cta"/g)).toHaveLength(1)
    expect(email.html).toContain(d.chooseUrl)
  })
  it("promises no time, no deadline and no reminder of its own, and follows the voice rules", () => {
    expect(email.text).not.toMatch(/remind|deadline|within|by (tomorrow|today)|free|guarantee/i)
    expect(voiceProblems({ channel: "email", words: `${email.subject}\n${email.text}` })).toEqual([])
  })
})
