import { describe, expect, it } from "vitest"
import { frameLabel, frameSrc, frameWanted, isFieldStory } from "./field-frame"

const base = { title: "Admin/Tech view/My day", width: 1440, pathname: "/iframe.html", search: "?id=x&viewMode=story" }

describe("the field app's phone frame (story chrome)", () => {
  it("frames a field story in a wide window, never at phone width or inside the frame itself", () => {
    expect(frameWanted(base)).toBe(true)
    expect(frameWanted({ ...base, width: 375 })).toBe(false)
    expect(frameWanted({ ...base, search: "?id=x&fieldframe=1" })).toBe(false)
    expect(frameWanted({ ...base, mode: false })).toBe(false)
    expect(frameWanted({ ...base, pathname: "/" })).toBe(false)
  })
  it("leaves the blocks and every office story alone", () => {
    expect(isFieldStory("Admin/Tech view/Blocks/ContactActions")).toBe(false)
    expect(isFieldStory("Admin/Job page, one visit")).toBe(false)
    expect(frameWanted({ ...base, title: "Screens/Schedule" })).toBe(false)
  })
  it("labels the frame and points it at the same story", () => {
    expect(frameLabel("admin")).toBe("Team phone app: Ryan, admin")
    expect(frameLabel(undefined)).toBe("Team phone app: Aaron, tech")
    expect(frameSrc("admin-tech-view-app--x", "/iframe.html")).toBe("/iframe.html?id=admin-tech-view-app--x&viewMode=story&fieldframe=1")
  })
})
