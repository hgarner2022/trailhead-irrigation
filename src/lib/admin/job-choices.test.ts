import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import { jobChoicesOf, requestPickOf } from "./requests-quotes"

const rows = (over: Record<string, Partial<{ name: string; active: boolean; price: number | null }>> = {}) => SERVICE_LIST.map((s) => ({ key: s.key, name: s.name, active: true, price: s.price ?? null, ...over[s.key] }))

describe("the Create job picker follows Settings", () => {
  it("lists a service added in Settings, with its own price, and starts on it when the request asked for it", () => {
    const choices = jobChoicesOf([...rows(), { key: "drip-check", name: "Drip check", active: true, price: 80 }])
    expect(choices.at(-1)).toEqual({ key: "drip-check", name: "Drip check", serviceKey: "drip-check", priced: true })
    expect(requestPickOf({ serviceKey: "drip-check" })).toEqual({ key: "drip-check", other: "" })
  })
  it("reads a service's new name, and keeps the short name of one nobody renamed", () => {
    const names = jobChoicesOf(rows({ repair: { name: "Sprinkler fix" } })).map((c) => c.name)
    expect(names).toContain("Sprinkler fix")
    expect(names).not.toContain("Sprinkler repair")
    expect(names).toContain("Spring turn-on")
  })
  it("leaves out a service that is not offered", () => {
    expect(jobChoicesOf(rows({ repair: { active: false } })).some((c) => c.serviceKey === "repair")).toBe(false)
  })
})
