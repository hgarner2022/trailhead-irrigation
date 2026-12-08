// @vitest-environment node
import { describe, expect, it } from "vitest"
import { mentions } from "./test-helpers"

describe("mentions", () => {
  const id = "5ea6cbd3-f063-449c-a3fa-50cf6f156974"
  it("finds a token in a text", () => {
    expect(mentions('{"gate":"9999-GATE"}', "9999")).toBe(true)
    expect(mentions('{"id":"c192"}', "c192")).toBe(true)
  })
  it("does not find a short token inside a random id", () => {
    expect(mentions(`{"id":"${id}"}`, "c192")).toBe(false)
    expect(mentions(`{"id":"${id}"}`, "449c")).toBe(false)
    expect(mentions(`{"id":"evt_${id}"}`, "f063")).toBe(false)
  })
  it("finds a whole id", () => {
    expect(mentions(`{"id":"${id}"}`, id)).toBe(true)
    expect(mentions(`{"id":"evt_${id}"}`, id)).toBe(true)
  })
})
