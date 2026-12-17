import { describe, expect, it } from "vitest"
import { contactByOf, reachChannel } from "./reach"

describe("reachChannel", () => {
  it("a customer never asked is reached as before: by text to a mobile, else by email", () => {
    expect(reachChannel({ phone: "+13035550101", email: "a@example.com" })).toBe("text")
    expect(reachChannel({ phone: null, email: "a@example.com" })).toBe("email")
  })
  it("email, when they asked for email and have one", () => {
    expect(reachChannel({ phone: "+13035550101", email: "a@example.com", contactBy: "email" })).toBe("email")
    expect(reachChannel({ phone: "+13035550101", email: null, contactBy: "email" })).toBe("text")
  })
  it("text and both are as before", () => {
    expect(reachChannel({ phone: "+13035550101", email: "a@example.com", contactBy: "text" })).toBe("text")
    expect(reachChannel({ phone: "+13035550101", email: "a@example.com", contactBy: "both" })).toBe("text")
  })
})

describe("contactByOf", () => {
  it("the stored answer", () => {
    expect(contactByOf({ phone: "+13035550101", email: "a@example.com", contactBy: "email" })).toBe("email")
  })
  it("with none stored, what happens today: both, or the one there is", () => {
    expect(contactByOf({ phone: "+13035550101", email: "a@example.com" })).toBe("both")
    expect(contactByOf({ phone: "+13035550101" })).toBe("text")
    expect(contactByOf({ email: "a@example.com" })).toBe("email")
  })
})
