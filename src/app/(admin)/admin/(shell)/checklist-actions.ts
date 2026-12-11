"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { checklistList, checklistUpdate } from "@/api/v1/checklist/handlers"
import { photosAdd } from "@/api/v1/photos/handlers"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import type { ChecklistRow } from "@/lib/checklist/types"
import type { PhotoItem } from "@/lib/photos/types"
import { act, failure, type ActionOutcome } from "./act"

// The visit checklist's server actions (docs/DATA_MODEL.md `checklist_item`). The checklist is read when the card mounts, never with the page's
// `AdminData`, and a tick or a note is quiet: it refreshes nothing (the card holds the items), so ticking six boxes does not reload the page six times.
// An admin and a tech may both use them; the API holds a tech to the visits they have had. Adding a photo goes through `act`, as every photo does,
// because the Photos block on the same page must show it too.

async function quiet<T>(run: (ctx: Awaited<ReturnType<typeof ctxFromSession>>) => Promise<T>): Promise<ActionOutcome<T>> {
  await requireAdmin("tech")
  try {
    return { ok: true, data: await run(await ctxFromSession()) }
  } catch (error) {
    return failure(error)
  }
}

/** `checklist.list`: the visit's items; the first ask makes the visit's own copy of its service's checklist. */
export const loadChecklist = async (visitId: string): Promise<ActionOutcome<ChecklistRow[]>> => quiet(async (ctx) => (await callApi(ctx, checklistList, { id: visitId })).data)

/** `checklist.update`: tick or untick an item, or write or clear its note. */
export const updateChecklistItem = async (itemId: string, change: { done?: boolean; note?: string | null }): Promise<ActionOutcome<ChecklistRow>> =>
  quiet((ctx) => callApi(ctx, checklistUpdate, { id: itemId, ...change }))

/** `photos.add` for a checklist item: the browser's finished upload becomes the visit's photo, carrying the item's id. */
export const addChecklistPhoto = async (visitId: string, blobKey: string, itemId: string): Promise<ActionOutcome<PhotoItem>> =>
  act((ctx) => callApi(ctx, photosAdd, { id: visitId, blobKey, checklistItemId: itemId }), "tech")
