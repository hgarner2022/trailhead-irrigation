"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CustomerCard } from "@/components/blocks/CustomerCard"
import { RecordFacts } from "@/components/blocks/RecordPanel"
import { SectionCard } from "@/components/blocks/SectionCard"
import { TextLink } from "@/components/blocks/TextLink"
import type { AdminData, Visit } from "@/lib/admin/types"
import { formatPhone } from "@/lib/format/contact"
import { PastVisitsCard } from "./design/JobPageParts"
import type { JobActions } from "./job-actions-types"
import type { JobFacts } from "./job-panel-model"
import { pastVisitsOf, propertyOfJob, propertyRowsOf } from "./job-page-model"
import { JobQuoteLink } from "./JobQuoteLink"
import { PanelNotes } from "./PanelNotes"
import { needsAddress } from "@/lib/admin/address-needed"
import { backToProperty, type AddressEdit } from "./AddressFields"
import { PropertyFields } from "./PropertyFields"
import type { VisitActions } from "./visit-actions-types"

// The job page's aside (`JobScreen`): the one CustomerCard, the Quote while the job waits on one, the Property with a manager's Edit in place,
// Past visits at the street, and Notes and history, last. Client.

export function JobAside({ facts, data, today, focus, readOnly, tech, address, actions, visitActions }: { /** the property's address, corrected in Edit */ address?: AddressEdit; facts: JobFacts; data: AdminData; today: string; focus: Visit | undefined; readOnly: boolean; tech: boolean; actions?: JobActions; visitActions?: VisitActions }) {
  const router = useRouter()
  const [editingYard, setEditingYard] = useState(false)
  const { row, client, job } = facts
  const { id: propertyId, yard } = propertyOfJob(facts, focus)
  const rows = propertyRowsOf(yard, !readOnly)
  const canEditYard = !readOnly && !tech && Boolean(propertyId && yard && visitActions)
  const past = pastVisitsOf(data, job.id, propertyId, today)
  const street = row.property.split(", ")[0] ?? ""
  const town = row.property.split(", ").slice(1).join(", ")
  const quote = !readOnly && !tech && actions?.openQuote && (row.stage === "needs-a-quote" || row.stage === "quoted")
  return (
    <>
      <CustomerCard
        customer={{ id: row.customerId, name: row.name, ...(client?.doNotService ? { doNotService: client.doNotService } : {}) }}
        {...(client?.phone && !readOnly ? { phone: formatPhone(client.phone) } : {})}
        address={needsAddress(street) ? ["Address needed"] : [street, town ? `${town}, CO` : ""].filter(Boolean)}
      />
      {quote && (
        <SectionCard title="Quote" id="quote-h">
          <JobQuoteLink jobId={row.id} openQuote={actions!.openQuote!} />
        </SectionCard>
      )}
      {(rows.length > 0 || editingYard || (canEditYard && address)) && (
        <SectionCard title="Property" id="property-h" action={canEditYard && !editingYard ? <TextLink onClick={() => setEditingYard(true)}>Edit</TextLink> : undefined}>
          {editingYard && propertyId && yard ? (
            <PropertyFields propertyId={propertyId} yard={yard} address={address} actions={visitActions} onDone={() => (setEditingYard(false), address && backToProperty())} onCancel={() => setEditingYard(false)} />
          ) : (
            <RecordFacts divided rows={rows.length ? rows : [["Address", needsAddress(street) ? "Address needed" : row.property]]} />
          )}
        </SectionCard>
      )}
      {propertyId && <PastVisitsCard street={street || "this property"} visits={past.visits} total={past.total} customerId={row.customerId} />}
      {job.timeline ? (
        <SectionCard title="Notes and history" id="notes-h">
          <PanelNotes bare about="job" aboutId={job.id} timeline={job.timeline} addNote={actions?.addNote} />
        </SectionCard>
      ) : job.notes ? (
        <SectionCard title="Notes" id="notes-h">
          <p className="whitespace-pre-line type-admin-body">{job.notes}</p>
        </SectionCard>
      ) : null}
    </>
  )
}
