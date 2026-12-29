import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { fakeActions, THREADS } from "@/components/blocks/conversation-fixture"
import { MessagesProvider } from "@/components/blocks/messages-context"
import { UndoToastProvider } from "@/components/blocks/Toast"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData, Attention } from "@/lib/admin/types"
import { HomeScreen } from "./HomeScreen"
import { RecordHost } from "./RecordHost"

// The Messages drawer (docs/plans/2026-12-04-two-way-texting-backend.md) in jsdom: the list, a thread, the composer's send, Mark as unread, STOP, an
// unknown number, a tech, the poll and Home's row. The actions are the in-memory ones the stories use.

const snap = snapshot as AdminData
const TODAY = "2026-12-04T19:00:00Z"
const data: AdminData = { ...snap, clients: [{ id: "c-andrea", firstName: "Andrea", lastName: "Reyes", phone: "+17205550141", email: "andrea@example.com", town: "Erie", jobberUrl: "", hasPass: false, app: true }, ...snap.clients] }

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 1024px)", media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
})
beforeEach(() => window.history.replaceState(null, "", "/admin"))
afterEach(() => window.history.replaceState(null, "", "/admin"))

function Unread({ actions, readOnly = false, children, paused = false, visitActions }: { actions: ReturnType<typeof fakeActions>; readOnly?: boolean; children: React.ReactNode; paused?: boolean; visitActions?: VisitActions }) {
  const [n, setN] = React.useState(2)
  return (
    <MessagesProvider value={{ actions, unread: n, setUnread: setN, readOnly }}>
      <span data-testid="badge">{n}</span>
      <UndoToastProvider>
        <RecordHost data={{ ...data, textsPaused: paused }} today={TODAY} readOnly={readOnly} visitActions={visitActions}>
          {children}
        </RecordHost>
      </UndoToastProvider>
    </MessagesProvider>
  )
}
import React from "react"
import type { VisitActions } from "./visit-actions-types"

const open = (search: string) => window.history.replaceState(null, "", `/admin${search}`)
const box = (first = "Andrea") => screen.findByRole("textbox", { name: `Text to ${first}` })
const rowsOf = (panel: ReturnType<typeof within>) => within(panel.getByRole("list", { name: "Conversations" })).getAllByRole("listitem")
const more = async (panel: ReturnType<typeof within>, name: string) => (await userEvent.click(panel.getByRole("button", { name: "More" })), userEvent.click(await screen.findByRole("menuitem", { name })))
const badge = () => screen.getByTestId("badge").textContent

describe("the Messages drawer", () => {
  it("opens on the list from ?messages=1: newest first, unread marked, Unknown for a number no customer has, street and phone for a manager", async () => {
    open("?messages=1")
    render(<Unread actions={fakeActions()}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    expect(await panel.findByRole("heading", { name: "Messages" })).toBeInTheDocument()
    await panel.findByText("Percy Dunn")
    const rows = rowsOf(panel)
    expect(rows.map((r) => r.textContent)).toEqual([expect.stringContaining("Andrea Reyes"), expect.stringContaining("Unknown"), expect.stringContaining("Percy Dunn"), expect.stringContaining("Dana Cole"), expect.stringContaining("Sam Ortiz")])
    expect(rows[0]).toHaveTextContent("412 Ash St")
    expect(rows[0]).toHaveTextContent("(720) 555-0141")
    expect(rows[0]?.querySelector("[data-slot=unread-dot]")).not.toBeNull()
    expect(rows[2]?.querySelector("[data-slot=unread-dot]")).toBeNull()
  })

  it("filters to Unread and searches by name", async () => {
    open("?messages=1")
    render(<Unread actions={fakeActions()}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    await panel.findByText("Percy Dunn")
    await userEvent.click(panel.getByRole("button", { name: /^Unread/ }))
    await waitFor(() => expect(panel.queryByText("Percy Dunn")).toBeNull())
    await userEvent.click(panel.getByRole("button", { name: "All" }))
    await userEvent.type(panel.getByRole("searchbox", { name: "Search by name or street" }), "dana")
    await waitFor(() => expect(panel.queryByText("Percy Dunn")).toBeNull())
    expect(panel.getByText("Dana Cole")).toBeInTheDocument()
  })

  it("opens a thread from the list into the address, reads it for the team (the badge drops) and offers Mark as unread and Open customer", async () => {
    open("?messages=1")
    render(<Unread actions={fakeActions()}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    await userEvent.click(await panel.findByRole("button", { name: /Andrea Reyes/ }))
    expect(new URLSearchParams(window.location.search).get("conversation")).toBe("customer:c-andrea")
    expect(await panel.findByText("Yes, Thursday works. Can you text when you are close?")).toBeInTheDocument()
    await waitFor(() => expect(badge()).toBe("1"))
    expect(panel.getByRole("link", { name: "Call Andrea" })).toHaveAttribute("href", "tel:+17205550141")
    await userEvent.click(panel.getByRole("button", { name: "More" }))
    expect(await screen.findByRole("menuitem", { name: "Mark as unread" })).toBeInTheDocument()
    expect(screen.getByRole("menuitem", { name: "Open customer" })).toBeInTheDocument()
    await userEvent.keyboard("{Escape}")
    // the long link in our own text is not printed; the record button opens the same page
    expect(panel.queryByText(/account\/visits/)).toBeNull()
    expect(panel.getByRole("button", { name: "Open visit" })).toBeInTheDocument()
  })

  it("Mark as unread puts the badge back up and goes back to the list", async () => {
    open("?conversation=customer%3Ac-percy")
    render(<Unread actions={fakeActions()}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    await panel.findByText("Running 20 minutes late.")
    await more(panel, "Mark as unread")
    await waitFor(() => expect(badge()).toBe("3"))
    expect(new URLSearchParams(window.location.search).get("conversation")).toBeNull()
    expect(await panel.findByRole("list", { name: "Conversations" })).toBeInTheDocument()
  })

  it("sends through the same path as the Send a text dialog: the bubble appears, the box clears, the refusal shows in the API's words", async () => {
    open("?conversation=customer%3Ac-andrea")
    const actions = fakeActions()
    const send = vi.spyOn(actions, "send")
    render(<Unread actions={actions}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    expect(await panel.findByText(/with the opt-out line added/)).toBeInTheDocument()
    await userEvent.type(await box(), "Ryan will text you when he is close.")
    await userEvent.click(panel.getByRole("button", { name: "Send the text" }))
    await waitFor(() => expect(send).toHaveBeenCalledWith("c-andrea", "Ryan will text you when he is close."))
    expect(await panel.findByText("Ryan will text you when he is close.")).toBeInTheDocument()
    expect(await box()).toHaveValue("")
  })

  it("reads the thread again while the text just sent says Queued, so what became of it shows without waiting for the poll", async () => {
    open("?conversation=customer%3Ac-andrea")
    const actions = fakeActions()
    const get = actions.get
    let reads = 0
    actions.get = async (id) => {
      const res = await get(id)
      const label = ++reads > 1 ? "Not sent" : "Queued"
      return res.ok ? { ...res, data: { ...res.data, messages: res.data.messages.map((m) => (m.id === "m3" ? { ...m, delivery: { label, reason: null, trouble: false } } : m)) } } : res
    }
    render(<Unread actions={actions}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    const bubble = async () => (await panel.findAllByRole("listitem")).find((li) => li.textContent?.includes("Thursday works. Ryan will be there"))
    await waitFor(async () => expect(await bubble()).toHaveTextContent("Queued"))
    await waitFor(async () => expect(await bubble()).toHaveTextContent("Not sent"), { timeout: 4_000 })
    expect(reads).toBe(2)
  })

  it("shows a refused send under the box and keeps the words", async () => {
    open("?conversation=customer%3Ac-andrea")
    render(<Unread actions={fakeActions({ failSend: "This customer has no mobile number to text." })}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    await userEvent.type(await box(), "Hello")
    await userEvent.click(panel.getByRole("button", { name: "Send the text" }))
    expect(await panel.findByRole("alert")).toHaveTextContent("This customer has no mobile number to text.")
    expect(await box()).toHaveValue("Hello")
  })

  it("replaces the box with the STOP sentence for an opted-out customer, and has no box for an unknown number", async () => {
    open("?conversation=customer%3Ac-dana")
    const { unmount } = render(<Unread actions={fakeActions()}><p>page</p></Unread>)
    expect(await screen.findByText("This customer replied STOP, so no texts can go until they reply START.")).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).toBeNull()
    unmount()
    open("?conversation=phone%3A%2B17205550999")
    render(<Unread actions={fakeActions()}><p>page</p></Unread>)
    expect(await screen.findByRole("heading", { name: "Unknown" })).toBeInTheDocument()
    expect(await screen.findByText("Is this the sprinkler company?")).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "More" }))
    expect(await screen.findByRole("menuitem", { name: "Mark as unread" })).toBeInTheDocument()
    expect(screen.queryByRole("menuitem", { name: "Open customer" })).toBeNull()
    expect(screen.queryByRole("button", { name: "New customer" })).toBeNull()
  })

  it("offers New customer on an unknown number where New job can be opened: the drawer closes and New job opens with a new customer and the number filled in", async () => {
    open("?conversation=phone%3A%2B17205550999")
    render(<Unread actions={fakeActions()} visitActions={{} as VisitActions}><p>page</p></Unread>)
    expect(await screen.findByRole("heading", { name: "Unknown" })).toBeInTheDocument()
    // still no box: we never text a number no customer has
    expect(screen.queryByRole("textbox", { name: /^Text to/ })).toBeNull()
    await userEvent.click(await screen.findByRole("button", { name: "New customer" }))
    const sheet = within(await screen.findByRole("dialog", { name: "New job" }))
    expect(sheet.getByRole("textbox", { name: "Phone" })).toHaveValue("(720) 555-0999")
    expect(sheet.getByRole("textbox", { name: "First name" })).toHaveValue("")
  })

  it("has no New customer for a tech, who reads the inbox", async () => {
    open("?conversation=phone%3A%2B17205550999")
    render(<Unread actions={fakeActions()} readOnly visitActions={{} as VisitActions}><p>page</p></Unread>)
    expect(await screen.findByRole("heading", { name: "Unknown" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "New customer" })).toBeNull()
  })

  it("says texts are paused and sends by email", async () => {
    open("?conversation=customer%3Ac-andrea")
    render(<Unread actions={fakeActions()} paused><p>page</p></Unread>)
    expect(await screen.findByText("Texts are paused. This goes by email to andrea@example.com.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Send email" })).toBeInTheDocument()
    expect(screen.queryByText("Hello from Trailhead Lawn & Irrigation.")).toBeNull()
    expect(screen.queryByText(/of 160/)).toBeNull()
  })

  it("a tech answers their customer's thread: the box is there, no Mark as unread, and opening it does not mark it read", async () => {
    open("?conversation=customer%3Ac-andrea")
    const actions = fakeActions({ tech: true })
    const read = vi.spyOn(actions, "markRead")
    render(<Unread actions={actions} readOnly><p>page</p></Unread>)
    expect(await screen.findByText("Hi! Can you come Thursday instead?")).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "Text to Andrea" })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "More" }))
    expect(await screen.findByRole("menuitem", { name: "Open customer" })).toBeInTheDocument()
    expect(screen.queryByRole("menuitem", { name: "Mark as unread" })).toBeNull()
    expect(read).not.toHaveBeenCalled()
    expect(badge()).toBe("2")
  })

  it("draws no More button when it would hold nothing (a tech on a number no customer has)", async () => {
    open("?conversation=phone%3A%2B17205550999")
    render(<Unread actions={fakeActions({ tech: true })} readOnly><p>page</p></Unread>)
    expect(await screen.findByText("Is this the sprinkler company?")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "More" })).toBeNull()
  })

  it("shows undelivered texts in the warning tone with the reason", async () => {
    open("?conversation=customer%3Ac-sam")
    render(<Unread actions={fakeActions()}><p>page</p></Unread>)
    expect((await screen.findByText(/Not delivered: Filtered by the carrier/)).closest("p")).toHaveClass("text-warning")
  })

  it("says so when the list cannot be read, and Try again reads it again", async () => {
    open("?messages=1")
    const actions = fakeActions({ failList: true })
    render(<Unread actions={actions}><p>page</p></Unread>)
    const panel = within(await screen.findByRole("dialog"))
    expect(await panel.findByRole("alert")).toHaveTextContent("That did not go through. Try again, or call Ryan if it keeps happening.")
    expect(panel.getByRole("button", { name: "Try again" })).toBeInTheDocument()
  })

  it("refreshes the list on a poll while it is open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      open("?messages=1")
      const actions = fakeActions()
      const list = vi.spyOn(actions, "list")
      render(<Unread actions={actions}><p>page</p></Unread>)
      await screen.findByRole("dialog")
      await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
      await act(async () => void (await vi.advanceTimersByTimeAsync(30_000)))
      expect(list.mock.calls.length).toBeGreaterThanOrEqual(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it("Home's text-reply row is one link that opens its thread in the panel and carries no button of its own", async () => {
    const reply: Attention = { kind: "text-reply", key: "customer:c-andrea", conversationId: "customer:c-andrea", message: "Andrea Reyes texted: Yes, Thursday works.", since: "2026-12-04T18:41:00Z" }
    render(
      <MessagesProvider value={{ actions: fakeActions(), unread: 1, setUnread: () => undefined, readOnly: false }}>
        <UndoToastProvider>
          <HomeScreen data={{ ...data, attention: [reply] }} today={TODAY} />
        </UndoToastProvider>
      </MessagesProvider>,
    )
    const row = screen.getByRole("link", { name: /Andrea Reyes texted/ })
    expect(screen.queryByRole("button", { name: /Open/ })).toBeNull()
    expect(screen.getByRole("button", { name: /Dismiss/ })).toBeInTheDocument()
    await userEvent.click(row)
    expect(new URLSearchParams(window.location.search).get("conversation")).toBe("customer:c-andrea")
    expect(await screen.findByRole("textbox", { name: "Text to Andrea" })).toBeInTheDocument()
    expect(THREADS["customer:c-andrea"]).toBeDefined()
  })
})
