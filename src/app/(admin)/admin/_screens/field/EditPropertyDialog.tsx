"use client"

import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import type { Yard } from "@/lib/admin/types"
import { PropertyFields } from "../PropertyFields"
import type { VisitActions } from "../visit-actions-types"

// Edit property from the visit: the customer panel's own nine fields (`PropertyFields`, saved through `properties.update`), in the office's one dialog so a tech who finds a new gate code can change it at the gate.
// The form has its own Save and Cancel; the dialog has no buttons of its own.

export function EditPropertyDialog({ propertyId, yard, actions, onClose }: { propertyId: string; yard: Yard; actions?: VisitActions; onClose: () => void }) {
  return (
    <ConfirmDialog open onOpenChange={(o) => !o && onClose()} slot="field-edit-property" title="Edit property" actions="none" size="md">
      <PropertyFields propertyId={propertyId} yard={yard} actions={actions} onDone={onClose} onCancel={onClose} />
    </ConfirmDialog>
  )
}
