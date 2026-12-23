import { describe, expect, it } from "vitest"
import { SERVICE_LIST } from "@/lib/services"
import { picksOnline, serviceOfVisit } from "./pick-online"

const row = (id: string, kind: string, over: Record<string, unknown> = {}) => ({ id, key: id, kind, active: true, bookable: true, quoteOnly: false, ...over })
const visit = (kind: string, serviceIds: string[] = [], isPass = false) => ({ kind, serviceIds, isPass })

describe("picksOnline", () => {
  it("reads the catalogue as shipped: every kind booked online yes, quoted, off or unknown work no", () => {
    for (const kind of ["turn-on", "inspection", "blowout", "repair", "rachio-install"]) expect(picksOnline(visit(kind), SERVICE_LIST), kind).toBe(true)
    for (const kind of ["install", "consult", "aeration", "lights", "other"]) expect(picksOnline(visit(kind), SERVICE_LIST), kind).toBe(false)
  })
  it("goes by the service the visit's lines name when two services share a kind", () => {
    const list = [row("repair", "repair"), row("repair-large", "repair", { bookable: false, quoteOnly: true })]
    expect(picksOnline(visit("repair", ["repair"]), list)).toBe(true)
    expect(picksOnline(visit("repair", ["repair-large"]), list)).toBe(false)
    // quoted work added to the visit keeps it with the office
    expect(picksOnline(visit("repair", ["repair", "repair-large"]), list)).toBe(false)
    // no line names one: the kind's service booked online
    expect(serviceOfVisit(visit("repair"), [...list].reverse())?.key).toBe("repair")
  })
  it("refuses an inactive or quoted service, and one that is Off online unless a Season Pass holds it", () => {
    expect(picksOnline(visit("inspection", ["a"]), [row("a", "inspection", { active: false })])).toBe(false)
    expect(picksOnline(visit("inspection", ["a"], true), [row("a", "inspection", { active: false })])).toBe(false)
    expect(picksOnline(visit("inspection", ["a"], true), [row("a", "inspection", { quoteOnly: true })])).toBe(false)
    expect(picksOnline(visit("inspection", ["a"]), [row("a", "inspection", { bookable: false })])).toBe(false)
    expect(picksOnline(visit("inspection", ["a"], true), [row("a", "inspection", { bookable: false })])).toBe(true)
  })
})
