import "server-only"
import { eq } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { personPhotoFolder } from "@/lib/photos/rules"
import { removeStoredFile } from "@/lib/photos/store"
import type { Ctx } from "../../core/context"
import { ApiError, notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { checkedStoredPhoto } from "../photos/stored"
import { logSettingsChanges } from "../settings/log"
import { idInput } from "../shared"
import { isTech } from "../visible"
import { PersonOut, loadMe, loadPerson, personOut, type PersonRow } from "./handlers"

// A staff member's picture (docs/DATA_MODEL.md, person.photo_key; docs/plans/2027-01-01-profile-and-company-settings-research.md). Staff only: no customer
// screen, text or email shows it (Hannah, Jan 1 2027: "not right now"). The file goes from the browser straight to the private store
// (`/api/photos/upload` with `{ personId }`), then `people.setPhoto` asks the store what it holds and keeps the key; it is read back through
// `/api/people/<id>/photo`. An admin sets anyone's; a tech only their own. One picture a person: a new one removes the old file.

/** A signed-in member of the team (an admin or a tech) or an API key: never a customer, a link's visitor or the anonymous caller. */
const isStaff = (ctx: Ctx) => ctx.principal.kind === "api-key" || (ctx.principal.kind === "person" && ctx.principal.type === "admin")

/**
 * The person whose picture this caller may set, or a refusal. The office (an admin, a key with the write scope): anyone in service. A tech: only
 * themselves; a colleague answers not found, as a missing person does. The upload-token route asks this before it issues a token.
 */
export async function personForPhoto(ctx: Ctx, id: string): Promise<PersonRow> {
  if (!isStaff(ctx)) throw new ApiError("forbidden", "This is for the team")
  if (isTech(ctx) && (await loadMe(ctx)).id !== id) throw notFound("Person")
  const person = await loadPerson(ctx, id)
  if (!person.active) throw notFound("Person")
  return person
}

/** The person whose picture this caller may see (any signed-in member of the team, and a key), or null: the route answers one plain 404 either way. */
export async function personPhotoFor(ctx: Ctx, id: string): Promise<PersonRow | null> {
  if (!isStaff(ctx)) return null
  try {
    const person = await loadPerson(ctx, id)
    return person.photoKey ? person : null
  } catch {
    return null
  }
}

export const peopleSetPhoto = defineHandler({
  name: "people.setPhoto",
  tech: "filtered", method: "POST", path: "/people/{id}/photo", scope: "write",
  summary: "Set a person's picture from a file already uploaded to the private store. Staff only: customers never see it. An admin sets anyone's; a tech only their own.",
  input: idInput.extend({ blobKey: z.string().min(1).max(400).describe("The key the store answered for the uploaded file; it must be inside the person's own folder.") }), output: PersonOut,
  async run(ctx, { id, blobKey }) {
    const person = await personForPhoto(ctx, id)
    if (!blobKey.startsWith(personPhotoFolder(id)) || blobKey.includes("..")) throw new ApiError("invalid", "That file is not in this person's folder")
    if (blobKey === person.photoKey) return personOut(person)
    await checkedStoredPhoto(blobKey)
    await ctx.db.update(s.person).set({ photoKey: blobKey }).where(eq(s.person.id, id))
    if (person.photoKey) await removeStoredFile(person.photoKey)
    await logSettingsChanges(ctx, [{ field: `${person.name} photo`, from: person.photoKey ? "On file" : "None", to: person.photoKey ? "Replaced" : "On file" }])
    return personOut({ ...person, photoKey: blobKey })
  },
})

export const peopleRemovePhoto = defineHandler({
  name: "people.removePhoto",
  tech: "filtered", method: "DELETE", path: "/people/{id}/photo", scope: "write", summary: "Take a person's picture away; their initials stand in. An admin removes anyone's; a tech only their own.",
  input: idInput, output: PersonOut,
  async run(ctx, { id }) {
    const person = await personForPhoto(ctx, id)
    if (!person.photoKey) return personOut(person)
    await ctx.db.update(s.person).set({ photoKey: null }).where(eq(s.person.id, id))
    await removeStoredFile(person.photoKey)
    await logSettingsChanges(ctx, [{ field: `${person.name} photo`, from: "On file", to: "Removed" }])
    return personOut({ ...person, photoKey: null })
  },
})
