import { describe, expect, it, vi } from "vitest"
import { protoStateOf, type ProtoWorld } from "./design/schedule-prototype-model"
import { createWorldStore } from "./design/schedule-world-store"
import type { VisitActions } from "./visit-actions-types"
import type { DayActions } from "./day-actions-types"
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

describe("the live Schedule's day menu", () => {
  const moved = (ids: string[]) => ({ ok: true as const, data: { moved: ids, failed: [] as { id: string; message: string }[] } })
  function day(over: Partial<DayActions> = {}) {
    const actions = { move: vi.fn(), edit: vi.fn(async () => ok), putBack: vi.fn(async () => ok) } as unknown as VisitActions
    const acts = { close: vi.fn(async () => ok), open: vi.fn(async () => ok), move: vi.fn(async (m: { id: string }[]) => moved(m.map((x) => x.id))), putBack: vi.fn(async (r: { id: string }[]) => moved(r.map((x) => x.id))), ...over } as unknown as DayActions
    const store = liveStore(createWorldStore(() => protoStateOf(world)), { actions, day: acts })
    return { actions, acts, store }
  }

  it("Close this day shows Closed at once and saves it; a refusal opens the day again and says why", async () => {
    const { acts, store } = day()
    store.dispatch({ type: "close-day", day: "2026-11-12" })
    expect(store.getSnapshot().closed).toEqual(["2026-11-12"])
    await settle()
    expect(acts.close).toHaveBeenCalledWith("2026-11-12")
    const refused = day({ close: vi.fn(async () => ({ ok: false as const, message: "This is for an admin" })) })
    refused.store.dispatch({ type: "close-day", day: "2026-11-12" })
    await settle()
    expect(refused.store.getSnapshot().closed).toEqual([])
    expect(refused.store.getSnapshot().toast?.message).toBe("This is for an admin")
  })

  it("Move this day's visits is one call: each visit with its own time and person, texting only when the button said so, with the line", async () => {
    const { acts, actions, store } = day()
    store.dispatch({ type: "move-day", day: "2026-11-12", to: "2026-11-16", notified: true, note: "Rained out today" })
    await settle()
    expect(acts.move).toHaveBeenCalledTimes(1)
    expect(acts.move).toHaveBeenCalledWith([{ id: "v1", personId: RYAN, startTime: "09:00" }, { id: "v2", personId: RYAN, startTime: null }], "2026-11-16", { notify: true, note: "Rained out today" })
    expect(actions.move).not.toHaveBeenCalled()
    // Undo is one call too, and texts again because the move did
    store.dispatch({ type: "undo" })
    await settle()
    expect(acts.putBack).toHaveBeenCalledWith([{ id: "v1", day: "2026-11-12", personId: RYAN, startTime: "09:00", notified: true }, { id: "v2", day: "2026-11-12", personId: RYAN, startTime: null, notified: true }])
  })

  it("a quiet move texts nobody, and into Unscheduled comes back to its day on Undo", async () => {
    const { acts, store } = day()
    store.dispatch({ type: "move-day", day: "2026-11-12", to: null, notified: true })
    await settle()
    expect(acts.move).toHaveBeenCalledWith(expect.any(Array), null, { notify: false })
    expect(store.getSnapshot().visits).toHaveLength(0)
    store.dispatch({ type: "undo" })
    await settle()
    expect(acts.putBack).toHaveBeenCalledWith([{ id: "v1", day: "2026-11-12", personId: RYAN, startTime: "09:00", notified: false }, { id: "v2", day: "2026-11-12", personId: RYAN, startTime: null, notified: false }])
  })

  it("says the API's words for a visit that stayed", async () => {
    const { store } = day({ move: vi.fn(async () => ({ ok: true as const, data: { moved: ["v2"], failed: [{ id: "v1", message: "This visit is complete." }] } })) })
    store.dispatch({ type: "move-day", day: "2026-11-12", to: "2026-11-16" })
    await settle()
    expect(store.getSnapshot().toast?.message).toBe("Andrea Reyes: This visit is complete.")
  })
})
