import { describe, expect, it, vi } from "vitest"
import { protoStateOf, type ProtoWorld } from "./design/schedule-prototype-model"
import { createWorldStore } from "./design/schedule-world-store"
import type { VisitActions } from "./visit-actions-types"
import { hhmm, liveStore } from "./live-schedule-effects"

const RYAN = "p1"
const TECH = "p2"
const world: ProtoWorld = {
  today: "2026-11-12",
  now: { day: "2026-11-12", minutes: 600 },
  people: [],
  visits: [
    { id: "v1", day: "2026-11-12", personId: RYAN, start: 9 * 60, minutes: 60, title: "Briggs St", name: "Andrea", kind: "turn-on", town: "Erie", service: "Spring turn-on" },
    { id: "v2", day: "2026-11-12", personId: RYAN, start: null, minutes: 60, title: "Main St", name: "Dale", kind: "repair", town: "Erie", service: "Repair" },
  ],
  meta: { v1: { customer: "Andrea Reyes", lat: 40, lng: -105 }, v2: { customer: "Dale Fox", lat: 40, lng: -105 }, u1: { customer: "Ben Alder", lat: 40, lng: -105 } },
  unscheduled: [{ id: "u1", customer: "Ben Alder", town: "Erie", service: "Repair", length: "1 h", minutes: 60, kind: "repair", street: "Mulberry St", addedOn: "2026-11-09" }],
  timeOff: [],
}

const ok = { ok: true as const, data: undefined }
function setup(over: Partial<VisitActions> = {}) {
  const actions = { move: vi.fn(async () => ({ ok: true as const, data: { day: null, personId: null, startTime: null } })), edit: vi.fn(async () => ok), putBack: vi.fn(async () => ok), ...over } as unknown as VisitActions
  const base = createWorldStore(() => protoStateOf(world))
  const store = liveStore(base, { actions })
  return { actions, base, store }
}
const settle = () => new Promise((r) => setTimeout(r, 0))

describe("the live Schedule's moves", () => {
  it("a drag to another day keeps the visit's time: it is sent, quietly, with no text", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "move", id: "v1", to: { day: "2026-11-13", personId: RYAN, start: 9 * 60 } })
    await settle()
    expect(actions.move).toHaveBeenCalledWith("v1", "2026-11-13", "09:00", { personId: RYAN, notify: false })
    // the calendar shows it at once, and the toast offers Notify the customer
    expect(store.getSnapshot().visits.find((b) => b.id === "v1")?.day).toBe("2026-11-13")
    expect(store.getSnapshot().toast?.offerNotify).toBe(true)
  })

  it("the Schedule dialog's 'and notify the customer' is the one move that asks the API to text", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "place", jobId: "u1", to: { day: "2026-11-13", personId: TECH, start: 10 * 60 }, notified: true })
    await settle()
    expect(actions.move).toHaveBeenCalledWith("u1", "2026-11-13", "10:00", { personId: TECH, notify: true })
    expect(store.getSnapshot().toast?.offerNotify).toBe(false)
  })

  it("a refused move is put back and the API's words are said", async () => {
    const { store } = setup({ move: vi.fn(async () => ({ ok: false as const, message: "A time you choose is always told to the customer. Move it and text them." })) } as never)
    store.dispatch({ type: "move", id: "v1", to: { day: "2026-11-13", personId: RYAN, start: 9 * 60 } })
    await settle()
    const s = store.getSnapshot()
    expect(s.visits.find((b) => b.id === "v1")?.day).toBe("2026-11-12")
    expect(s.toast?.message).toBe("A time you choose is always told to the customer. Move it and text them.")
    expect(s.toast?.undo).toBeNull()
  })

  it("a resize changes the length through Edit and never texts", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "resize", id: "v1", minutes: 90 })
    await settle()
    expect(actions.edit).toHaveBeenCalledWith("v1", { durationMinutes: 90 })
    expect(actions.move).not.toHaveBeenCalled()
  })

  it("Undo puts the visit back where it was, with no text", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "move", id: "v1", to: { day: "2026-11-13", personId: RYAN, start: 9 * 60 } })
    await settle()
    store.dispatch({ type: "undo" })
    await settle()
    expect(actions.putBack).toHaveBeenCalledWith("v1", { day: "2026-11-12", personId: RYAN, startTime: "09:00", notified: false })
    expect(store.getSnapshot().visits.find((b) => b.id === "v1")?.day).toBe("2026-11-12")
  })

  it("Undo of a placed job sends it back to Unscheduled", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "place", jobId: "u1", to: { day: "2026-11-13", personId: RYAN, start: null }, notified: false })
    await settle()
    store.dispatch({ type: "undo" })
    await settle()
    expect(actions.putBack).toHaveBeenCalledWith("u1", { day: null, personId: null, startTime: null })
  })

  it("nothing but a move, a place, a resize and Undo reaches the API", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "ask-notify", ids: ["v1"] })
    store.dispatch({ type: "dismiss-toast" })
    store.dispatch({ type: "notify-close" })
    await settle()
    expect(actions.move).not.toHaveBeenCalled()
    expect(actions.edit).not.toHaveBeenCalled()
    expect(actions.putBack).not.toHaveBeenCalled()
  })
})

describe("a move the server warned about", () => {
  it("is sent with `confirm` only after the person pressed Move anyway", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "move", id: "v1", to: { day: "2026-11-13", personId: RYAN, start: 10 * 60 }, confirmed: true })
    await settle()
    expect(actions.move).toHaveBeenCalledWith("v1", "2026-11-13", "10:00", { personId: RYAN, notify: false, confirm: true })
  })
  it("a time changed by a drag is sent quietly too: a move never texts on its own", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "move", id: "v1", to: { day: "2026-11-12", personId: RYAN, start: 10 * 60 } })
    await settle()
    expect(actions.move).toHaveBeenCalledWith("v1", "2026-11-12", "10:00", { personId: RYAN, notify: false })
  })
})

describe("hhmm", () => {
  it("writes minutes as the API's time and Any time as null", () => {
    expect(hhmm(9 * 60 + 5)).toBe("09:05")
    expect(hhmm(null)).toBeNull()
  })

  it("Undo of a quiet move texts no one, though an earlier move of that visit told the customer", async () => {
    const { actions, store } = setup()
    store.dispatch({ type: "move", id: "v1", to: { day: "2026-11-13", personId: RYAN, start: 9 * 60 }, notified: true })
    await settle()
    store.dispatch({ type: "move", id: "v1", to: { day: "2026-11-16", personId: RYAN, start: 9 * 60 } })
    await settle()
    store.dispatch({ type: "undo" })
    await settle()
    expect(actions.putBack).toHaveBeenCalledWith("v1", { day: "2026-11-13", personId: RYAN, startTime: "09:00", notified: false })
  })
})
