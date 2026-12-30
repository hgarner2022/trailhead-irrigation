"use client"

import type { CustomerPageLoad } from "../(shell)/customers/load"
import { addressEditOf } from "./address-edit"
import type { Outcome } from "./action-types"
import { CustomerPage } from "./design/CustomerPage"
import type { EditedDetails } from "./design/CustomerDialogs"
import type { RecordPayment } from "./design/CustomerMoneyDialogs"
import type { VisitActions } from "./visit-actions-types"

// The live Customer page: the reviewed page (`design/CustomerPage.tsx`) over one customer on real data and real actions (docs/plans/2026-12-07-build-plan.md, stage 4).
// It replaced the customer side panel. A technician gets the page without money, the card, the gate code, the access note, the contact phone or any edit (docs/ROLES.md).

export interface CustomerScreenProps {
  load: CustomerPageLoad
  tech: boolean
  /** ISO datetime */
  today: string
  actions: VisitActions
  onSaveDetails: (v: EditedDetails) => Promise<Outcome>
  onRemind: (invoiceId: string, number: string) => Promise<Outcome>
  onOptOut: () => Promise<Outcome>
  /** Collect payment (`payments.record` on a job); never handed to a technician */
  onRecordPayment?: RecordPayment
  /** Archive customer and Unarchive (`customers.archive`, `customers.unarchive`); without them (a story with no backend) the page offers neither */
  onArchive?: () => Promise<Outcome>
  onUnarchive?: () => Promise<Outcome>
  /** Delete customer (`customers.delete`), offered only while the customer has nothing yet; never handed to a technician */
  onDelete?: () => Promise<Outcome>
  /** the Consent card's Contact by (`customers.setContactBy`) */
  onContactBy?: (contactBy: "text" | "email" | "both") => Promise<Outcome>
  /** the Consent card's email marketing switch (`customers.setEmailMarketing`): the office records the customer's answer */
  onEmailOffers?: (on: boolean, note?: string) => Promise<Outcome>
}

export function CustomerScreen({ load, tech, today, actions, onSaveDetails, onRemind, onOptOut, onRecordPayment, onArchive, onUnarchive, onDelete, onContactBy, onEmailOffers }: CustomerScreenProps) {
  const place = load.property
  const address = tech ? undefined : addressEditOf({ propertyId: place?.id, street: place?.yard.address, town: place?.yard.town }, actions)
  return (
    <CustomerPage
      customer={load.page}
      tech={tech}
      onCheckDelivery={async () => (await actions.checkDelivery?.()) ?? { ok: false as const, message: "Not available." }}
      onOptOut={tech ? undefined : onOptOut}
      live={{ data: load.data, today, actions, property: load.property, address, passId: load.passId, onSaveDetails, onRemind, ...(tech ? {} : { onArchive, onUnarchive, onDelete, onContactBy, onEmailOffers, onRecordPayment }) }}
    />
  )
}
