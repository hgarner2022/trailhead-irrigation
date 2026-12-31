"use server"

import { ApiError } from "@/api/core/errors"
import { callApi } from "@/api/core/call"
import type { Ctx } from "@/api/core/context"
import { customersDelete } from "@/api/v1/customers/delete"
import { customersArchive } from "@/api/v1/customers/standing"
import { quotesDelete } from "@/api/v1/quotes/delete"
import { quotesArchive } from "@/api/v1/quotes/handlers"
import { requestsDelete } from "@/api/v1/requests/delete"
import { requestsArchive } from "@/api/v1/requests/handlers"
import type { ArchiveReasonKey } from "@/lib/admin/requests-quotes"
import { act, type ActionOutcome } from "./act"

// Bulk archive and delete on the lists. Each record goes through its own handler, so every rule and refusal is the one a single press meets; the
// ones that go through stay done, and the dialog is told how many did not and the API's words for the first.

const each = async (ids: string[], run: (ctx: Ctx, id: string) => Promise<unknown>): Promise<ActionOutcome> =>
  act(async (ctx) => {
    const refused: string[] = []
    for (const id of ids) {
      try {
        await run(ctx, id)
      } catch (error) {
        if (!(error instanceof ApiError) || error.status >= 500) throw error
        refused.push(error.message)
      }
    }
    if (refused.length) throw new ApiError("conflict", `${refused.length} of ${ids.length} did not go through: ${refused[0]}`)
    return undefined
  })

export const archiveRequests = async (ids: string[], reason: ArchiveReasonKey) => each(ids, (ctx, id) => callApi(ctx, requestsArchive, { id, reason }))
export const deleteRequests = async (ids: string[]) => each(ids, (ctx, id) => callApi(ctx, requestsDelete, { id }))
export const archiveQuotes = async (ids: string[], reason: ArchiveReasonKey) => each(ids, (ctx, id) => callApi(ctx, quotesArchive, { id, reason }))
export const deleteQuotes = async (ids: string[]) => each(ids, (ctx, id) => callApi(ctx, quotesDelete, { id }))
export const archiveCustomers = async (ids: string[]) => each(ids, (ctx, id) => callApi(ctx, customersArchive, { id }))
export const deleteCustomers = async (ids: string[]) => each(ids, (ctx, id) => callApi(ctx, customersDelete, { id }))
