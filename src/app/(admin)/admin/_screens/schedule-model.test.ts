import { describe, expect, it } from "vitest"
import fixture from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { trayItems } from "./schedule-model"

const snapshot = fixture as AdminData

describe("the Unscheduled list", () => {
  it("lists every job of an active pass with no day, earliest window first, earlier preferences first", () => {
    const items = trayItems(snapshot)
    expect(items.length).toBeGreaterThan(10)
    expect(items.every((i) => i.passId)).toBe(true)
    expect(items.some((i) => i.window === "Open job")).toBe(false)
    const keys = items.map((i) => i.sortKey)
    expect([...keys].sort()).toEqual(keys)
    const cancelled = snapshot.passes.find((p) => p.status === "cancelled")!
    expect(items.some((i) => i.passId === cancelled.id)).toBe(false)
    const done = snapshot.passes[0].visits.find((v) => v.completedAt)!
    expect(items.some((i) => i.passId === snapshot.passes[0].id && i.kind === done.kind)).toBe(false)
  })

  it("lists a one-off job's visit with no day (pass or not), first, with no window", () => {
    const oneOff: import("@/lib/admin/types").Visit = { id: "v-repair", clientId: "c1", clientName: "Nora Ortiz", town: "Erie", kind: "repair", status: "unscheduled", isPass: false, jobberUrl: "", jobId: "j-repair" }
    const dated = { ...oneOff, id: "v-dated", status: "scheduled" as const, startAt: "2027-05-03T14:00:00Z", scheduledOn: "2027-05-03" }
    const canceled = { ...oneOff, id: "v-gone", status: "cancelled" as const }
    const feed = { ...oneOff, id: "v-feed", jobId: undefined }
    const items = trayItems({ visits: [...snapshot.visits, oneOff, dated, canceled, feed], passes: snapshot.passes })
    expect(items[0]).toMatchObject({ id: "v-repair", clientName: "Nora Ortiz", kind: "repair", window: "" })
    expect(items.filter((i) => !i.passId).map((i) => i.id)).toEqual(["v-repair"])
    expect(items).toHaveLength(trayItems(snapshot).length + 1)
    // Placed since the data was read, it leaves the list.
    expect(trayItems({ visits: [{ ...oneOff, startAt: "2027-05-03T14:00:00Z" }], passes: [] })).toEqual([])
  })

  it("never lists a pending pass's jobs, a job that has a day, or a canceled pass's jobs", () => {
    const pending = snapshot.passes.find((p) => p.status === "pending")!
    expect(pending.visits.every((v) => v.scheduledAt || v.window)).toBe(true)
    const items = trayItems(snapshot)
    expect(items.some((i) => i.passId === pending.id)).toBe(false)
    // Every item is a pass visit with no day: the tray and the Passes panel read the same row.
    const noDay = new Set(snapshot.passes.filter((p) => p.status === "active").flatMap((p) => p.visits.filter((v) => !v.scheduledAt && !v.completedAt).map((v) => `${p.id}:${v.kind}`)))
    expect(new Set(items.map((i) => `${i.passId}:${i.kind}`))).toEqual(noDay)
    // The same pass visit with a day, or on the pending pass, drops out.
    const dated = { ...snapshot, passes: snapshot.passes.map((p) => (p.id === items[0].passId ? { ...p, visits: p.visits.map((v) => (v.kind === items[0].kind ? { ...v, scheduledAt: "2027-05-03T16:00:00Z", scheduledOn: "2027-05-03" } : v)) } : p)) }
    expect(trayItems(dated)).toHaveLength(items.length - 1)
    expect(trayItems({ ...snapshot, passes: snapshot.passes.map((p) => ({ ...p, status: "pending" as const })) })).toEqual([])
  })

  it("uses the visit's own id when the pass carries it, so Place moves the real visit", () => {
    const withIds = { ...snapshot, passes: snapshot.passes.map((p) => ({ ...p, visits: p.visits.map((v) => ({ ...v, id: `${p.id}-${v.kind}` })) })) }
    expect(trayItems(withIds).every((i) => i.id === `${i.passId}-${i.kind}`)).toBe(true)
  })
})
