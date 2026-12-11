import "server-only"
import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { ensureChecklist } from "@/lib/checklist/server/ensure"
import { ApiError, notFound } from "../../core/errors"
import type { Ctx } from "../../core/context"
import { defineHandler } from "../../core/handler"
import { assertCanRead, loadVisitRow, type VisitRow } from "../photos/access"
import { Id } from "../shared"
import { ChecklistItemOut, ChecklistList, NoteInput, type ChecklistItemOutType } from "./schemas"

// The visit's checklist (docs/DATA_MODEL.md `checklist_item`): staff only, quiet (no event, no message, no Home row). Who may touch a visit is the
// photos' rule (`photos/access.ts`): an admin and a write key every visit, a tech the visits they have had, a read key reads. A customer, by session
// or by a text's link, and the anonymous caller are refused: the customer's "What we did" is a later feature and reads its own way.

const visitInput = z.object({ id: Id.describe("The visit's id.") })

/** Refuses a customer and the anonymous caller, then asks the photos' rule whether this staff caller may use the visit. */
async function assertStaff(ctx: Ctx, visit: VisitRow): Promise<void> {
  const p = ctx.principal
  if (p.kind === "public" || (p.kind === "person" && p.type === "customer")) throw new ApiError("forbidden", "The checklist is for staff")
  await assertCanRead(ctx, visit)
}

/** The visit has stopped: nothing on a canceled or skipped visit changes. */
const stopped = (visit: Pick<VisitRow, "status">) => visit.status === "cancelled" || visit.status === "skipped"

type ItemRow = typeof s.checklistItem.$inferSelect

/** Rows as the API shows them: the first name of whoever ticked it and the photos taken for each item. */
async function shape(ctx: Ctx, rows: ItemRow[]): Promise<ChecklistItemOutType[]> {
  if (rows.length === 0) return []
  const ids = rows.map((r) => r.id)
  const photos = await ctx.db
    .select({ id: s.photo.id, itemId: s.photo.checklistItemId })
    .from(s.photo)
    .where(and(inArray(s.photo.checklistItemId, ids), isNull(s.photo.deletedAt), isNotNull(s.photo.checklistItemId)))
    .orderBy(asc(s.photo.createdAt), asc(s.photo.id))
  const doers = [...new Set(rows.map((r) => r.doneBy).filter((x): x is string => Boolean(x)))]
  const names = new Map<string, string>()
  if (doers.length > 0) for (const p of await ctx.db.select({ id: s.person.id, name: s.person.name }).from(s.person).where(inArray(s.person.id, doers))) names.set(p.id, p.name.split(/\s+/)[0] ?? p.name)
  return rows.map((r) => ({
    id: r.id, visitId: r.visitId, label: r.label, position: r.position, done: r.done,
    doneBy: r.doneBy ? (names.get(r.doneBy) ?? null) : null,
    doneAt: r.doneAt ? r.doneAt.toISOString() : null,
    note: r.note,
    photos: photos.filter((p) => p.itemId === r.id).map((p) => ({ id: p.id })),
  }))
}

const itemsOf = (ctx: Ctx, visitId: string) =>
  ctx.db.select().from(s.checklistItem).where(and(eq(s.checklistItem.visitId, visitId), eq(s.checklistItem.organizationId, ctx.organizationId))).orderBy(asc(s.checklistItem.position))

/** The person row of a signed-in caller (matched by email, as a tech's other records are); null for a key. */
async function personIdOf(ctx: Ctx): Promise<string | null> {
  const p = ctx.principal
  if (p.kind !== "person") return null
  const [row] = await ctx.db
    .select({ id: s.person.id })
    .from(s.person)
    .where(and(eq(s.person.organizationId, ctx.organizationId), sql`lower(${s.person.email}) = lower(${p.email})`))
  return row?.id ?? null
}

export const checklistList = defineHandler({
  name: "checklist.list",
  tech: { refs: (i) => [["visit", i.id]] }, method: "GET", path: "/visits/{id}/checklist", scope: "read",
  summary: "The checklist of one visit, in the template's order, every item with its box, who ticked it and when, its note and the photos taken for it. The first time it is asked for, the visit gets its own copy of its service's checklist as the service has it then (a later change to the service's checklist never changes a visit that has its copy); a canceled visit and a service with no checklist have none. Staff only: a customer is refused.",
  input: visitInput,
  output: ChecklistList,
  async run(ctx, input) {
    const visit = await loadVisitRow(ctx, input.id)
    await assertStaff(ctx, visit)
    await ensureChecklist(ctx.db, ctx.organizationId, visit.id)
    return { data: await shape(ctx, await itemsOf(ctx, visit.id)) }
  },
})

export const checklistUpdate = defineHandler({
  name: "checklist.update",
  tech: { refs: (i) => [["checklistItem", i.id]] }, method: "PATCH", path: "/checklist/{id}", scope: "collect",
  summary: "Tick or untick one checklist item and write or clear its note. Ticking records who and when; unticking clears both. Refused on a canceled visit. Quiet: nothing is sent and no event is written. Staff only.",
  input: z.object({ id: Id.describe("The checklist item's id."), done: z.boolean().optional(), note: NoteInput.optional().describe("Up to 500 characters; empty or null clears it.") }),
  output: ChecklistItemOut,
  async run(ctx, input) {
    const [item] = await ctx.db.select().from(s.checklistItem).where(and(eq(s.checklistItem.id, input.id), eq(s.checklistItem.organizationId, ctx.organizationId)))
    if (!item) throw notFound("Checklist item")
    const visit = await loadVisitRow(ctx, item.visitId)
    await assertStaff(ctx, visit)
    if (stopped(visit)) throw new ApiError("unprocessable", "This visit was canceled")

    const set: Partial<typeof s.checklistItem.$inferInsert> = {}
    if (input.done !== undefined && input.done !== item.done) {
      set.done = input.done
      set.doneBy = input.done ? await personIdOf(ctx) : null
      set.doneAt = input.done ? ctx.now : null
    }
    if (input.note !== undefined) set.note = input.note === null || input.note.trim() === "" ? null : input.note
    const [row] = Object.keys(set).length
      ? await ctx.db.update(s.checklistItem).set(set).where(eq(s.checklistItem.id, item.id)).returning()
      : [item]
    return (await shape(ctx, [row!]))[0]!
  },
})
