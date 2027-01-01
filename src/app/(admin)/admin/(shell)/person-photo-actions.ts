"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { peopleRemovePhoto, peopleSetPhoto } from "@/api/v1/people/photo"
import { act, nothing, type ActionOutcome } from "./act"

// A staff member's picture (docs/DATA_MODEL.md, person.photo_key). The browser sends the file straight to the private store; these keep or remove it as
// the signed-in person through the API, which lets an admin act for anyone and a tech only for themselves.

/** `people.setPhoto`: keep the uploaded file as this person's picture. */
export const setPersonPhoto = async (personId: string, blobKey: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, peopleSetPhoto, { id: personId, blobKey })))

/** `people.removePhoto`: take the picture away. */
export const removePersonPhoto = async (personId: string): Promise<ActionOutcome> => act((ctx) => nothing(callApi(ctx, peopleRemovePhoto, { id: personId })))
