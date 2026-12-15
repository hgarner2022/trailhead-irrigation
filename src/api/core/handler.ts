import type { z } from "zod"
import type { Scope } from "@/lib/auth/types"
import type { Ctx } from "./context"

/** The kinds of record a tech's call may name; each is resolved to the visit, job or customer it belongs to (`assertWithinTechScope`). */
export type TechRecord = "request" | "quote" | "visit" | "job" | "customer" | "property" | "pass" | "payment" | "invoice" | "line" | "photo" | "checklistItem" | "person"
/** One record an input names: its kind and its id. `undefined` (an optional field left out) is skipped; `null` is refused. */
export type TechRef = readonly [TechRecord, string | null | undefined]

/**
 * What a signed-in tech may do with a call (`docs/plans/2026-12-02-tech-scope.md`). For a tech this, not the scope, is the gate:
 *   "deny"      admin-only: refused, whatever scopes the role holds;
 *   "open"      no record of a customer is named or returned (reference data such as the service catalogue);
 *   "filtered"  a list or a create that names no existing record: the handler narrows its own rows through `visible.ts`;
 *   { refs }    the records the input names. `callApi` checks each is inside the tech's scope BEFORE the handler runs, and answers
 *               not found for one that is not (the same answer as a missing record).
 * Left out, the call is refused to a tech: a new handler is closed until it says otherwise.
 */
export type TechPolicy<In = never> = "deny" | "open" | "filtered" | { refs(input: In): TechRef[] }

export interface Handler<I extends z.ZodObject = z.ZodObject, O extends z.ZodType = z.ZodType> {
  /** "passes.list": the name the OpenAPI operation, the MCP tool and the call log share */
  name: string
  method: "GET" | "POST" | "PATCH" | "DELETE"
  /** "/passes/{id}", relative to /api/v1 */
  path: string
  scope: Scope
  /** a signed-in customer may also call it; the handler must then check the record is theirs */
  customerSelf?: boolean
  /** a customer who holds one visit's signed link (a text's link, no sign-in) may call it too, for that one visit: `input.id` must be that visit */
  visitLink?: true
  /**
   * the anonymous checkout visitor (`public` principal) may call it; "own-pass" also needs `input.id` to be the pass the visitor is buying;
   * "own-invoice" is for the pay page: it needs `input.id` to be the invoice the visitor's signed link opened, and a visitor with such a link may call nothing else; "own-quote" is the same for the quote page and one quote; "own-unsubscribe" is the same for the unsubscribe page and one customer
   */
  checkout?: true | "own-pass" | "own-invoice" | "own-quote" | "own-unsubscribe"
  /** what a signed-in tech may do with this call; left out, a tech is refused */
  tech?: TechPolicy<z.infer<I>>
  /** the output carries a secret shown once: an Idempotency-Key replay is refused instead of storing it */
  returnsSecret?: boolean
  /** the HTTP status of a success (201 for creates) */
  status?: 200 | 201
  /** one object: path parameters, query and body are merged into it */
  input: I
  output: O
  summary: string
  run(ctx: Ctx, input: z.infer<I>): Promise<z.infer<O>>
}

export type AnyHandler = Handler<z.ZodObject, z.ZodType>

export const defineHandler = <I extends z.ZodObject, O extends z.ZodType>(h: Handler<I, O>) => h
