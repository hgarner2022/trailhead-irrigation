import { afterEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { CHECKLISTS } from "@/lib/checklists"
import { fakeChecklistActions, rowsFor, VISIT } from "./checklist-fixture"
import { NOTE_SAVE_MS, VisitChecklist } from "./VisitChecklist"

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const repair = (done = 1) => rowsFor(CHECKLISTS.repair!, done)

describe("VisitChecklist", () => {
  it("is not drawn without actions (the catalog), and reads the visit's items when it mounts", async () => {
    const { container, unmount } = render(<VisitChecklist visitId={VISIT} />)
    expect(container).toBeEmptyDOMElement()
    unmount()
    const fake = fakeChecklistActions({ rows: repair(2) })
    render(<VisitChecklist visitId={VISIT} actions={fake.actions} />)
    expect(await screen.findByRole("heading", { name: "Checklist · 2 of 5" })).toBeInTheDocument()
    expect(fake.calls.list).toEqual([VISIT])
  })

  it("ticks at once, then keeps what the API answered", async () => {
    const fake = fakeChecklistActions({ rows: repair(0), delay: 20 })
    render(<VisitChecklist visitId={VISIT} actions={fake.actions} />)
    fireEvent.click(await screen.findByRole("checkbox", { name: "Find the problem" }))
    expect(screen.getByRole("heading", { name: "Checklist · 1 of 5" })).toBeInTheDocument()
    await waitFor(() => expect(fake.calls.update).toEqual([{ id: "item-1", change: { done: true } }]))
    await waitFor(() => expect(screen.getByText("Ryan")).toBeInTheDocument())
    fireEvent.click(screen.getByRole("checkbox", { name: "Find the problem" }))
    await waitFor(() => expect(screen.getByRole("heading", { name: "Checklist · 0 of 5" })).toBeInTheDocument())
    expect(fake.calls.update.at(-1)).toEqual({ id: "item-1", change: { done: false } })
  })

  it("puts the box back and shows the API's words when a tick is refused", async () => {
    const fake = fakeChecklistActions({ rows: repair(0), tickRefusal: { id: "item-2", message: "This visit was canceled" } })
    render(<VisitChecklist visitId={VISIT} actions={fake.actions} />)
    fireEvent.click(await screen.findByRole("checkbox", { name: "Fix small problems where we can" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("This visit was canceled")
    expect(screen.getByRole("checkbox", { name: "Fix small problems where we can" })).not.toBeChecked()
    expect(screen.getByRole("heading", { name: "Checklist · 0 of 5" })).toBeInTheDocument()
  })

  it("saves a note once, about 600 ms after the last keystroke, and clears it when emptied", async () => {
    const fake = fakeChecklistActions({ rows: repair(0) })
    render(<VisitChecklist visitId={VISIT} actions={fake.actions} />)
    await screen.findByRole("heading", { name: /Checklist/ })
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole("button", { name: "Add a note to Find the problem" }))
    const box = screen.getByRole("textbox", { name: "Note for Find the problem" })
    fireEvent.change(box, { target: { value: "Cr" } })
    await act(async () => { await vi.advanceTimersByTimeAsync(NOTE_SAVE_MS - 100) })
    fireEvent.change(box, { target: { value: "Cracked head" } })
    await act(async () => { await vi.advanceTimersByTimeAsync(NOTE_SAVE_MS - 100) })
    expect(fake.calls.update).toEqual([])
    await act(async () => { await vi.advanceTimersByTimeAsync(200) })
    expect(fake.calls.update).toEqual([{ id: "item-1", change: { note: "Cracked head" } }])
    expect(box).toHaveValue("Cracked head")
    fireEvent.change(box, { target: { value: "  " } })
    await act(async () => { await vi.advanceTimersByTimeAsync(NOTE_SAVE_MS + 10) })
    expect(fake.calls.update.at(-1)).toEqual({ id: "item-1", change: { note: null } })
  })

  it("sends a note that was still waiting when the card goes away", async () => {
    const fake = fakeChecklistActions({ rows: repair(0) })
    const { unmount } = render(<VisitChecklist visitId={VISIT} actions={fake.actions} />)
    await screen.findByRole("heading", { name: /Checklist/ })
    fireEvent.click(screen.getByRole("button", { name: "Add a note to Run every zone" }))
    fireEvent.change(screen.getByRole("textbox", { name: "Note for Run every zone" }), { target: { value: "Zone 4 slow" } })
    unmount()
    await waitFor(() => expect(fake.calls.update).toEqual([{ id: "item-0", change: { note: "Zone 4 slow" } }]))
  })

  it("uploads a photo for one item with the visit's own flow, then shows it on that item", async () => {
    const fake = fakeChecklistActions({ rows: repair(0) })
    const send = vi.fn(async (_file: File, visitId: string) => `photos/${visitId}/pic.jpg`)
    render(<VisitChecklist visitId={VISIT} actions={fake.actions} send={send} />)
    await screen.findByRole("heading", { name: /Checklist/ })
    fireEvent.change(screen.getByLabelText("Pick photos for Find the problem"), { target: { files: [new File(["x"], "pic.jpg", { type: "image/jpeg" })] } })
    await waitFor(() => expect(fake.calls.addPhoto).toEqual([{ visitId: VISIT, blobKey: `photos/${VISIT}/pic.jpg`, itemId: "item-1" }]))
    const pictures = await screen.findAllByRole("img", { name: "Photo 1 for Find the problem" })
    expect(pictures[0]).toHaveAttribute("src", "/api/photos/photo-1")
  })

  it("says why a photo did not go up", async () => {
    const fake = fakeChecklistActions({ rows: repair(0) })
    render(<VisitChecklist visitId={VISIT} actions={fake.actions} />)
    await screen.findByRole("heading", { name: /Checklist/ })
    fireEvent.change(screen.getByLabelText("Pick photos for Run every zone"), { target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] } })
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(fake.calls.addPhoto).toEqual([])
  })

  it("shows an empty checklist to an admin with where to set it up, and a tech nothing at all", async () => {
    const empty = fakeChecklistActions({ rows: [] })
    const { unmount } = render(<VisitChecklist visitId={VISIT} actions={empty.actions} />)
    expect(await screen.findByText("No checklist for this service yet. Set one up in Settings › Services.")).toBeInTheDocument()
    unmount()
    const { container } = render(<VisitChecklist visitId={VISIT} actions={empty.actions} tech />)
    await waitFor(() => expect(empty.calls.list).toHaveLength(2))
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it("shows the API's words when the read fails, and reads again on Try again", async () => {
    let first = true
    const fake = fakeChecklistActions({ rows: repair(1) })
    const list = fake.actions.list
    fake.actions.list = async (v) => (first ? ((first = false), { ok: false, message: "Visit not found" }) : list(v))
    render(<VisitChecklist visitId={VISIT} actions={fake.actions} />)
    expect(await screen.findByRole("alert")).toHaveTextContent("Visit not found")
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("heading", { name: "Checklist · 1 of 5" })).toBeInTheDocument()
  })

  it("reads another visit's items when the visit changes", async () => {
    const fake = fakeChecklistActions({ rows: repair(1) })
    const { rerender } = render(<VisitChecklist visitId="v1" actions={fake.actions} />)
    await screen.findByRole("heading", { name: /Checklist/ })
    rerender(<VisitChecklist visitId="v2" actions={fake.actions} />)
    await waitFor(() => expect(fake.calls.list).toEqual(["v1", "v2"]))
  })
})
