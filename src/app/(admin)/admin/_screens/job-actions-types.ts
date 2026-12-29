import type { AddNote, Outcome, PhotoActions } from "./action-types"
import type { PassesActions } from "./passes-actions"

/** A line as Add a line sends it: a catalogue service (its name, what it includes and its taxable flag are copied) or a free line with a name. */
export interface NewLineInput {
  jobId: string
  serviceKey?: string
  name?: string
  /** null for none; left out, a service's own */
  description?: string | null
  quantity: number
  /** whole dollars; left out for a service, its own price; 0 reads $0 */
  unitPrice?: number
  taxable?: boolean
}

/** What a manager can do to one job from its panel, beyond what the visit and pass panels already do. The server actions in `(shell)/job-actions.ts` in the app; without them the catalog's buttons only log. */
export interface JobActions {
  /** `lines.add`: answers the job's new total */
  addLine: (input: NewLineInput) => Promise<Outcome<{ jobTotal: number }>>
  /** `lines.update`: price, quantity, name or description of a live line */
  updateLine: (lineId: string, changes: { name?: string; description?: string | null; quantity?: number; unitPrice?: number }) => Promise<Outcome<{ jobTotal: number }>>
  /** `lines.cancel` */
  cancelLine: (lineId: string) => Promise<Outcome<{ jobTotal: number }>>
  /** `payments.record` on the job as a whole: money handed over by check, Venmo or cash */
  recordPayment: (jobId: string, input: { method: "check" | "venmo" | "cash"; amount: number; reference?: string }) => Promise<Outcome>
  /** `visits.create` with the job's id: a new visit on this job, from a catalogue service */
  addVisit: (jobId: string, input: { serviceKey: string; scheduledOn?: string; notes?: string }) => Promise<Outcome<{ id: string }>>
  /** `jobs.cancel`: cancel a one-off job, its lines and the visits not complete; it tells no one unless `opts.notify` (a job with one visit: the dialog's "Cancel and text the customer"), with an optional one-line `note` */
  cancelJob: (jobId: string, opts?: { notify?: boolean; note?: string }) => Promise<Outcome>
  /** `quotes.createFromJob`: the one Draft quote of a job that reads Needs a quote (made the first time, the same quote after); answers its id */
  openQuote?: (jobId: string) => Promise<Outcome<{ id: string }>>
  /** `events.note` on the job, from the Notes and history block; a tech may add one */
  addNote: AddNote
  /** the Photos block's actions for each visit's photos on the job panel */
  photos?: PhotoActions
  /** the pass's own buttons, for a Season Pass job */
  pass?: Omit<PassesActions, "addNote">
}
