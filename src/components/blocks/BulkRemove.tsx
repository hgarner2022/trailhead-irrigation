"use client"

import { useState, type ReactNode } from "react"
import { SelectField } from "./SelectField"
import { ConfirmDialog, type ConfirmOutcome } from "./ConfirmDialog"
import { FormRow } from "./FormRow"
import type { GridBulkAction } from "./data-grid-toolbar"

// Bulk archive and bulk delete for any DataGrid: the two buttons for its bulk bar and the one confirm they open (the admin's ConfirmDialog).
// A list says what each action may not touch (`archiveStays`, `deleteStays` answer why a row stays, or nothing), so the dialog counts only what
// will change and names the rest. Nothing is done until the confirm is pressed. A list that passes neither handler gets no checkboxes.

export interface BulkRemoveOptions<T> {
  /** one and many: ["request", "requests"] */
  noun: [string, string]
  onArchive?: (rows: T[], reason: string) => void | ConfirmOutcome | Promise<void | ConfirmOutcome>
  onDelete?: (rows: T[]) => void | ConfirmOutcome | Promise<void | ConfirmOutcome>
  /** why this row is not archived: "Already archived" */
  archiveStays?: (row: T) => string | undefined
  /** why this row is not deleted: "Has jobs or payments" */
  deleteStays?: (row: T) => string | undefined
  /** archive asks why, where the record keeps a reason */
  reasons?: readonly string[]
}

type Open<T> = { kind: "archive" | "delete"; rows: T[]; clear: () => void }

export function useBulkRemove<T>({ noun, onArchive, onDelete, archiveStays, deleteStays, reasons }: BulkRemoveOptions<T>): { actions: GridBulkAction<T>[]; dialog: ReactNode } {
  const [open, setOpen] = useState<Open<T> | null>(null)
  const [reason, setReason] = useState(reasons?.[0] ?? "")
  const ask = (kind: Open<T>["kind"]) => (rows: T[], clear: () => void) => {
    setReason(reasons?.[0] ?? "")
    setOpen({ kind, rows, clear })
  }
  const actions: GridBulkAction<T>[] = [
    ...(onArchive ? [{ label: "Archive", onClick: ask("archive") }] : []),
    ...(onDelete ? [{ label: "Delete", destructive: true, onClick: ask("delete") }] : []),
  ]
  if (!open) return { actions, dialog: null }

  const deleting = open.kind === "delete"
  const verb = deleting ? "Delete" : "Archive"
  const why = (deleting ? deleteStays : archiveStays) ?? (() => undefined)
  const going = open.rows.filter((r) => !why(r))
  const staying = new Map<string, number>()
  for (const row of open.rows) {
    const said = why(row)
    if (said) staying.set(said, (staying.get(said) ?? 0) + 1)
  }
  const count = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`

  // no body at all when there is nothing to say, so the dialog leaves no empty band
  const asksReason = !deleting && Boolean(reasons) && going.length > 0

  return {
    actions,
    dialog: (
      <ConfirmDialog
        open
        onOpenChange={(next) => !next && setOpen(null)}
        title={going.length ? `${verb} ${count(going.length)}?` : `Nothing to ${verb.toLowerCase()}`}
        message={going.length && deleting ? "This cannot be undone." : undefined}
        destructive={deleting}
        confirmLabel={going.length ? `${verb} ${count(going.length)}` : undefined}
        slot={`bulk-${open.kind}-dialog`}
        onConfirm={async () => {
          const out = (await (deleting ? onDelete?.(going) : onArchive?.(going, reason))) ?? { ok: true as const }
          if (out.ok) open.clear()
          return out
        }}
      >
        {(staying.size > 0 || asksReason) && (
          <>
            {staying.size > 0 && (
              <ul data-slot="bulk-staying" className="type-admin-body text-muted-foreground">
                {[...staying].map(([said, n]) => (
                  <li key={said}>{`${said}: ${count(n)} ${n === 1 ? "stays" : "stay"} as ${n === 1 ? "it is" : "they are"}.`}</li>
                ))}
              </ul>
            )}
            {asksReason && (
              <FormRow label="Reason">
                <SelectField value={reason} onChange={(e) => setReason(e.target.value)}>
                  {reasons?.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </SelectField>
              </FormRow>
            )}
          </>
        )}
      </ConfirmDialog>
    ),
  }
}
