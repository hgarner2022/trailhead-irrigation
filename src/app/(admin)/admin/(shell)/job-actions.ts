"use server"

import "server-only"
import { callApi } from "@/api/core/call"
import { jobsCancel } from "@/api/v1/jobs/cancel"
import { linesAdd, linesCancel, linesUpdate } from "@/api/v1/lines/handlers"
import { paymentsRecord } from "@/api/v1/payments/handlers"
import { quotesCreateFromJob } from "@/api/v1/quotes/handlers"
import { visitsCreate } from "@/api/v1/visits/office"
import type { NewLineInput } from "@/app/(admin)/admin/_screens/job-actions-types"
import { act, type ActionOutcome } from "./act"

// The server actions of the job panel (the Jobs screen). Each runs a handler through `callApi` as the signed-in person, an admin or a tech (see
// act.ts) and answers with the API's own words when it refuses. A line change answers the job's new total.

export const addLine = async (input: NewLineInput): Promise<ActionOutcome<{ jobTotal: number }>> =>
  act(async (ctx) => {
    const line = await callApi(ctx, linesAdd, input as never)
    return { jobTotal: line.jobTotal }
  })

export const updateLine = async (lineId: string, changes: { name?: string; description?: string | null; quantity?: number; unitPrice?: number }): Promise<ActionOutcome<{ jobTotal: number }>> =>
  act(async (ctx) => {
    const line = await callApi(ctx, linesUpdate, { id: lineId, ...changes })
    return { jobTotal: line.jobTotal }
  })

export const cancelLine = async (lineId: string): Promise<ActionOutcome<{ jobTotal: number }>> =>
  act(async (ctx) => {
    const line = await callApi(ctx, linesCancel, { id: lineId })
    return { jobTotal: line.jobTotal }
  })

/** Money handed over for the job as a whole: a payment row on the job, which settles its open invoice when it covers what is unpaid. */
export const recordJobPayment = async (jobId: string, input: { method: "check" | "venmo" | "cash"; amount: number; reference?: string }): Promise<ActionOutcome> =>
  act(async (ctx) => {
    await callApi(ctx, paymentsRecord, { jobId, ...input })
    return undefined
  })

/** A new visit on this job: `visits.create` with the job's id, from a catalogue service. */
export const addVisit = async (jobId: string, input: { serviceKey: string; scheduledOn?: string; notes?: string }): Promise<ActionOutcome<{ id: string }>> =>
  act(async (ctx) => {
    const made = await callApi(ctx, visitsCreate, { jobId, ...input } as never)
    return { id: made.id }
  })

/** Cancel a one-off job: the job, its lines and every visit not complete. Refused, in the API's words, when the job holds a payment. The customer is told only with `opts.notify` (a job with one visit). */
export const cancelJob = async (jobId: string, opts?: { notify?: boolean; note?: string }): Promise<ActionOutcome> =>
  act(async (ctx) => {
    await callApi(ctx, jobsCancel, { id: jobId, ...(opts?.notify ? { notify: true, ...(opts.note ? { note: opts.note } : {}) } : {}) })
    return undefined
  })

/** The quote of a job that reads Needs a quote: made once (`quotes.createFromJob`), the same quote after. Answers its id, for the link to its page. */
export const openJobQuote = async (jobId: string): Promise<ActionOutcome<{ id: string }>> =>
  act(async (ctx) => {
    const quote = await callApi(ctx, quotesCreateFromJob, { jobId })
    return { id: quote.id }
  })
