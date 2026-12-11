/** One item of a visit's checklist as a screen holds it (the API's `ChecklistItemOut`, which this matches). */
export interface ChecklistRow {
  id: string
  visitId: string
  label: string
  position: number
  done: boolean
  /** the first name of the person who ticked it */
  doneBy: string | null
  doneAt: string | null
  note: string | null
  /** the photos taken for this item; each is at `/api/photos/<id>` */
  photos: { id: string }[]
}
