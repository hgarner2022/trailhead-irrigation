import "server-only"
import { revalidatePath } from "next/cache"
import type { Ctx } from "@/api/core/context"
import { ApiError } from "@/api/core/errors"
import { ctxFromSession } from "@/lib/admin/api-ctx"
import type { AdminRole } from "@/lib/auth/allow"
import { requireAdmin } from "@/lib/auth/guard"
import { isAdminRole } from "@/lib/roles"
import { drainAfter } from "@/lib/queue/drain-after"

// The one shape of every admin server action (not itself a "use server" file: these helpers are not actions).
// Every action is open to any signed-in person of the organization, an admin or a tech (Hannah, Dec 1 2026: a tech does every action an admin
// does): what a press may do is decided by the API, never here. It runs the same handler the HTTPS route runs, through `callApi` with the
// signed-in person's own context, so a tech's press reaches only the records they see and an admin-only call is refused in the API's words
// (`src/api/v1/visible.ts`, `docs/plans/2026-12-02-tech-scope.md`). Then it refreshes every admin page. An action that does anything else
// with `ctx.db` checks the role itself (`adminOnly`). None takes an
// identity from the client, and what it queued (a text, a charge, a receipt) is sent right after the response. An action answers `{ ok: true, data }` or `{ ok: false, message }` with the API's own
// words, so a screen can say why and put things back; only a sign-in problem throws, as the guard redirects.

export type ActionOutcome<T = undefined> = { ok: true; data: T } | { ok: false; message: string; /** a move the office may book over: the problems `schedule.check` found, in its words; nothing changed */ conflicts?: string[] }

/** Only what the screen reads is sent back; a handler call that answers nothing the screen needs is dropped. */
export const nothing = async (call: Promise<unknown>): Promise<undefined> => {
  await call
}

export const failure = (error: unknown): { ok: false; message: string; conflicts?: string[] } => ({
  ok: false,
  message: error instanceof ApiError && error.status < 500 ? error.message : "That did not go through. Try again, or call Ryan if it keeps happening.",
  // a 409 from a move or a new job with a day carries the problems, one per issue, so the screen can ask "Move anyway?" with the server's own words
  ...(error instanceof ApiError && error.code === "conflict" && error.issues?.length ? { conflicts: error.issues.map((i) => i.message) } : {}),
})

/** For the rare action that works on the database without a handler (retrying the queue): an admin's only, refused in the API's own words. */
export function adminOnly(ctx: Ctx): void {
  const p = ctx.principal
  if (!(p.kind === "person" && p.type === "admin" && isAdminRole(p.role))) throw new ApiError("forbidden", "This is for an admin")
}

/** The one shape of every action: guard (a signed-in admin or tech), context, the handler call, the refresh. `minRole` is kept for the callers that name it; the API's own checks are what count. */
export async function act<T = undefined>(run: (ctx: Ctx) => Promise<T>, minRole: AdminRole = "tech"): Promise<ActionOutcome<T>> {
  await requireAdmin(minRole)
  try {
    const out = await run(await ctxFromSession())
    revalidatePath("/admin", "layout")
    drainAfter()
    return { ok: true, data: out }
  } catch (error) {
    // A half-finished save still changed some rows and may have queued a message; show them and send it either way.
    revalidatePath("/admin", "layout")
    drainAfter()
    return failure(error)
  }
}
