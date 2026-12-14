import { act, renderHook, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useScheduleProto } from "./use-schedule-prototype"
import { buildWalkWorld } from "./walkthrough/visits-data"

// The live Schedule warns with the SERVER's words (`schedule.check`, docs/plans/2026-11-25-scheduler-design.md 7.10), never the browser engine's own list, so the warning and the move's outcome cannot disagree.

beforeEach(() => {
  window.localStorage.clear()
  vi.stubGlobal("matchMedia", vi.fn((q: string) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
})
afterEach(() => vi.unstubAllGlobals())

const world = buildWalkWorld()
const block = world.visits.find((v) => v.start !== null)!
const other = world.people.find((p) => p.id !== block.personId)!

describe("the live Schedule asks the server what a drop breaks", () => {
  it("opens Move anyway? with the server's words, and only those", async () => {
    const check = vi.fn(async () => ["Ryan is off 1:00 to 3:00 pm."])
    const { result } = renderHook(() => useScheduleProto({ world, live: { check } }))
    act(() => result.current.onMove({ id: block.id, day: block.day, personId: other.id, start: 14 * 60, conflict: null }))
    await waitFor(() => expect(result.current.dialog?.kind).toBe("confirm"))
    expect(check).toHaveBeenCalledWith(block.id, { day: block.day, personId: other.id, start: 14 * 60 }, block.minutes)
    expect(result.current.dialog).toMatchObject({ kind: "confirm", problems: ["Ryan is off 1:00 to 3:00 pm."] })
    // nothing was moved while the warning waits
    expect(result.current.state.visits.find((v) => v.id === block.id)).toMatchObject({ personId: block.personId, start: block.start })
  })

  it("a place the server finds clean moves at once, with no warning", async () => {
    const { result } = renderHook(() => useScheduleProto({ world, live: { check: async () => [] } }))
    act(() => result.current.onMove({ id: block.id, day: block.day, personId: other.id, start: 14 * 60, conflict: null }))
    await waitFor(() => expect(result.current.state.visits.find((v) => v.id === block.id)?.personId).toBe(other.id))
    expect(result.current.dialog).toBeNull()
  })

  it("the browser's own engine says nothing on the live page: a clash it would have drawn is the server's call", async () => {
    // the standalone page (no `check`) still warns from the engine; the live page never does
    const { result } = renderHook(() => useScheduleProto({ world, live: { check: async () => [] } }))
    act(() => result.current.onMove({ id: block.id, day: block.day, personId: block.personId, start: block.start! + 30, conflict: "clash" }))
    await waitFor(() => expect(result.current.state.visits.find((v) => v.id === block.id)?.start).toBe(block.start! + 30))
    expect(result.current.dialog).toBeNull()
  })

  it("a block that is not theirs is locked for a tech: no drag, so no refusal", () => {
    const { result } = renderHook(() => useScheduleProto({ world, live: { lockedFor: (personId) => personId !== block.personId } }))
    expect(result.current.live?.lockedFor?.(other.id)).toBe(true)
    expect(result.current.live?.lockedFor?.(block.personId)).toBe(false)
  })
})
