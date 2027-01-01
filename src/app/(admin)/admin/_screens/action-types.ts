import type { TimeOffValue } from "@/components/blocks/time-off-model"
import type { TimelineLine } from "@/lib/events/timeline"
import type { ChecklistRow } from "@/lib/checklist/types"
import type { PhotoItem } from "@/lib/photos/types"

/**
 * What an admin server action answers (`(shell)/actions.ts`): done with whatever the screen reads back, or the API's own words
 * for why not. The screens take their actions as optional props of this shape; the catalog passes none and they stay local.
 */
export type Outcome<T = undefined> = { ok: true; data: T } | { ok: false; message: string; /** a move or a new job the office may book over: what `schedule.check` found, in its words; nothing changed. Send the same call again with `confirm` to book it */ conflicts?: string[] }

/**
 * What the Photos block can do (`(shell)/photo-actions.ts`): `add` records a photo whose file the browser already sent to the store
 * (`photos.add`), `show` turns "Show to customer" on or off (`photos.update`), `remove` is a soft delete (`photos.remove`). A tech may add and
 * remove their own on a visit they had; showing is a manager's.
 */
export interface PhotoActions {
  add: (visitId: string, blobKey: string) => Promise<Outcome<PhotoItem>>
  show: (photoId: string, shown: boolean) => Promise<Outcome<PhotoItem>>
  remove: (photoId: string) => Promise<Outcome>
}

/**
 * What the visit's checklist can do (`(shell)/checklist-actions.ts`): `list` reads the items (the first read makes the visit's own copy of its
 * service's checklist), `update` ticks, unticks or writes a note, `addPhoto` records a photo whose file the browser already sent to the store, for
 * one item. Without them (the catalog) the checklist card is not drawn.
 */
export interface ChecklistActions {
  list: (visitId: string) => Promise<Outcome<ChecklistRow[]>>
  update: (itemId: string, change: { done?: boolean; note?: string | null }) => Promise<Outcome<ChecklistRow>>
  addPhoto: (visitId: string, blobKey: string, itemId: string) => Promise<Outcome<PhotoItem>>
}

/** What a note can be added to (`events.note`), and the action that adds one: it answers the note as a line of the story. */
export type NoteAbout = "customer" | "property" | "job" | "visit" | "quote" | "request"
export type AddNote = (about: NoteAbout, aboutId: string, text: string) => Promise<Outcome<TimelineLine>>

/** What People's Time off can do (`(shell)/time-off-actions.ts`): `add` makes the days and hours (answering the visits already inside, which stay where they are), `remove` takes one day away. */
export interface TimeOffActions {
  add: (value: TimeOffValue) => Promise<Outcome<{ visitsInside: { id: string; label: string }[] }>>
  remove: (id: string) => Promise<Outcome>
  /** Approve or Decline on a waiting request; absent in a story that shows none */
  answer?: (id: string, answer: "approve" | "decline", note?: string) => Promise<Outcome<{ told: boolean }>>
}


/**
 * A staff member's picture (`(shell)/person-photo-actions.ts`): `set` keeps a file the browser already sent to the store (`people.setPhoto`), `remove`
 * takes the picture away (`people.removePhoto`). An admin for anyone, a tech for themselves. Without them no photo button is drawn.
 */
export interface PersonPhotoActions {
  set: (personId: string, blobKey: string) => Promise<Outcome>
  remove: (personId: string) => Promise<Outcome>
  /** the upload itself; swapped in stories and tests */
  send?: (file: File, personId: string) => Promise<string>
}
