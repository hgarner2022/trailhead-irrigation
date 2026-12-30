import { useState } from "react"
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen, userEvent, waitFor, within } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import { UndoToastProvider } from "@/components/blocks/Toast"
import { ADDRESS_NEEDED } from "@/lib/admin/address-needed"
import type { AdminData, Client, Town } from "@/lib/admin/types"
import { fixturePlaces } from "@/lib/places/fixture"
import type { AddressEdit } from "../AddressFields"
import { customerPageOf } from "../customer-page-model"
import { jobPageData } from "../job-page-fixture"
import { JobScreen } from "../JobScreen"
import { JOBS_TODAY } from "../jobs-fixture"
import type { VisitActions } from "../visit-actions-types"
import { CustomerPage } from "./CustomerPage"
import { DesignShell } from "./DesignShell"
import { QuotePage } from "./quotes/QuotePage"
import { QUOTE_FIXTURES } from "./quotes/quote-fixtures"
import { QUOTES_NOW } from "./quotes/quote-model"
import { createQuoteStore } from "./quotes/quote-store"

// Correct a customer's address (Dec 30 2026, docs/plans/2026-12-30-correct-an-address-research.md), for Hannah's review: the address is the first thing in the Property card's Edit on the customer's and the
// job's page, and a customer, job or quote with no address says so at the top with Add address. The screens are the live ones over sample data; Save changes the sample at once. Nothing is wired.
// Try "950 Spruce" (served), "1200 Pearl" (outside the towns) and "480 Briggs" (somebody else is there).

const ok = async () => ({ ok: true as const, data: undefined })
const note = async () => ({ ok: true as const, data: { id: "n", at: JOBS_TODAY, actor: "Ryan", what: "Note", kind: "note" as const } })
const onFile = async (street: string) => (street.toLowerCase() === "480 briggs st" ? "Andrea Dalton" : undefined)

const CLIENT = "c-dana"
const JOB = "job-a"
const clientOfJob = jobPageData.jobs!.find((j) => j.id === JOB)!.customerId

/** The sample data with one customer's property at this address, and the change that Save makes to it. */
function useWorld(clientId: string, street?: string) {
  const start = jobPageData.clients.find((c) => c.id === clientId)!
  const [at, setAt] = useState<{ address: string; town: Town }>({ address: street ?? start.address ?? "", town: start.town as Town })
  const yard = start.properties?.length ? start.properties : [{ id: "prop-sample", mustBeHome: false, zones: 8, controller: "Rachio 3 in the garage", backflowLocation: "north side", gateCode: "4471", town: at.town, address: at.address }]
  const client: Client = { ...start, ...at, properties: yard.map((p, i) => (i === 0 ? { ...p, ...at } : p)) }
  const data: AdminData = { ...jobPageData, clients: jobPageData.clients.map((c) => (c.id === clientId ? client : c)) }
  const save = async (change: { address?: string; town?: Town }) => {
    setAt((a) => ({ address: change.address ?? a.address, town: change.town ?? a.town }))
    return { ok: true as const, data: undefined }
  }
  const address: AddressEdit = { street: at.address, town: at.town, provider: fixturePlaces, onFile, save }
  const actions = { sendText: ok, addNote: note, updateProperty: (_id: string, changes: object) => save(changes) } as unknown as VisitActions
  return { client, data, address, actions }
}

function OnCustomer({ street }: { street?: string }) {
  const { client, data, address, actions } = useWorld(CLIENT, street)
  const first = client.properties![0]!
  return (
    <UndoToastProvider>
      <AdminShell current="customers" user={{ initials: "HG", name: "Hannah" }}>
        <CustomerPage customer={customerPageOf({ client, data, today: JOBS_TODAY, invoices: [], quotes: [], replies: [], createdAt: "2026-04-14T15:00:00Z", tech: false, deletable: false })} live={{ data, today: JOBS_TODAY, actions, address, property: { id: first.id, yard: first }, onSaveDetails: ok, onRemind: ok }} />
      </AdminShell>
    </UndoToastProvider>
  )
}

function OnJob({ street }: { street?: string }) {
  const { data, address, actions } = useWorld(clientOfJob, street)
  return (
    <UndoToastProvider>
      <AdminShell current="jobs" user={{ initials: "HG", name: "Hannah" }}>
        <JobScreen data={data} today={JOBS_TODAY} jobId={JOB} address={address} visitActions={actions} />
      </AdminShell>
    </UndoToastProvider>
  )
}

function OnQuote() {
  const [store] = useState(() => createQuoteStore(QUOTE_FIXTURES, []))
  const { address } = useWorld(CLIENT, ADDRESS_NEEDED)
  return (
    <DesignShell current="quotes">
      <QuotePage store={store} quoteId="Q-2026-0004" now={QUOTES_NOW} address={address} />
    </DesignShell>
  )
}

const meta = { title: "Admin/Customer address", parameters: { layout: "fullscreen" } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>
const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const card = async () => within((await screen.findByRole("heading", { name: "Property" })).closest("section")!)
const edit = async () => {
  await userEvent.click((await card()).getByRole("button", { name: "Edit" }))
  const box = (await card()).getByRole("combobox", { name: "Address" })
  box.scrollIntoView({ block: "center" })
  return box
}
const type = async (words: string) => {
  const box = await edit()
  await userEvent.clear(box)
  await userEvent.type(box, words)
  await waitFor(() => expect(screen.getAllByRole("option", { name: /, CO \d{5}/ }).length).toBeGreaterThan(0))
}
const pick = async (words: string, option: RegExp) => {
  await type(words)
  await userEvent.click(screen.getByRole("option", { name: option }))
}

/** Press it yourself: Edit on the Property card, change the address, Save. */
export const Page: Story = { name: "Customer, press Edit", globals: laptop, render: () => <OnCustomer /> }
/** Edit, open: the address first, then the yard as it is today. */
export const Editing: Story = { globals: laptop, render: () => <OnCustomer />, play: async () => void (await edit()) }
export const EditingPhone: Story = { ...Editing, name: "Editing, phone", globals: phone }
/** Typing finds real addresses, as on the booking form. */
export const Searching: Story = { globals: laptop, render: () => <OnCustomer />, play: async () => type("950 Spr") }
export const SearchingPhone: Story = { ...Searching, name: "Searching, phone", globals: phone }
/** Picking one fills the street and the town, and Save puts it on the page. */
export const Saved: Story = {
  globals: laptop,
  render: () => <OnCustomer />,
  play: async () => {
    await pick("950 Spr", /950 Spruce St/)
    await expect((await card()).getByLabelText("Town")).toHaveValue("Louisville")
    await userEvent.click((await card()).getByRole("button", { name: "Save" }))
    await waitFor(async () => expect((await card()).getByText("950 Spruce St, Louisville, CO")).toBeInTheDocument())
  },
}
/** Not found by the search: the whole address typed in one box is taken apart, and Save keeps it. */
export const Typed: Story = {
  name: "Typed by hand",
  globals: laptop,
  render: () => <OnCustomer />,
  play: async () => {
    const box = await edit()
    await userEvent.clear(box)
    await userEvent.type(box, "77 Quail Run, Lafayette, CO 80026")
    await userEvent.click((await card()).getByLabelText("Zones"))
    await expect(box).toHaveValue("77 Quail Run")
    await expect((await card()).getByLabelText("Town")).toHaveValue("Lafayette")
  },
}
/** Outside the towns in Settings: it says so and Save is off. */
export const OutOfArea: Story = {
  name: "Outside our towns",
  globals: laptop,
  render: () => <OnCustomer />,
  play: async () => {
    await pick("1200 Pea", /1200 Pearl St/)
    await expect((await card()).getByRole("button", { name: "Save" })).toBeDisabled()
  },
}
/** Another customer is at that address: a warning, and Save still works. */
export const SomebodyElse: Story = {
  name: "Another customer is there",
  globals: laptop,
  render: () => <OnCustomer />,
  play: async () => {
    await pick("480 Bri", /480 Briggs St/)
    await expect(await (await card()).findByText("Andrea Dalton is already at this address.")).toBeInTheDocument()
    await expect((await card()).getByRole("button", { name: "Save" })).toBeEnabled()
  },
}
/** No address yet (a request that gave none): it says so at the top, with the way to add it. */
export const Needed: Story = { name: "Address needed, customer", globals: laptop, render: () => <OnCustomer street={ADDRESS_NEEDED} /> }
export const NeededPhone: Story = { ...Needed, name: "Address needed, customer, phone", globals: phone }
const add = async () => {
  await userEvent.click(await screen.findByRole("button", { name: "Add address" }))
  const dialog = within(await screen.findByRole("dialog", { name: "Add address" }))
  await userEvent.type(dialog.getByRole("combobox", { name: "Address" }), "950 Spr")
  await dialog.findByRole("option", { name: /950 Spruce St/ })
  return dialog
}
export const Adding: Story = { name: "Add address", globals: laptop, render: () => <OnCustomer street={ADDRESS_NEEDED} />, play: async () => void (await add()) }
/** Several matches: the dialog grows to hold them. */
export const AddingMany: Story = {
  name: "Add address, several matches, phone",
  globals: phone,
  render: () => <OnCustomer street={ADDRESS_NEEDED} />,
  play: async () => {
    await userEvent.click(await screen.findByRole("button", { name: "Add address" }))
    await userEvent.type(within(await screen.findByRole("dialog")).getByRole("combobox", { name: "Address" }), "Erie")
    await waitFor(() => expect(screen.getAllByRole("option", { name: /, CO \d{5}/ }).length).toBeGreaterThan(1))
  },
}
export const AddingPhone: Story = { ...Adding, name: "Add address, phone", globals: phone }
/** Added: the notice goes and the page has the address. */
export const Added: Story = {
  name: "Address added",
  globals: laptop,
  render: () => <OnCustomer street={ADDRESS_NEEDED} />,
  play: async () => {
    const dialog = await add()
    await userEvent.click(dialog.getByRole("option", { name: /950 Spruce St/ }))
    await userEvent.click(dialog.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("button", { name: "Add address" })).toBeNull())
    await expect((await card()).getByText("950 Spruce St, Louisville, CO")).toBeInTheDocument()
  },
}
/** The same on the job's page. */
export const NeededOnJob: Story = { name: "Address needed, job", globals: laptop, render: () => <OnJob street={ADDRESS_NEEDED} /> }
export const NeededOnJobPhone: Story = { ...NeededOnJob, name: "Address needed, job, phone", globals: phone }
export const EditingOnJob: Story = { name: "Editing, job", globals: laptop, render: () => <OnJob />, play: async () => void (await edit()) }
/** And on a Draft quote, before it is sent. */
export const NeededOnQuote: Story = { name: "Address needed, quote", globals: laptop, render: () => <OnQuote /> }
export const NeededOnQuotePhone: Story = { ...NeededOnQuote, name: "Address needed, quote, phone", globals: phone }
