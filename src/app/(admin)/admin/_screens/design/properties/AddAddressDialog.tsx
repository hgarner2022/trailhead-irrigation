"use client"

import { useState } from "react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { useServiceArea } from "@/components/blocks/service-area-context"
import type { PlaceProvider } from "@/lib/places"
import { AddressFields } from "../../AddressFields"
import { NO_ADDRESS, addressProblems, noProblems, type PropertyAddress } from "../../address-fields-model"

// PROTOTYPE, nothing wired. "Add address" for a property that has none: the one dialog the customer, the job and the quote open. The address is the property's, so adding it in one place
// fills it in on the other two.

export function AddAddressDialog({ message, provider, onSave, onClose }: { message: string; provider: PlaceProvider; onSave: (address: PropertyAddress) => void; onClose: () => void }) {
  const area = useServiceArea()
  const [at, setAt] = useState<PropertyAddress>(NO_ADDRESS)
  const [tried, setTried] = useState(false)
  const problems = addressProblems(at, area)
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Add address"
      message={message}
      confirmLabel="Save address"
      size="md"
      slot="add-address"
      onConfirm={async () => {
        setTried(true)
        // each problem shows under its own field, so the dialog's one line stays empty
        if (!noProblems(problems)) return { ok: false, message: "" }
        onSave(at)
        return { ok: true }
      }}
    >
      <AddressFields value={at} onChange={setAt} provider={provider} problems={tried ? problems : undefined} autoFocus />
    </ConfirmDialog>
  )
}
