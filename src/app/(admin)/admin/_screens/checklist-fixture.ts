import type { ChecklistRow } from "@/lib/checklist/types"
import { CHECKLISTS } from "@/lib/checklists"
import type { PhotoItem } from "@/lib/photos/types"
import type { ChecklistActions } from "./action-types"

// In-memory stand-ins for the checklist's server actions, for the stories and the tests: the same shapes the API answers, nothing sent anywhere.

export const VISIT = "visit-checklist-1"

export const rowsFor = (labels: readonly string[], done = 0, visitId = VISIT): ChecklistRow[] =>
  labels.map((label, position) => ({ id: `item-${position}`, visitId, label, position, done: position < done, doneBy: position < done ? "Ryan" : null, doneAt: position < done ? "2026-12-11T15:00:00Z" : null, note: null, photos: [] }))

export interface FakeOptions {
  /** the visit's items; the repair's template by default */
  rows?: ChecklistRow[]
  /** the first read fails with these words */
  listRefusal?: string
  /** a tick of this item is refused with these words */
  tickRefusal?: { id: string; message: string }
  /** every answer waits this long (ms) */
  delay?: number
}

/** A pretend checklist: ticks, notes and photos change a copy held here, as the API would. */
export function fakeChecklistActions(opts: FakeOptions = {}) {
  let rows = (opts.rows ?? rowsFor(CHECKLISTS.repair!, 1)).map((r) => ({ ...r, photos: [...r.photos] }))
  const wait = () => new Promise((resolve) => setTimeout(resolve, opts.delay ?? 0))
  let photo = 0
  const calls = { list: [] as string[], update: [] as { id: string; change: { done?: boolean; note?: string | null } }[], addPhoto: [] as { visitId: string; blobKey: string; itemId: string }[] }
  const actions: ChecklistActions = {
    list: async (visitId) => {
      calls.list.push(visitId)
      await wait()
      return opts.listRefusal ? { ok: false, message: opts.listRefusal } : { ok: true, data: rows.map((r) => ({ ...r })) }
    },
    update: async (id, change) => {
      calls.update.push({ id, change })
      await wait()
      if (opts.tickRefusal && opts.tickRefusal.id === id && change.done !== undefined) return { ok: false, message: opts.tickRefusal.message }
      rows = rows.map((r) =>
        r.id !== id ? r : {
          ...r,
          ...(change.done === undefined ? {} : { done: change.done, doneBy: change.done ? "Ryan" : null, doneAt: change.done ? "2026-12-11T15:00:00Z" : null }),
          ...(change.note === undefined ? {} : { note: change.note }),
        },
      )
      return { ok: true, data: rows.find((r) => r.id === id)! }
    },
    addPhoto: async (visitId, blobKey, itemId) => {
      calls.addPhoto.push({ visitId, blobKey, itemId })
      await wait()
      const id = `photo-${++photo}`
      rows = rows.map((r) => (r.id === itemId ? { ...r, photos: [...r.photos, { id }] } : r))
      const item: PhotoItem = { id, visitId, jobId: "job-1", customerId: "c-1", url: `/api/photos/${id}`, contentType: "image/jpeg", bytes: 1000, addedBy: "staff", addedByName: null, byCustomer: false, shownToCustomer: false, checklistItemId: itemId, canRemove: true, createdAt: "2026-12-11T15:00:00Z" }
      return { ok: true, data: item }
    },
  }
  return { actions, calls }
}

/** A small grey square stands in for a photo, so a story needs no server. */
export const PLACEHOLDER_PHOTO = () => "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56'%3E%3Crect width='56' height='56' fill='%23d6d3d1'/%3E%3C/svg%3E"
