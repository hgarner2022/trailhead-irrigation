import { z } from "zod"
import { MAX_NOTE } from "@/lib/checklist/rules"
import { Id } from "../shared"

export const ChecklistItemOut = z.object({
  id: Id,
  visitId: Id,
  label: z.string(),
  position: z.number().int(),
  done: z.boolean(),
  /** the first name of the person who ticked it; null when open, or when a key ticked it */
  doneBy: z.string().nullable(),
  doneAt: z.string().nullable(),
  note: z.string().nullable(),
  /** the photos taken for this item (ordinary visit photos that carry the item's id); fetch each at `/api/photos/<id>` */
  photos: z.array(z.object({ id: Id })),
})
export type ChecklistItemOutType = z.infer<typeof ChecklistItemOut>

export const ChecklistList = z.object({ data: z.array(ChecklistItemOut) })

export const NoteInput = z.string().max(MAX_NOTE).nullable()
