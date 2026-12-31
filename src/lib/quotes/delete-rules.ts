// What may be deleted (Hannah, Dec 31 2026: "delete spam requests, unsent quotes and empty customers only"). Each answers why a record stays, in the
// words the bulk dialog shows, or nothing when it may go. The list and the API read the same function, so a dialog and a refusal never disagree.
// Pure: no server imports.

export const requestStays = (r: { becameQuote?: unknown; becameJob?: unknown }): string | undefined => (r.becameQuote ? "Made into a quote" : r.becameJob ? "Made into a job" : undefined)

/** An unsent quote only: never one the customer was sent, never one that stands for a job, never a revision (the quote it replaced points at it). */
export const quoteStays = (q: { sentOn?: unknown; jobId?: unknown; replaces?: unknown }): string | undefined =>
  q.jobId ? "Has a job" : q.sentOn ? "Sent to the customer" : q.replaces ? "Revises an earlier quote" : undefined
