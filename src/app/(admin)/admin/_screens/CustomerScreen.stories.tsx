import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import type { AdminData, Client } from "@/lib/admin/types"
import { customerPageOf, type ApiInvoiceRow } from "./customer-page-model"
import { CustomerPage, type CustomerDialog } from "./design/CustomerPage"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import type { VisitActions } from "./visit-actions-types"

// The live Customer page (`/admin/customers/<id>`) at 1280 (Laptop) and 375 (Phone), over fixtures in the shape the live loader builds: a Season Pass customer with an invoice
// out, a new customer with nothing yet, and a technician's view of the same customer. The page is the reviewed prototype's (`Admin/Customer page`); these show it with the live
// buttons (New job, Send a text, Edit, Archive customer) and without what has no backend. Dec 16 2026: an archived customer (the banner and Unarchive), a customer marked
// Do not service (the red tag, the box in Edit), the Archive dialog, its refusal while a job is open, and Contact by in the Consent card. Nothing is sent.

const meta = { title: "Screens/Customer page", parameters: { layout: "fullscreen", docs: { description: { component: "The Customer page as the live admin draws it, over fixtures in the shape the live loader builds." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const ok = async () => ({ ok: true as const, data: undefined })
const actions = { sendText: ok, updateProperty: ok, addNote: async () => ({ ok: true as const, data: { id: "n", at: JOBS_TODAY, actor: "Ryan", what: "Note", kind: "note" as const } }), sendCardUpdateLink: ok, checkDelivery: async () => ({ ok: true as const, data: 0 }), createVisit: ok, sellPass: ok } as unknown as VisitActions
const invoice: ApiInvoiceRow = { id: "inv1", number: "INV-2026-0042", customerId: "c-dana", customerName: "Dana Reed", street: "1 Elm St", jobId: "job_p-office", jobName: "Repair", amount: 145, balance: 145, sentOn: "2026-11-06", dueOn: "2026-11-26", paidOn: null, status: "sent", who: null, whoId: null, remindedToday: false }
const nora: Client = { id: "c-nora", firstName: "Nora", lastName: "Ortiz", town: "Erie", address: "9 Oak St", email: "nora@example.com", phone: "+19705550188", jobberUrl: "", hasPass: false, app: true, properties: [{ id: "prop-nora", town: "Erie", address: "9 Oak St", zones: 6, mustBeHome: false }] }

function render(id: "c-dana" | "c-nora", tech: boolean, invoices: ApiInvoiceRow[], { mark = {}, dialog = null }: { mark?: Partial<Client>; dialog?: CustomerDialog } = {}) {
  const withNora: AdminData = id === "c-nora" ? { ...jobsData, clients: [...jobsData.clients, nora] } : jobsData
  const data: AdminData = { ...withNora, clients: withNora.clients.map((c) => (c.id === id ? { ...c, ...mark } : c)) }
  const client = data.clients.find((c) => c.id === id)!
  const customer = customerPageOf({ client, data, today: JOBS_TODAY, invoices, quotes: [], createdAt: "2026-04-14T15:00:00Z", tech })
  const first = client.properties?.[0]
  return (
    <AdminShell current="customers" user={{ initials: "HG", name: "Hannah" }} tech={tech}>
      <CustomerPage customer={customer} tech={tech} initialDialog={dialog} onOptOut={tech ? undefined : ok} live={{ data, today: JOBS_TODAY, actions, property: first ? { id: first.id, yard: first } : undefined, passId: id === "c-dana" ? "p-office" : undefined, onSaveDetails: ok, onRemind: ok, ...(tech ? {} : { onArchive: ok, onUnarchive: ok, onContactBy: ok }) }} />
    </AdminShell>
  )
}

export const SeasonPass: Story = { name: "Season Pass customer", globals: laptop, render: () => render("c-dana", false, [invoice]), play: async ({ canvas }) => expect(await canvas.findByRole("heading", { level: 1, name: "Dana Reed" })).toBeInTheDocument() }
export const SeasonPassPhone: Story = { name: "Season Pass customer, phone", globals: phone, render: () => render("c-dana", false, [invoice]) }
export const NewCustomer: Story = { name: "New customer", globals: laptop, render: () => render("c-nora", false, []), play: async ({ canvas }) => expect(await canvas.findByText("No jobs yet")).toBeInTheDocument() }
export const NewCustomerPhone: Story = { name: "New customer, phone", globals: phone, render: () => render("c-nora", false, []) }
export const Tech: Story = { name: "Technician", globals: laptop, render: () => render("c-dana", true, [invoice]) }
export const TechPhone: Story = { name: "Technician, phone", globals: phone, render: () => render("c-dana", true, [invoice]) }

const archived = { archivedAt: "2026-11-06T17:00:00Z" }
const marked = { doNotService: { reason: "Two unpaid invoices" } }
/** Archived: the grey status, the banner with the day and Unarchive, and no Archive customer under More. */
export const Archived: Story = {
  name: "Archived customer",
  globals: laptop,
  render: () => render("c-nora", false, [], { mark: archived }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Archived Nov 6. New work brings them back.")).toBeInTheDocument()
    await expect(canvas.getByRole("button", { name: "Unarchive" })).toBeInTheDocument()
  },
}
export const ArchivedPhone: Story = { name: "Archived customer, phone", globals: phone, render: () => render("c-nora", false, [], { mark: archived }) }
/** Do not service: the red tag beside the status; the reason is its tooltip and is never shown to the customer. */
export const DoNotService: Story = {
  name: "Do not service",
  globals: laptop,
  render: () => render("c-nora", false, [], { mark: marked }),
  play: async ({ canvas }) => expect(await canvas.findByTitle("Do not service: Two unpaid invoices")).toBeInTheDocument(),
}
export const DoNotServicePhone: Story = { name: "Do not service, phone", globals: phone, render: () => render("c-nora", false, [], { mark: marked }) }
/** Edit, with the Do not service box ticked and its reason. */
export const EditWithDoNotService: Story = {
  name: "Edit, Do not service",
  globals: laptop,
  render: () => render("c-nora", false, [], { mark: marked, dialog: "edit" }),
  play: async () => expect(await screen.findByText("Do not service this customer")).toBeInTheDocument(),
}
/** Archive customer for a customer with nothing open: the confirmation. */
export const ArchiveDialog: Story = {
  name: "Archive customer",
  globals: laptop,
  render: () => render("c-nora", false, [], { dialog: "archive" }),
  play: async () => expect(await screen.findByText("Archive Nora Ortiz? They leave the Customers list until Show archived is on. New work brings them back.")).toBeInTheDocument(),
}
export const ArchiveDialogPhone: Story = { name: "Archive customer, phone", globals: phone, render: () => render("c-nora", false, [], { dialog: "archive" }) }
/** Archive customer while a job is open: refused, naming the jobs. */
export const ArchiveRefused: Story = {
  name: "Archive customer, open jobs",
  globals: laptop,
  render: () => render("c-dana", false, [invoice], { dialog: "archive" }),
  play: async () => expect(await screen.findByText(/^Open jobs: .*Finish or cancel them first\.$/)).toBeInTheDocument(),
}
/** A technician reads the mark and the archive banner and changes neither. */
export const TechMarked: Story = {
  name: "Technician, archived and Do not service",
  globals: laptop,
  render: () => render("c-dana", true, [invoice], { mark: { ...archived, ...marked } }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Archived Nov 6. New work brings them back.")).toBeInTheDocument()
    await expect(canvas.queryByRole("button", { name: "Unarchive" })).toBeNull()
  },
}
