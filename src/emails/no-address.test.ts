import { describe, expect, it } from "vitest"
import { ADDRESS_NEEDED, customerStreet } from "@/lib/admin/address-needed"
import { textRyanBody } from "@/lib/portal/words"
import { quoteText } from "@/lib/portal/quote-words"
import { fillTemplate } from "./editable"
import { EMAIL_FIXTURES } from "./fixtures"
import { quoteEmail } from "./quote"

// A property with no address yet: what a customer reads leaves the place out, and never says "Address needed".
describe("a message while the address is needed", () => {
  const address = customerStreet(ADDRESS_NEEDED)
  it("the quote email and text name the service alone", () => {
    const mail = quoteEmail({ ...(EMAIL_FIXTURES.quote as unknown as Parameters<typeof quoteEmail>[0]), address })
    for (const words of [mail.subject, mail.html, mail.text]) {
      expect(words).not.toContain(ADDRESS_NEEDED)
      expect(words).not.toMatch(/ at \.| at ,| at <| at $/)
    }
    expect(mail.text).not.toContain("Where")
    expect(quoteText({ first: "Beth", service: "Christmas lights", address, total: "$1,200", number: "Q-1", link: "x" })).toContain("Your quote for Christmas lights is ready")
  })
  it("the office's own words lose the place with its preposition", () => {
    expect(fillTemplate("{who} is on the way to {address} for your {service}.", { who: "Ryan", address, service: "repair", time: null })).toBe("Ryan is on the way for your repair.")
    expect(fillTemplate("Your {service} at {address} is {day}.", { address, service: "repair", day: "Mon, May 3" })).toBe("Your repair is Mon, May 3.")
  })
  it("Text Ryan says who and what", () => {
    expect(textRyanBody({ name: "Beth Orr", address, service: "Repair", day: null })).toContain("it's Beth Orr about my repair")
  })
})
