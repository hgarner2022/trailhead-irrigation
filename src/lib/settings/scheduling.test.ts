import { describe, expect, it } from "vitest"
import { startEveryOf } from "./scheduling"

describe("startEveryOf (settings.startEvery)", () => {
  it("is every 15 minutes for a blowout and names no other kind until someone saves one", () => {
    expect(startEveryOf(undefined)).toEqual({ blowout: 15 })
    expect(startEveryOf({})).toEqual({ blowout: 15 })
  })
  it("lays the saved kinds over that", () => {
    expect(startEveryOf({ startEvery: { repair: 20 } })).toEqual({ blowout: 15, repair: 20 })
    expect(startEveryOf({ startEvery: { blowout: 30 } })).toEqual({ blowout: 30 })
  })
  it("ignores a step that is not 10, 15, 20, 30 or 60", () => {
    expect(startEveryOf({ startEvery: { blowout: 0, repair: 7 } as never })).toEqual({ blowout: 15 })
  })
})
