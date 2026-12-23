import "server-only"
import type { Metadata } from "next"
import { cache } from "react"
import { CustomerScreen } from "@/app/(admin)/admin/_screens/CustomerScreen"
import { RecordNotFound } from "@/app/(admin)/admin/_screens/design/RecordStates"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { customerHeading } from "@/lib/admin/record-title"
import { recordMetadata } from "@/lib/admin/record-metadata"
import { requireAdmin } from "@/lib/auth/guard"
import { recordMarketingOptOut } from "../../actions"
import { archiveCustomer, deleteCustomer, setCustomerContactBy, setCustomerEmailOffers, unarchiveCustomer, updateCustomerDetails } from "../../customer-actions"
import { recordInvoicePayment, remindInvoice } from "../../invoice-actions"
import { visitActions } from "../../visit-action-set"
import { loadCustomerPage } from "../load"

// Always the live numbers, read fresh for the signed-in admin.
export const dynamic = "force-dynamic"

// read once per request, for the tab and for the page
const loadPage = cache(async (id: string) => {
  const principal = await requireAdmin()
  const tech = principal.role === "tech"
  return { tech, load: await loadCustomerPage(await ctxFromSession(), id, { tech }) }
})

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { load } = await loadPage((await params).id)
  return recordMetadata(load && customerHeading({ name: load.page.name }), "Customer")
}

// The two actions that belong to this customer are handed over with `.bind`, never an inline arrow: a function made in a server component cannot cross to the client.
/** One customer, on a page of its own. A customer who is not the organization's, or a tech's other customer, reads as one that is not there. */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { tech, load } = await loadPage(id)
  if (!load) return <RecordNotFound section="customers" />
  return (
    <CustomerScreen
      key={load.page.id}
      load={load}
      tech={tech}
      today={new Date().toISOString()}
      actions={visitActions}
      onSaveDetails={updateCustomerDetails.bind(null, id)}
      onRemind={remindInvoice}
      {...(tech ? {} : { onRecordPayment: recordInvoicePayment })}
      onOptOut={recordMarketingOptOut.bind(null, id)}
      onArchive={archiveCustomer.bind(null, id)}
      onUnarchive={unarchiveCustomer.bind(null, id)}
      {...(tech ? {} : { onDelete: deleteCustomer.bind(null, id) })}
      onContactBy={setCustomerContactBy.bind(null, id)}
      onEmailOffers={setCustomerEmailOffers.bind(null, id)}
    />
  )
}
