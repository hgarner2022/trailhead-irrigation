"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { peopleUpdateMe } from "@/api/v1/people/handlers"
import { act, nothing, type ActionOutcome } from "./act"

/** `people.updateMe`: the signed-in person's own name, phone, email (an admin's) and start point; only the changed fields are sent. */
export const saveProfile = async (fields: { name?: string; phone?: string; email?: string; startAddress?: string }): Promise<ActionOutcome> =>
  act((ctx) =>
    nothing(
      callApi(ctx, peopleUpdateMe, {
        ...(fields.name !== undefined ? { name: fields.name.trim() } : {}),
        ...(fields.phone !== undefined ? { phone: fields.phone.trim() || null } : {}),
        ...(fields.email !== undefined ? { email: fields.email.trim() } : {}),
        ...(fields.startAddress !== undefined ? { startAddress: fields.startAddress.trim() || null } : {}),
      }),
    ),
  )
