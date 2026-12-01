import { describe, expect, it } from "vitest"
import { isEmbedded, loadPlace, phoneSrc, savePlace, type WalkPlace } from "./walk-persist"

const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

describe("the walk keeps its place between Desktop and Phone", () => {
  it("round-trips who, step, stack and the extra screen", () => {
    const s = memory()
    const place: WalkPlace = { who: "ryan", step: "jobs", stack: [{ screen: "jobs" }, { screen: "job", id: "andrea-repair" }], extra: null }
    savePlace(place, s)
    expect(loadPlace(s)).toEqual(place)
  })
  it("ignores nothing, junk and storage that throws", () => {
    expect(loadPlace(memory())).toBeNull()
    expect(loadPlace({ getItem: () => "{nope" })).toBeNull()
    expect(loadPlace({ getItem: () => JSON.stringify({ who: "ryan", stack: [] }) })).toBeNull()
    expect(() => savePlace({ who: "tech", step: null, stack: [{ screen: "home" }], extra: null }, { setItem: () => { throw new Error("blocked") } })).not.toThrow()
  })
  it("the phone view is this same address told it is embedded", () => {
    const src = phoneSrc("http://localhost:6022/iframe.html?id=admin-walkthrough-clickable--laptop&viewMode=story")
    expect(src).toContain("id=admin-walkthrough-clickable--laptop")
    expect(isEmbedded(new URL(src).search)).toBe(true)
    expect(isEmbedded("?id=x")).toBe(false)
  })
})
