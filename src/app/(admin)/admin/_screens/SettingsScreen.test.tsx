import { beforeAll, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import snapshot from "@/lib/admin/fixtures/snapshot.json"
import type { AdminData } from "@/lib/admin/types"
import { pickMonthDay } from "@/components/blocks/day-calendar-kit"
import { SERVICE_LIST } from "@/lib/services"
import { SettingsScreen } from "./SettingsScreen"

const data = snapshot as AdminData
const TODAY = "2026-11-12T19:56:30Z"

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.setPointerCapture ??= () => undefined
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.spyOn(console, "info").mockImplementation(() => undefined)
})

const log = () => within(document.querySelector('[data-slot="change-log"]') as HTMLElement)

/** What Save has not written yet: the SaveBar's list, not the log. */
const pending = () => within(document.querySelector('[data-slot="save-bar-lines"]') as HTMLElement)
const starts = (field: string) => new RegExp(`^${field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} from `)

const rowOf = (name: string) => within(screen.getByRole("heading", { level: 3, name }).closest("li") as HTMLElement)
const RYAN = "person_truck-1"
const TECH = "person_truck-2"
/** Settings, People is a list; a person's fields are on their page, opened from their row (or with `defaultPerson`). */
const openPerson = async (name: string) => userEvent.click(screen.getAllByRole("button", { name })[0]!)
const backToPeople = async () => userEvent.click(screen.getByRole("button", { name: "People" }))
const page = () => within(document.querySelector('[data-slot="person-page"]') as HTMLElement)

describe("SettingsScreen shell", () => {
  it("lists the seven entries and nothing else: People, Services, Billing, Messages, API keys, Company settings, Service area", () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["People", "Services", "Billing", "Messages", "API keys", "Company settings", "Service area"])
    for (const gone of ["Areas", "Capacity and windows", "Seasons"]) expect(screen.queryByRole("tab", { name: gone })).toBeNull()
  })

  it("is a list on a phone that drills into an entry and back", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} />)
    const list = screen.getByRole("tablist")
    const content = screen.getByRole("button", { name: "Back to Settings from People" }).parentElement!
    expect(list.className).not.toContain("max-md:hidden")
    expect(content.className).toContain("max-md:hidden")
    await user.click(screen.getByRole("tab", { name: "Billing" }))
    expect(list.className).toContain("max-md:hidden")
    expect(content.className).not.toContain("max-md:hidden")
    await user.click(screen.getByRole("button", { name: "Back to Settings from Billing" }))
    expect(list.className).not.toContain("max-md:hidden")
  })

  it("shows the save bar at the first change with the count of changed fields, and Discard puts everything back", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultPerson={TECH} actions={{ save: vi.fn(), createKey: vi.fn(), revokeKey: vi.fn() }} />)
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
    const name = screen.getByRole("textbox", { name: "Tech Two name" })
    await user.clear(name)
    await user.type(name, "Blowout truck{Enter}")
    expect(screen.getByRole("status")).toHaveTextContent("1 unsaved change")
    // the same field twice is still one changed field; another field makes two
    const phone = screen.getByRole("textbox", { name: "Blowout truck phone" })
    await user.type(phone, "303-555-0100{Enter}")
    await user.type(phone, "1{Enter}")
    expect(screen.getByRole("status")).toHaveTextContent("2 unsaved changes")
    await user.click(screen.getByRole("button", { name: "Discard" }))
    expect(screen.getByRole("textbox", { name: "Tech Two name" })).toHaveValue("Tech Two")
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
  })
})

describe("SettingsScreen people", () => {
  it("opens on the People entry as a list, Ryan Garner first as an admin, a row per person with the role in a word; a row opens that person's page and People goes back", async () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    expect(screen.getByRole("tab", { name: "People" })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByText("Who works here and how they are scheduled.")).toBeInTheDocument()
    for (const column of ["Name", "Role", "Takes visits", "Working days", "Hours", "Phone"]) expect(screen.getByRole("columnheader", { name: new RegExp(`^${column}`) })).toBeInTheDocument()
    const rows = screen.getAllByRole("row").slice(1)
    expect(rows[0]).toHaveTextContent("Ryan Garner")
    expect(rows[0]).toHaveTextContent("Admin")
    expect(screen.queryByRole("textbox", { name: "Ryan Garner name" })).toBeNull()
    await openPerson("Ryan Garner")
    expect(page().getByRole("textbox", { name: "Ryan Garner name" })).toHaveValue("Ryan Garner")
    expect(page().getByText("Admin, takes visits")).toBeInTheDocument()
    for (const card of ["Details", "Start point", "Role and schedule"]) expect(page().getByRole("heading", { name: card })).toBeInTheDocument()
    const role = page().getByRole("combobox", { name: "Ryan Garner role" })
    expect(role).toHaveValue("admin")
    expect(within(role).getByRole("option", { name: "Admin" })).toBeInTheDocument()
    expect(page().getByRole("button", { name: "Remove person" })).toBeInTheDocument()
    await backToPeople()
    await openPerson("Tech Two")
    expect(page().getByRole("combobox", { name: "Tech Two role" })).toHaveValue("tech")
  })

  it("shows Takes visits from the schedule label, the hours as 09:00 to 17:00 when none are saved, and no season", () => {
    render(<SettingsScreen data={data} today={TODAY} defaultPerson={RYAN} />)
    const ryan = page()
    expect(ryan.getByRole("checkbox", { name: "Ryan Garner takes visits" })).toBeChecked()
    expect(ryan.getByRole("button", { name: "Ryan Garner day starts, 9:00 am" })).toBeInTheDocument()
    expect(ryan.getByRole("button", { name: "Ryan Garner day ends, 5:00 pm" })).toBeInTheDocument()
    expect(ryan.getByText("Most per day, by kind")).toBeInTheDocument()
    expect(ryan.getByText(/0 means this person takes none of that kind/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/season/i)).toBeNull()
    expect(ryan.queryByText(/truck/i)).toBeNull()
  })

  it("turns Takes visits off and on, logging it in words", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultPerson={TECH} />)
    await user.click(screen.getByRole("checkbox", { name: "Tech Two takes visits" }))
    expect(screen.getByRole("checkbox", { name: "Tech Two takes visits" })).not.toBeChecked()
    expect(pending().getByText(starts("Tech Two takes visits"))).toBeInTheDocument()
    expect(screen.getByLabelText("Tech Two schedule label")).toHaveValue("")
  })
})

describe("SettingsScreen when the page is read again", () => {
  const actions = () => ({ save: vi.fn(), createKey: vi.fn(), revokeKey: vi.fn() })
  const again = (over: Partial<AdminData["settings"]> = {}): AdminData => ({ ...data, settings: { ...data.settings, ...over } })

  it("keeps the edits still waiting for Save (time off or a key refreshes the page), and Discard takes what the server holds", async () => {
    const user = userEvent.setup()
    const page = render(<SettingsScreen data={data} today={TODAY} defaultPerson={TECH} actions={actions()} />)
    const name = screen.getByRole("textbox", { name: "Tech Two name" })
    await user.clear(name)
    await user.type(name, "Aaron{Enter}")
    page.rerender(<SettingsScreen data={again()} today={TODAY} defaultPerson={TECH} actions={actions()} />)
    expect(screen.getByRole("textbox", { name: "Aaron name" })).toHaveValue("Aaron")
    expect(screen.getByRole("status")).toHaveTextContent("1 unsaved change")
    await user.click(screen.getByRole("button", { name: "Discard" }))
    expect(screen.getByRole("textbox", { name: "Tech Two name" })).toHaveValue("Tech Two")
  })

  it("takes the new page when nothing is waiting", () => {
    const page = render(<SettingsScreen data={data} today={TODAY} defaultPerson={TECH} actions={actions()} />)
    const people = data.settings.people.map((p) => (p.name === "Tech Two" ? { ...p, name: "Aaron" } : p))
    page.rerender(<SettingsScreen data={again({ people })} today={TODAY} defaultPerson={TECH} actions={actions()} />)
    expect(screen.getByRole("textbox", { name: "Aaron name" })).toHaveValue("Aaron")
  })
})

describe("SettingsScreen fields", () => {
  it("commits on Enter, keeps focus and logs one line", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultPerson={TECH} />)
    const name = screen.getByRole("textbox", { name: "Tech Two name" })
    await user.clear(name)
    await user.type(name, "Blowout truck{Enter}")
    const after = screen.getByRole("textbox", { name: "Blowout truck name" })
    expect(after).toHaveValue("Blowout truck")
    expect(after).toHaveFocus()
    expect(pending().getByText(starts("Tech Two name"))).toBeInTheDocument()
  })

  it("puts the old value back when a field is blank or out of range", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultPerson={RYAN} />)
    const blowouts = screen.getByRole("spinbutton", { name: "Ryan Garner most blowouts per day" })
    await user.clear(blowouts)
    await user.type(blowouts, "99{Enter}")
    expect(blowouts).toHaveValue(10)
    const name = screen.getByRole("textbox", { name: "Ryan Garner name" })
    await user.clear(name)
    await user.tab()
    expect(name).toHaveValue("Ryan Garner")
    expect(screen.queryByText(/Ryan Garner most blowouts per day/)).toBeNull()
  })

  it("sets the hours, and says live that the day ends before it starts and turns Save off until it is fixed", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultPerson={TECH} actions={{ save: vi.fn(), createKey: vi.fn(), revokeKey: vi.fn() }} />)
    await user.click(screen.getByRole("button", { name: /^Tech Two day starts/ }))
    await user.click(screen.getByRole("radio", { name: "5:30 pm" }))
    expect(screen.getByRole("button", { name: "Tech Two day starts, 5:30 pm" })).toBeInTheDocument()
    expect(screen.getByText("Tech Two: End must be after the start")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: /^Tech Two day ends/ }))
    await user.click(screen.getByRole("radio", { name: "6:30 pm" }))
    expect(screen.queryByText(/End must be after the start/)).toBeNull()
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled()
    expect(pending().getAllByText(starts("Tech Two hours"))).toHaveLength(1)
    await user.click(screen.getByRole("button", { name: "Discard" }))
  })

  it("opens People on a phone when it is pressed first, and Settings comes back", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} />)
    const list = screen.getByRole("tablist")
    const content = screen.getByRole("button", { name: "Back to Settings from People" }).parentElement!
    expect(content.className).toContain("max-md:hidden")
    await user.click(screen.getByRole("tab", { name: "People" }))
    expect(list.className).toContain("max-md:hidden")
    expect(content.className).not.toContain("max-md:hidden")
    await user.click(screen.getByRole("button", { name: "Back to Settings from People" }))
    expect(list.className).not.toContain("max-md:hidden")
  })

  it("has the word truck nowhere on the People list or on a person's page, and says what the list is", async () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    // the change log below keeps the words it was written in; everything above it is the tab's own
    const tab = screen.getByRole("tabpanel").cloneNode(true) as HTMLElement
    tab.querySelector('[data-slot="change-log"]')?.remove()
    expect(tab.textContent).not.toMatch(/truck/i)
    expect(tab.textContent).toContain("Who works here and how they are scheduled.")
    await openPerson("Ryan Garner")
    expect(screen.getByRole("tabpanel").textContent).not.toMatch(/truck/i)
  })
})

describe("SettingsScreen change log words", () => {
  it("words the API's raw window keys in the log, in the Services tab's words", async () => {
    const raw = [
      { id: "r1", at: "2026-11-10T16:00:00Z", who: "Hannah", field: "windows.blowout.opensOn", from: "2027-10-05", to: "2027-10-01" },
      { id: "r2", at: "2026-11-10T16:00:01Z", who: "Hannah", field: "windows.blowout.closesOn", from: "2027-11-15", to: "2027-11-01" },
      { id: "r3", at: "2026-11-10T16:00:02Z", who: "Hannah", field: "billing.dueDays", from: "14 days", to: "30 days" },
    ]
    render(<SettingsScreen data={{ ...data, settingsChanges: raw }} today={TODAY} defaultTab="services" />)
    expect(log().getByText("Fall blowout first bookable day")).toBeInTheDocument()
    expect(log().getByText("Fall blowout last bookable day")).toBeInTheDocument()
    expect(document.querySelector('[data-slot="change-log"]')!.textContent).not.toMatch(/windows\.|opensOn|2027-/)
    // each entry lists its own changes: the Billing line is under Billing, not here
    expect(log().queryByText("Billing due days")).toBeNull()
    await userEvent.setup().click(screen.getByRole("tab", { name: "Billing" }))
    expect(log().getByText("Billing due days")).toBeInTheDocument()
    expect(log().queryByText("Fall blowout first bookable day")).toBeNull()
  })

  it("lists a People change under People and under no other entry", async () => {
    const lines = [
      { id: "p1", at: "2026-11-10T16:00:00Z", who: "Hannah", field: "Ryan Garner takes visits", from: "Yes", to: "No" },
      { id: "s1", at: "2026-11-10T16:00:01Z", who: "Hannah", field: "Sprinkler repair price", from: "$140 an hour", to: "$145 an hour" },
    ]
    const user = userEvent.setup()
    render(<SettingsScreen data={{ ...data, settingsChanges: lines }} today={TODAY} />)
    expect(log().getByText("Ryan Garner takes visits")).toBeInTheDocument()
    expect(log().queryByText("Sprinkler repair price")).toBeNull()
    await user.click(screen.getByRole("tab", { name: "Services" }))
    expect(log().getByText("Sprinkler repair price")).toBeInTheDocument()
    expect(log().queryByText("Ryan Garner takes visits")).toBeNull()
    await user.click(screen.getByRole("tab", { name: "Service area" }))
    expect(document.querySelector('[data-slot="change-log"]')).toBeNull()
    expect(screen.getByText("No changes yet")).toBeInTheDocument()
  })

  it("shows an unsaved change in the SaveBar, not as a line in the saved log, and moves it into the log after Save", async () => {
    const user = userEvent.setup()
    const save = vi.fn(async () => ({ ok: true as const, data: undefined }))
    render(<SettingsScreen data={data} today={TODAY} actions={{ save, createKey: vi.fn(), revokeKey: vi.fn() }} />)
    const lines = document.querySelectorAll('[data-slot="change-log"] tbody tr').length
    await openPerson("Ryan Garner")
    const field = screen.getByRole("spinbutton", { name: "Ryan Garner most repairs per day" })
    await user.clear(field)
    await user.type(field, "5{Enter}")
    expect(screen.getByRole("status")).toHaveTextContent("1 unsaved change")
    expect(within(screen.getByRole("list", { name: "Unsaved changes" })).getByText(/^Ryan Garner most repairs per day from \d+ to 5$/)).toBeInTheDocument()
    // the log is under the list: the edit made on the person's page still waits there
    await backToPeople()
    expect(log().queryByText("Ryan Garner most repairs per day")).toBeNull()
    expect(document.querySelectorAll('[data-slot="change-log"] tbody tr')).toHaveLength(lines)
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(log().getByText("Ryan Garner most repairs per day")).toBeInTheDocument())
    expect(screen.queryByRole("list", { name: "Unsaved changes" })).toBeNull()
  })
})

describe("SettingsScreen messages and keys on the list", () => {
  it("previews a message in a dialog that Close puts away, and shows why words that break a rule are not saved", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultTab="messages" />)
    const first = screen.getAllByRole("button", { name: /^Preview / })[0]!
    await user.click(first)
    expect(within(screen.getByRole("dialog")).getByText(/Exactly as sent|The email as a customer reads it/)).toBeInTheDocument()
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    const words = screen.getAllByRole("textbox")[0]!
    await user.clear(words)
    await user.type(words, "Hello {{nope}")
    await user.tab()
    expect(await screen.findByRole("alert")).toHaveTextContent("We don't know {nope}.")
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
  })

  it("asks before revoking a key, and Keep it leaves the key alone", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultTab="keys" />)
    await user.click(screen.getByRole("button", { name: "Revoke Appy agent" }))
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Keep it" }))
    expect(screen.getByRole("heading", { name: "Appy agent" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Revoke Appy agent" }))
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Revoke key" }))
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Appy agent" })).toBeNull())
    expect(log().getByText("API keys")).toBeInTheDocument()
    // a revoked key acts at once: it is never an unsaved change
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
  })

  it("draws one change log under every entry, never two", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} />)
    for (const name of ["People", "Services", "Billing", "Messages", "API keys", "Company settings", "Service area"]) {
      await user.click(screen.getByRole("tab", { name }))
      expect(screen.getAllByRole("heading", { name: "Changes" })).toHaveLength(1)
    }
  })
})

describe("SettingsScreen API keys", () => {
  it("shows the new key once and closes only with Done", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} defaultTab="keys" />)
    await user.click(screen.getByRole("tab", { name: "API keys" }))
    await user.click(screen.getByRole("button", { name: "Create key" }))
    await user.type(screen.getByLabelText("Key name"), "Billing agent")
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create key" }))
    const key = document.querySelector('[data-slot="new-key"]')!.textContent!
    expect(key).toMatch(/^th_live_/)
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
    await user.keyboard("{Escape}")
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Done" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.getByText("Billing agent")).toBeInTheDocument()
    expect(document.body.textContent).not.toContain(key)
  })
})

describe("SettingsScreen with actions", () => {
  it("saves the edited settings through the action and says so, or says why not", async () => {
    const user = userEvent.setup()
    const save = vi.fn().mockResolvedValueOnce({ ok: false, message: "Pick at least one city for Area 3 before saving." }).mockResolvedValueOnce({ ok: true, data: undefined })
    const actions = { save, createKey: vi.fn(), revokeKey: vi.fn() }
    render(<SettingsScreen data={data} today={TODAY} defaultPerson={TECH} actions={actions} />)
    const name = screen.getByRole("textbox", { name: "Tech Two name" })
    await user.clear(name)
    await user.type(name, "Blowout truck{Enter}")
    await user.click(screen.getByRole("button", { name: "Save" }))
    expect(await screen.findByText("Pick at least one city for Area 3 before saving.", {}, { timeout: 5000 })).toBeInTheDocument()
    expect(save.mock.calls[0]![0].people.map((p: { name: string }) => p.name)).toContain("Blowout truck")
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled())
    await user.click(screen.getByRole("button", { name: "Save" }))
    expect(await screen.findByText("Saved just now", {}, { timeout: 5000 })).toBeInTheDocument()
  })

  it("disables every field and offers no Save to a tech", () => {
    const list = render(<SettingsScreen data={data} today={TODAY} readOnly actions={{ save: vi.fn(), createKey: vi.fn(), revokeKey: vi.fn() }} />)
    expect(screen.getByRole("button", { name: "Add person" })).toBeDisabled()
    list.unmount()
    render(<SettingsScreen data={data} today={TODAY} readOnly defaultPerson={TECH} actions={{ save: vi.fn(), createKey: vi.fn(), revokeKey: vi.fn() }} />)
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull()
    expect(screen.getByRole("textbox", { name: "Tech Two name" })).toBeDisabled()
    expect(screen.getByRole("combobox", { name: "Tech Two role" })).toBeDisabled()
    expect(screen.getByRole("checkbox", { name: /^Mon\s?for Tech Two$/ })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Remove person" })).toBeDisabled()
    expect(screen.getByRole("tab", { name: "People" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^Tech Two day ends/ })).toBeDisabled()
    expect(screen.getByRole("checkbox", { name: "Tech Two takes visits" })).toBeDisabled()
    expect(screen.queryByRole("status")).toBeNull()
    expect(screen.getByText("You can read the settings. A manager changes them.")).toBeInTheDocument()
  })
})

describe("SettingsScreen services", () => {
  const open = async () => {
    const user = userEvent.setup()
    await user.click(screen.getByRole("tab", { name: "Services" }))
    return user
  }

  /** Opens one service (the others close) and answers its row. */
  const openRow = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
    const row = screen.getByRole("heading", { level: 3, name }).closest("li") as HTMLElement
    const toggle = within(row).getAllByRole("button")[0]!
    if (toggle.getAttribute("aria-expanded") !== "true") await user.click(toggle)
    return within(row)
  }

  it("lists one line per service, closed, with its price in words and where it is offered; one opens at a time", async () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    const user = await open()
    expect(screen.queryByRole("spinbutton", { name: /price$/ })).toBeNull()
    expect(rowOf("Spring turn-on & system check").getByText("Book online")).toBeInTheDocument()
    expect(rowOf("New sprinkler system installation").getByText("Quote online")).toBeInTheDocument()
    expect(rowOf("Larger sprinkler repair").getByText(/Quote online|Office only/)).toBeInTheDocument()
    await openRow(user, "Sprinkler repair")
    expect(screen.getByRole("spinbutton", { name: "Sprinkler repair price" })).toBeInTheDocument()
    await openRow(user, "Fall blowout & winterization")
    expect(screen.queryByRole("spinbutton", { name: "Sprinkler repair price" })).toBeNull()
    expect(screen.getByRole("spinbutton", { name: "Fall blowout & winterization price" })).toBeInTheDocument()
  })

  it("reads the three flags as one choice and writes them back as the old Online and Active did", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<SettingsScreen data={data} today={TODAY} actions={{ save, createKey: vi.fn(), revokeKey: vi.fn() }} />)
    const user = await open()
    await openRow(user, "Sprinkler repair")
    const choice = () => screen.getByRole("combobox", { name: "Sprinkler repair where it is offered" })
    expect(choice()).toHaveValue("book")
    await user.selectOptions(choice(), "office")
    expect(screen.getByText("Customers do not see it online. You can still add it to a job or a quote.")).toBeInTheDocument()
    expect(rowOf("Sprinkler repair").getAllByText("Office only").length).toBe(2)
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    const repair = () => (save.mock.calls.at(-1)![1] as { key: string; active: boolean; bookable: boolean; quoteOnly: boolean }[]).find((x) => x.key === "repair")
    // the fixture's rows carry no `active` (read as on), and Office only does not write one
    expect(repair()).toMatchObject({ bookable: false, quoteOnly: false })
    expect(repair()!.active ?? true).toBe(true)
    await user.selectOptions(choice(), "none")
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(repair()).toMatchObject({ active: false })
    await user.selectOptions(choice(), "quote")
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalledTimes(3))
    expect(repair()).toMatchObject({ active: true, bookable: false, quoteOnly: true })
  })

  it("adds a service that Save sends with no id, and removes one that was never saved without leaving a change", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<SettingsScreen data={data} today={TODAY} actions={{ save, createKey: vi.fn(), revokeKey: vi.fn() }} />)
    const user = await open()
    await user.click(screen.getByRole("button", { name: "Add a service" }))
    const name = screen.getByRole("textbox", { name: "New service name" })
    await user.clear(name)
    await user.type(name, "Drip check{Enter}")
    const offered = screen.getByRole("combobox", { name: "Drip check where it is offered" })
    expect(offered).toHaveValue("office")
    expect(within(offered).getAllByRole("option").map((o) => o.textContent)).toEqual(["Office only", "Not offered"])
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalled())
    const sent = (save.mock.calls[0]![1] as { id?: string; name: string; kind: string; active: boolean; bookable: boolean }[]).find((x) => x.name === "Drip check")
    expect(sent).toMatchObject({ kind: "other", active: true, bookable: false })
    expect(sent!.id).toBeUndefined()
  })

  it("drops a service added and not saved, and nothing is left to save", async () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    const user = await open()
    await user.click(screen.getByRole("button", { name: "Add a service" }))
    expect(screen.getByText("1 unsaved change")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Remove service" }))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Remove service" }))
    await waitFor(() => expect(screen.queryByRole("heading", { level: 3, name: "New service" })).toBeNull())
    expect(screen.queryByText("1 unsaved change")).toBeNull()
  })

  it("removes a saved service through the host and says whether it was deleted or kept", async () => {
    const removeService = vi.fn().mockResolvedValue({ ok: true, data: { deleted: false } })
    const withIds = { ...data, services: SERVICE_LIST.map((x) => ({ ...x, id: `svc_${x.key}` })) } as AdminData
    render(<SettingsScreen data={withIds} today={TODAY} actions={{ save: vi.fn(), createKey: vi.fn(), revokeKey: vi.fn(), removeService }} />)
    const user = await open()
    await openRow(user, "Spring turn-on & system check")
    await user.click(screen.getByRole("button", { name: "Remove service" }))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Remove service" }))
    await waitFor(() => expect(removeService).toHaveBeenCalledWith(["svc_turn-on-8", "svc_turn-on-12", "svc_turn-on-16"]))
    expect(await screen.findByText("Spring turn-on & system check has been used, so it is kept and set to Not offered.")).toBeInTheDocument()
  })

  it("lists one row per service: a zone-banded service folded into one, a quoted one with no price cells", async () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    const user = await open()
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
    expect(titles).toContain("Spring turn-on & system check")
    expect(titles).not.toContain("Spring turn-on & system check, up to 8 zones")
    expect(titles.filter((x) => x?.startsWith("Rachio")).length).toBe(2)
    const turnOn = await openRow(user, "Spring turn-on & system check")
    expect(turnOn.getAllByText(/\$145 up to 8 zones, then \$10 a zone/).length).toBeGreaterThan(0)
    expect(turnOn.getByRole("spinbutton", { name: "Spring turn-on & system check price" })).toHaveValue(145)
    expect(turnOn.getByRole("spinbutton", { name: "Spring turn-on & system check up to 8 zones minutes" })).toHaveValue(60)
    expect(turnOn.getByRole("spinbutton", { name: "Spring turn-on & system check up to 12 zones minutes" })).toHaveValue(90)
    expect(turnOn.getByRole("spinbutton", { name: "Spring turn-on & system check up to 16 zones minutes" })).toHaveValue(120)
    expect(turnOn.getByRole("combobox", { name: "Spring turn-on & system check where it is offered" })).toHaveValue("book")
    expect(turnOn.getByRole("button", { name: "Spring turn-on & system check bookable from, Open" })).toBeInTheDocument()
    const repair = await openRow(user, "Sprinkler repair")
    expect(repair.getByRole("spinbutton", { name: /price$/ })).toHaveValue(145)
    expect(repair.queryByRole("spinbutton", { name: /per extra zone$/ })).toBeNull()
    expect(repair.queryByRole("spinbutton", { name: /included zones$/ })).toBeNull()
    expect(repair.getByRole("checkbox", { name: /taxable$/ })).not.toBeChecked()
    const install = await openRow(user, "New sprinkler system installation")
    expect(install.getAllByText(/Quoted/).length).toBeGreaterThan(0)
    expect(install.queryByRole("spinbutton", { name: /price$/ })).toBeNull()
    expect(install.getByRole("combobox", { name: /where it is offered$/ })).toHaveValue("quote")
  })

  it("writes one edit to every band of a folded service and logs it once, in the service's name", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<SettingsScreen data={data} today={TODAY} actions={{ save, createKey: vi.fn(), revokeKey: vi.fn() }} />)
    const user = await open()
    await openRow(user, "Spring turn-on & system check")
    const price = screen.getByRole("spinbutton", { name: "Spring turn-on & system check price" })
    await user.clear(price)
    await user.type(price, "155{Enter}")
    expect(screen.getByRole("spinbutton", { name: "Spring turn-on & system check price" })).toHaveValue(155)
    expect(pending().getAllByText(starts("Spring turn-on & system check price"))).toHaveLength(1)
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalled())
    const sent = save.mock.calls[0]![1] as { key: string; price: number }[]
    expect(sent.filter((s) => s.key.startsWith("turn-on-")).map((s) => s.price)).toEqual([155, 155, 155])
    expect(sent.find((s) => s.key === "inspection-8")!.price).toBe(145)
  })

  it("sets the dates a service may be booked in, sends them, and clears them with Open", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<SettingsScreen data={data} today={TODAY} actions={{ save, createKey: vi.fn(), revokeKey: vi.fn() }} />)
    const user = await open()
    await openRow(user, "Fall blowout & winterization")
    await user.click(screen.getByRole("button", { name: "Fall blowout & winterization bookable from, Open" }))
    await pickMonthDay(screen, user, "09-28")
    await user.click(screen.getByRole("button", { name: "Fall blowout & winterization bookable to, Open" }))
    await pickMonthDay(screen, user, "11-01")
    expect(rowOf("Fall blowout & winterization").getByText(/Sep 28 to Nov 1/)).toBeInTheDocument()
    expect(pending().getAllByText(starts("Fall blowout & winterization bookable from")).length).toBe(1)
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalled())
    expect((save.mock.calls[0]![1] as { key: string; bookableFrom: string; bookableTo: string }[]).find((s) => s.key === "blowout")).toMatchObject({ bookableFrom: "09-28", bookableTo: "11-01" })
    await user.click(screen.getByRole("button", { name: "Fall blowout & winterization bookable to, November 1" }))
    await user.click(screen.getByRole("button", { name: "Clear the day" }))
    expect(rowOf("Fall blowout & winterization").getByText(/From Sep 28/)).toBeInTheDocument()
  })

  it("saves an edited description through the action with the services, and logs one line", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<SettingsScreen data={data} today={TODAY} actions={{ save, createKey: vi.fn(), revokeKey: vi.fn() }} />)
    const user = await open()
    await openRow(user, "Sprinkler repair")
    const text = screen.getByRole("textbox", { name: "Sprinkler repair what's included" })
    await user.clear(text)
    await user.type(text, "Find the fault and fix it.")
    await user.tab()
    expect(screen.getByRole("textbox", { name: "Sprinkler repair what's included" })).toHaveValue("Find the fault and fix it.")
    expect(pending().getByText(starts("Sprinkler repair what's included"))).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalled())
    const sent = save.mock.calls[0]![1] as { key: string; description: string }[]
    expect(sent.find((s) => s.key === "repair")!.description).toBe("Find the fault and fix it.")
  })

  it("puts a description with a dollar sign back as it was", async () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    const user = await open()
    await openRow(user, "Sprinkler repair")
    const before = (screen.getByRole("textbox", { name: "Sprinkler repair what's included" }) as HTMLTextAreaElement).value
    await user.clear(screen.getByRole("textbox", { name: "Sprinkler repair what's included" }))
    await user.type(screen.getByRole("textbox", { name: "Sprinkler repair what's included" }), "Only $50")
    await user.tab()
    expect(screen.getByRole("textbox", { name: "Sprinkler repair what's included" })).toHaveValue(before)
  })

  it("has a Billing tab after Services: due in 14 days, sales tax off, the percent asked for only once it is on", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, data: undefined })
    render(<SettingsScreen data={data} today={TODAY} actions={{ save, createKey: vi.fn(), revokeKey: vi.fn() }} />)
    const tabs = screen.getAllByRole("tab").map((t) => t.textContent)
    expect(tabs.indexOf("Billing")).toBe(tabs.indexOf("Services") + 1)
    const user = userEvent.setup()
    await user.click(screen.getByRole("tab", { name: "Billing" }))
    expect(screen.getByRole("spinbutton", { name: "Days until an invoice is due" })).toHaveValue(14)
    expect(screen.getByRole("checkbox", { name: "Collect Colorado sales tax" })).not.toBeChecked()
    expect(screen.queryByRole("textbox", { name: "Sales tax percent" })).toBeNull()
    await user.click(screen.getByRole("checkbox", { name: "Collect Colorado sales tax" }))
    const percent = screen.getByRole("textbox", { name: "Sales tax percent" })
    expect(percent).toHaveValue("0")
    await user.clear(percent)
    await user.type(percent, "8.8{Enter}")
    const days = screen.getByRole("spinbutton", { name: "Days until an invoice is due" })
    await user.clear(days)
    await user.type(days, "30{Enter}")
    expect(pending().getByText(starts("Collect Colorado sales tax"))).toBeInTheDocument()
    expect(pending().getByText(starts("Sales tax percent"))).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(save).toHaveBeenCalled())
    expect((save.mock.calls[0]![0] as AdminData["settings"]).billing).toEqual({ dueDays: 30, collectsSalesTax: true, salesTaxPercent: 8.8 })
  })

  it("puts a sales tax percent that is not a number back as it was", async () => {
    render(<SettingsScreen data={data} today={TODAY} />)
    const user = userEvent.setup()
    await user.click(screen.getByRole("tab", { name: "Billing" }))
    await user.click(screen.getByRole("checkbox", { name: "Collect Colorado sales tax" }))
    const percent = screen.getByRole("textbox", { name: "Sales tax percent" })
    await user.clear(percent)
    await user.type(percent, "lots{Enter}")
    expect(percent).toHaveValue("0")
    await user.clear(percent)
    await user.type(percent, "35{Enter}")
    expect(percent).toHaveValue("0")
  })

  it("reads, and changes nothing, for a tech", async () => {
    render(<SettingsScreen data={data} today={TODAY} readOnly />)
    const user = await open()
    await openRow(user, "Sprinkler repair")
    expect(screen.getByRole("textbox", { name: "Sprinkler repair what's included" })).toBeDisabled()
    expect(screen.getByRole("combobox", { name: "Sprinkler repair where it is offered" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Add a service" })).toBeDisabled()
  })
})

describe("SettingsScreen messages while texts are paused", () => {
  it("shows the banner above the messages only when the switch is on", () => {
    const { unmount } = render(<SettingsScreen data={data} today={TODAY} defaultTab="messages" />)
    expect(screen.queryByText(/Texts are paused until the number is registered/)).toBeNull()
    unmount()
    render(<SettingsScreen data={{ ...data, textsPaused: true }} today={TODAY} defaultTab="messages" />)
    expect(screen.getByRole("status")).toHaveTextContent("Texts are paused until the number is registered with the carriers (Twilio error 30034). Every text goes by email instead.")
  })
})

describe("SettingsScreen time off (live)", () => {
  const withOff: AdminData = {
    ...data,
    timeOff: [
      { id: "off_a", personId: "person_truck-1", day: "2026-11-20", startTime: "12:00", endTime: "14:00", note: null },
      { id: "off_b", personId: "person_truck-1", day: "2026-11-21", startTime: null, endTime: null, note: "Away" },
      // already past: not listed
      { id: "off_old", personId: "person_truck-1", day: "2026-11-02", startTime: null, endTime: null, note: null },
    ],
  }
  const actions = () => ({
    add: vi.fn(async (): Promise<{ ok: true; data: { visitsInside: { id: string; label: string }[] } } | { ok: false; message: string }> => ({ ok: true, data: { visitsInside: [] } })),
    remove: vi.fn(async () => ({ ok: true as const, data: undefined })),
  })

  it("draws no Time off row without the actions (the catalog)", () => {
    render(<SettingsScreen data={withOff} today={TODAY} defaultPerson={RYAN} />)
    expect(page().getByRole("heading", { name: "Details" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Add time off for/ })).toBeNull()
  })

  it("lists a person's upcoming time off on their page, and Remove calls the action with that day's id", async () => {
    const timeOffActions = actions()
    render(<SettingsScreen data={withOff} today={TODAY} defaultPerson={RYAN} timeOffActions={timeOffActions} />)
    expect(page().getByRole("heading", { name: "Time off" })).toBeInTheDocument()
    expect(screen.getByText("Fri, Nov 20, 12 to 2 pm")).toBeInTheDocument()
    expect(screen.getByText("Sat, Nov 21, all day")).toBeInTheDocument()
    expect(screen.queryByText(/Nov 2, all day/)).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Remove time off Sat, Nov 21, all day for Ryan Garner" }))
    expect(timeOffActions.remove).toHaveBeenCalledWith("off_b")
  })

  it("Add time off opens the Time off dialog for that person and sends what was entered; visits already inside are named and stay", async () => {
    const timeOffActions = actions()
    timeOffActions.add.mockResolvedValueOnce({ ok: true, data: { visitsInside: [{ id: "v1", label: "Cassie, Erie" }, { id: "v2", label: "Nick, Longmont" }] } })
    render(<SettingsScreen data={withOff} today={TODAY} defaultPerson={TECH} timeOffActions={timeOffActions} />)
    await userEvent.click(screen.getByRole("button", { name: "Add time off for Tech Two" }))
    const dialog = screen.getByRole("dialog", { name: "Time off" })
    expect(within(dialog).queryByRole("combobox", { name: "Person" })).toBeNull()
    await userEvent.type(within(dialog).getByRole("textbox", { name: "Note" }), "Dentist")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add time off" }))
    expect(timeOffActions.add).toHaveBeenCalledWith({ personId: "person_truck-2", allDay: true, from: "2026-11-12", to: "2026-11-12", startTime: "12:00", endTime: "14:00", note: "Dentist" })
    expect(await screen.findByRole("status")).toHaveTextContent("2 visits are inside this time. They stay where they are. Cassie, Erie, Nick, Longmont")
  })

  it("shows the API's refusal in the bar", async () => {
    const timeOffActions = actions()
    timeOffActions.add.mockResolvedValueOnce({ ok: false, message: "That did not go through." })
    render(<SettingsScreen data={withOff} today={TODAY} defaultPerson={TECH} timeOffActions={timeOffActions} />)
    await userEvent.click(screen.getByRole("button", { name: "Add time off for Tech Two" }))
    await userEvent.click(within(screen.getByRole("dialog", { name: "Time off" })).getByRole("button", { name: "Add time off" }))
    expect(await screen.findByRole("status")).toHaveTextContent("That did not go through.")
  })

  it("Company settings: Jobber's labels, the seed's values, an edit counted as an unsaved change and a bad phone refused", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} />)
    await user.click(screen.getByRole("tab", { name: "Company settings" }))
    for (const label of ["Company name", "Phone number", "Email address", "Street 1", "City", "State", "Zip code"]) expect(screen.getByLabelText(label)).toBeInTheDocument()
    expect(screen.getByLabelText("Phone number")).toHaveValue("(970) 692-7270")
    const phone = screen.getByLabelText("Phone number")
    await user.clear(phone)
    await user.type(phone, "555-0199")
    await user.tab()
    expect(phone).toHaveValue("(970) 692-7270")
    await user.clear(phone)
    await user.type(phone, "303-555-0199")
    await user.tab()
    expect(phone).toHaveValue("(303) 555-0199")
    expect(screen.getByText("1 unsaved change")).toBeInTheDocument()
  })

  it("Service area: one row per city with its ZIP codes, an added ZIP counted as an unsaved change and a bad list refused", async () => {
    const user = userEvent.setup()
    render(<SettingsScreen data={data} today={TODAY} />)
    await user.click(screen.getByRole("tab", { name: "Service area" }))
    for (const town of ["Erie", "Longmont", "Louisville", "Lafayette", "Firestone", "Broomfield"]) expect(screen.getByRole("heading", { level: 3, name: town })).toBeInTheDocument()
    const erie = screen.getByRole("textbox", { name: "Erie Zip code" })
    expect(erie).toHaveValue("80516")
    expect(screen.getByRole("textbox", { name: "Longmont Zip code" })).toHaveValue("80501, 80503, 80504")
    await user.clear(erie)
    await user.type(erie, "80516, Dacono")
    await user.tab()
    expect(erie).toHaveValue("80516")
    await user.clear(erie)
    await user.type(erie, "80516 80514")
    await user.tab()
    expect(erie).toHaveValue("80514, 80516")
    expect(screen.getByText("1 unsaved change")).toBeInTheDocument()
  })
})
