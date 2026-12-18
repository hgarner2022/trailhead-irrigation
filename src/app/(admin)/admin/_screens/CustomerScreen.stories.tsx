import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, screen } from "storybook/test"
import { AdminShell } from "@/components/blocks/AdminShell"
import type { AdminData, Client } from "@/lib/admin/types"
import type { PhotoItem } from "@/lib/photos/types"
import { customerPageOf, type ApiInvoiceRow } from "./customer-page-model"
import { CustomerPage, type CustomerDialog } from "./design/CustomerPage"
import { JOBS_TODAY, jobsData, paidJobId } from "./jobs-fixture"
import type { VisitActions } from "./visit-actions-types"

// The live Customer page (`/admin/customers/<id>`) at 1280 (Laptop) and 375 (Phone), over fixtures in the shape the live loader builds: a Season Pass customer with an invoice
// out, a new customer with nothing yet, and a technician's view of the same customer. The page is the reviewed prototype's (`Admin/Customer page`); these show it with the live
// buttons (New job, Send a text, Edit, Archive customer) and without what has no backend. Dec 16 2026: an archived customer (the banner and Unarchive), a customer marked
// Do not service (the red tag, the box in Edit), the Archive dialog, its refusal while a job is open, and Contact by in the Consent card. Nothing is sent.
// Dec 17 2026: Delete customer, under More only for a customer with nothing yet (`customers.delete`), its destructive confirmation and the API's refusal in the dialog.

const meta = { title: "Screens/Customer page", parameters: { layout: "fullscreen", docs: { description: { component: "The Customer page as the live admin draws it, over fixtures in the shape the live loader builds." } } } } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const laptop = { viewport: { value: "laptop", isRotated: false } }
const phone = { viewport: { value: "phone", isRotated: false } }

const ok = async () => ({ ok: true as const, data: undefined })
const actions = { sendText: ok, updateProperty: ok, addNote: async () => ({ ok: true as const, data: { id: "n", at: JOBS_TODAY, actor: "Ryan", what: "Note", kind: "note" as const } }), sendCardUpdateLink: ok, checkDelivery: async () => ({ ok: true as const, data: 0 }), createVisit: ok, sellPass: ok, refundPayment: ok } as unknown as VisitActions
const invoice: ApiInvoiceRow = { id: "inv1", number: "INV-2026-0042", customerId: "c-dana", customerName: "Dana Reed", street: "1 Elm St", jobId: "job_p-office", jobName: "Repair", amount: 145, balance: 145, sentOn: "2026-11-06", dueOn: "2026-11-26", paidOn: null, status: "sent", who: null, whoId: null, remindedToday: false }
const nora: Client = { id: "c-nora", firstName: "Nora", lastName: "Ortiz", town: "Erie", address: "9 Oak St", email: "nora@example.com", phone: "+19705550188", jobberUrl: "", hasPass: false, app: true, properties: [{ id: "prop-nora", town: "Erie", address: "9 Oak St", zones: 6, mustBeHome: false }] }

/** Dana's pass carried on from her 2026 season (`renews_job_id`), so the card reads Renewed from and the earlier season Renewed as. */
const renewedData = (): AdminData => {
  const now = jobsData.passes.find((p) => p.id === "p-office")!
  const last = { ...now, id: "p-2026", number: "TH-2026-0003", season: 2026, status: "lapsed" as const }
  return { ...jobsData, passes: [...jobsData.passes, last], jobs: [...jobsData.jobs!, { id: "p-office", customerId: "c-dana", kind: "pass", status: "open", source: "renewal", visitIds: [], renewsJobId: "p-2026" }] }
}

/** Two photos Dana sent: one on a visit of hers, one with the request her job came from (each the site's sample picture), and one of ours, which the card leaves out. */
const sentPhotos = (data: AdminData): AdminData => {
  const v = data.visits.find((x) => x.clientId === "c-dana")!
  const at = (id: string, o: Partial<PhotoItem>): PhotoItem => ({ id, visitId: v.id, jobId: v.jobId ?? "", customerId: "c-dana", url: "/images/sprinkler-spray-head-lawn.jpg", contentType: "image/jpeg", bytes: 180000, addedBy: "customer", addedByName: null, byCustomer: true, shownToCustomer: false, canRemove: true, createdAt: "2026-11-06T20:00:00Z", ...o })
  return { ...data, photos: [at("ph-visit", {}), at("ph-request", { fromRequest: true, addedAtBooking: true, canRemove: false, createdAt: "2026-11-05T20:00:00Z" }), at("ph-ours", { byCustomer: false, addedBy: "ryan@example.com", addedByName: "Ryan" })] }
}

function render(id: "c-dana" | "c-nora", tech: boolean, invoices: ApiInvoiceRow[], { mark = {}, dialog = null, paid = false, renewed = false, photos = false, deletable = false, onDelete = ok }: { mark?: Partial<Client>; dialog?: CustomerDialog; /** give Dana the paid check job, so Billing has a payment to refund */ paid?: boolean; renewed?: boolean; /** the photos Dana sent */ photos?: boolean; /** `customers.get`'s `deletable`: nothing has happened, so Delete customer is offered */ deletable?: boolean; onDelete?: () => Promise<{ ok: true; data: undefined } | { ok: false; message: string }> } = {}) {
  const begin = renewed ? renewedData() : jobsData
  const start = photos ? sentPhotos(begin) : begin
  const base: AdminData = paid ? { ...start, jobs: start.jobs!.map((j) => (j.id === paidJobId ? { ...j, customerId: "c-dana" } : j)) } : start
  const withNora: AdminData = id === "c-nora" ? { ...base, clients: [...base.clients, nora] } : base
  const data: AdminData = { ...withNora, clients: withNora.clients.map((c) => (c.id === id ? { ...c, ...mark } : c)) }
  const client = data.clients.find((c) => c.id === id)!
  // Dana has texted back once: her reply sits in the Messages card as Replied by text (from the shared inbox, `conversations.get`)
  const replies = id === "c-dana" ? [{ id: "in-dana", direction: "in" as const, body: "Gate will be unlocked.", at: "2026-11-11T18:20:00Z" }] : []
  const customer = customerPageOf({ client, data, today: JOBS_TODAY, invoices, quotes: [], replies, createdAt: "2026-04-14T15:00:00Z", tech, deletable })
  const first = client.properties?.[0]
  return (
    <AdminShell current="customers" user={{ initials: "HG", name: "Hannah" }} tech={tech}>
      <CustomerPage customer={customer} tech={tech} initialDialog={dialog} onOptOut={tech ? undefined : ok} live={{ data, today: JOBS_TODAY, actions, property: first ? { id: first.id, yard: first } : undefined, passId: id === "c-dana" ? "p-office" : undefined, onSaveDetails: ok, onRemind: ok, ...(tech ? {} : { onArchive: ok, onUnarchive: ok, onContactBy: ok, onEmailOffers: ok, onRecordPayment: ok, onDelete }) }} />
    </AdminShell>
  )
}

export const SeasonPass: Story = {
  name: "Season Pass customer",
  globals: laptop,
  render: () => render("c-dana", false, [invoice]),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { level: 1, name: "Dana Reed" })).toBeInTheDocument()
    await expect(canvas.getAllByText("Replied by text").length).toBeGreaterThan(0)
  },
}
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
/** Collect payment, with an invoice out: the Invoices list's own "How is this paid?" for that invoice (Dec 17 2026). */
export const Collect: Story = {
  name: "Collect payment",
  globals: laptop,
  render: () => render("c-dana", false, [invoice], { dialog: "collect" }),
  play: async () => expect(await screen.findByText("Invoice INV-2026-0042 · Repair · $145 unpaid")).toBeInTheDocument(),
}
export const CollectPhone: Story = { name: "Collect payment, phone", globals: phone, render: () => render("c-dana", false, [invoice], { dialog: "collect" }) }
/** Refund, from a payment row's More: the job page's own confirmation. */
export const Refund: Story = {
  name: "Refund a payment",
  globals: laptop,
  render: () => render("c-dana", false, [], { paid: true }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /More for the \$145 payment/ }))
    await userEvent.click(await screen.findByRole("menuitem", { name: /Refund \$145/ }))
    await expect(await screen.findByText("Takes back the $145 recorded by Check #1038. It is a refund row on the job and nothing is deleted.")).toBeInTheDocument()
  },
}
export const RefundPhone: Story = { name: "Refund a payment, phone", globals: phone, render: () => render("c-dana", false, [], { paid: true }) }
/** A pass that carried on from last season: Renewed from on the Season Pass card, and Renewed as on the earlier season. */
export const Renewed: Story = {
  name: "Season Pass, renewed from last season",
  globals: laptop,
  render: () => render("c-dana", false, [], { renewed: true }),
  play: async ({ canvas }) => expect(await canvas.findByText(/^Renewed from/)).toBeInTheDocument(),
}
export const RenewedPhone: Story = { name: "Season Pass, renewed from last season, phone", globals: phone, render: () => render("c-dana", false, [], { renewed: true }) }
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

/** The Photos card: what Dana sent, on a visit and with her request, staff only and with no Remove (ours stay on the job's page). */
export const CustomerPhotos: Story = {
  name: "Photos from the customer",
  globals: laptop,
  render: () => render("c-dana", false, [], { photos: true }),
  play: async () => {
    const card = (await screen.findByRole("heading", { name: "Photos" })).closest("section")!
    await expect(card.querySelectorAll("img")).toHaveLength(2)
    await expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull()
  },
}
export const CustomerPhotosPhone: Story = { name: "Photos from the customer, phone", globals: phone, render: () => render("c-dana", false, [], { photos: true }) }

/** The Consent card's email switch: the office records that Nora said yes (the dialog asks how she said it and a line of what she said); no switch for texts (nothing sends marketing texts). */
export const EmailOffersOptIn: Story = {
  name: "Tips and offers by email, opt in",
  globals: laptop,
  render: () => render("c-nora", false, []),
  play: async () => {
    await expect(screen.queryByRole("switch", { name: "Marketing text" })).toBeNull()
    ;(await screen.findByRole("switch", { name: "Marketing email" })).click()
    await expect(await screen.findByRole("dialog", { name: "Opt Nora in to marketing email" })).toBeInTheDocument()
  },
}
export const EmailOffersOptInPhone: Story = { ...EmailOffersOptIn, name: "Tips and offers by email, opt in, phone", globals: phone }

const DELETE_WORDS = "Delete Nora Ortiz? Nothing has happened for this customer: no jobs, no messages, no payments. This cannot be undone."
/** A customer with nothing yet: Delete customer is the destructive item under More, and opens the prototype's confirmation. */
export const DeleteCustomer: Story = {
  name: "Delete customer",
  globals: laptop,
  render: () => render("c-nora", false, [], { deletable: true }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "More" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete customer" }))
    await expect(await screen.findByText(DELETE_WORDS)).toBeInTheDocument()
    await expect(screen.getByRole("button", { name: "Delete customer" })).toBeInTheDocument()
  },
}
export const DeleteCustomerPhone: Story = { name: "Delete customer, phone", globals: phone, render: () => render("c-nora", false, [], { deletable: true, dialog: "delete" }), play: async () => expect(await screen.findByText(DELETE_WORDS)).toBeInTheDocument() }
/** The API reads the rule again at the press: a customer who got something since the page was drawn is refused, in its words, inside the dialog. */
export const DeleteRefused: Story = {
  name: "Delete customer, refused",
  globals: laptop,
  render: () => render("c-nora", false, [], { deletable: true, dialog: "delete", onDelete: async () => ({ ok: false as const, message: "Only a customer with nothing yet can be deleted: no jobs, no messages, no payments. Archive the customer instead." }) }),
  play: async ({ userEvent }) => {
    await userEvent.click(await screen.findByRole("button", { name: "Delete customer" }))
    await expect(await screen.findByText(/^Only a customer with nothing yet can be deleted/)).toBeInTheDocument()
  },
}
/** A customer with work: no Delete customer anywhere. */
export const NoDeleteWithHistory: Story = {
  name: "Customer with jobs, no Delete",
  globals: laptop,
  render: () => render("c-dana", false, [invoice]),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "More" }))
    await expect(await screen.findByRole("menuitem", { name: "Edit" })).toBeInTheDocument()
    await expect(screen.queryByRole("menuitem", { name: "Delete customer" })).toBeNull()
    await userEvent.keyboard("{Escape}")
  },
}
