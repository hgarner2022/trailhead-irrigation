import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import type { AdminData, Client } from "@/lib/admin/types"
import { customerPageOf, type ApiInvoiceRow } from "./customer-page-model"
import { CustomerPage } from "./design/CustomerPage"
import { JOBS_TODAY, jobsData } from "./jobs-fixture"
import type { VisitActions } from "./visit-actions-types"

// The live Customer page (`/admin/customers/<id>`) at 1280 (Laptop) and 375 (Phone), over fixtures in the shape the live loader builds: a Season Pass customer with an invoice
// out, a new customer with nothing yet, and a technician's view of the same customer. The page is the reviewed prototype's (`Admin/Customer page`); these show it with the live
// buttons (New job, Send a text, Edit) and without what has no backend. Nothing is sent.

const meta = { title: "Screens/Customer page", parameters: { layout: "fullscreen", docs: { description: { component: "The Customer page as the live admin draws it, over fixtures in the shape the live loader builds." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const ok = async () => ({ ok: true as const, data: undefined })
const actions = { sendText: ok, updateProperty: ok, addNote: async () => ({ ok: true as const, data: { id: "n", at: JOBS_TODAY, actor: "Ryan", what: "Note", kind: "note" as const } }), sendCardUpdateLink: ok, checkDelivery: async () => ({ ok: true as const, data: 0 }), createVisit: ok, sellPass: ok } as unknown as VisitActions
const invoice: ApiInvoiceRow = { id: "inv1", number: "INV-2026-0042", customerId: "c-dana", customerName: "Dana Reed", street: "1 Elm St", jobId: "job_p-office", jobName: "Repair", amount: 145, balance: 145, sentOn: "2026-11-06", dueOn: "2026-11-26", paidOn: null, status: "sent", who: null, whoId: null, remindedToday: false }
const nora: Client = { id: "c-nora", firstName: "Nora", lastName: "Ortiz", town: "Erie", address: "9 Oak St", email: "nora@example.com", phone: "+19705550188", jobberUrl: "", hasPass: false, app: true, properties: [{ id: "prop-nora", town: "Erie", address: "9 Oak St", zones: 6, mustBeHome: false }] }

function render(id: "c-dana" | "c-nora", tech: boolean, invoices: ApiInvoiceRow[]) {
  const data: AdminData = id === "c-nora" ? { ...jobsData, clients: [...jobsData.clients, nora] } : jobsData
  const client = data.clients.find((c) => c.id === id)!
  const customer = customerPageOf({ client, data, today: JOBS_TODAY, invoices, quotes: [], createdAt: "2026-04-14T15:00:00Z", tech })
  const first = client.properties?.[0]
  return (
    <AdminShell current="customers" user={{ initials: "HG", name: "Hannah" }} tech={tech}>
      <CustomerPage customer={customer} tech={tech} onOptOut={tech ? undefined : ok} live={{ data, today: JOBS_TODAY, actions, property: first ? { id: first.id, yard: first } : undefined, passId: id === "c-dana" ? "p-office" : undefined, onSaveDetails: ok, onRemind: ok }} />
    </AdminShell>
  )
}

export const SeasonPass: Story = { name: "Season Pass customer", globals: laptop, render: () => render("c-dana", false, [invoice]), play: async ({ canvas }) => expect(await canvas.findByRole("heading", { level: 1, name: "Dana Reed" })).toBeInTheDocument() }
export const SeasonPassPhone: Story = { name: "Season Pass customer, phone", globals: phone, render: () => render("c-dana", false, [invoice]) }
export const NewCustomer: Story = { name: "New customer", globals: laptop, render: () => render("c-nora", false, []), play: async ({ canvas }) => expect(await canvas.findByText("No jobs yet")).toBeInTheDocument() }
export const NewCustomerPhone: Story = { name: "New customer, phone", globals: phone, render: () => render("c-nora", false, []) }
export const Tech: Story = { name: "Technician", globals: laptop, render: () => render("c-dana", true, [invoice]) }
export const TechPhone: Story = { name: "Technician, phone", globals: phone, render: () => render("c-dana", true, [invoice]) }
