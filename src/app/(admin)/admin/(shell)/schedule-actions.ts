"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { scheduleSuggest } from "@/api/v1/schedule/suggest"
import type { OfferedDay } from "@/lib/admin/schedule-offers"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import { requireAdmin } from "@/lib/auth/guard"
import { failure, type ActionOutcome } from "./act"

// The live Schedule's one read that is not part of the page's data (docs/DESIGN.md, "The live Schedule"): the days the offer rule gives each visit, asked for after the page has drawn so the Schedule
// does not wait on it. It only reads (`schedule.suggest` holds, books, records and sends nothing) and does not refresh the page, so a screen can ask again whenever it needs. A tech asks only about their own
// visits (the API answers not found for a colleague's and offers only their own starts).

/** `schedule.suggest`: the offered days by visit id; a visit the API leaves out (done, canceled, not sold) is not in the answer. */
export const suggestDays = async (visitIds: string[]): Promise<ActionOutcome<Record<string, OfferedDay[]>>> => {
  await requireAdmin("tech")
  try {
    const out = await callApi(await ctxFromSession(), scheduleSuggest, { visitIds })
    return { ok: true, data: Object.fromEntries(out.visits.map((v) => [v.id, v.days])) }
  } catch (error) {
    return failure(error)
  }
}
