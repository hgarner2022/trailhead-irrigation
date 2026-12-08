import * as Sentry from "@sentry/nextjs"
import { ApiError } from "@/api/core/errors"
import { isContactBlocked } from "@/lib/contact-nobody"

/** Errors already sent, so a failure seen by `callApi` and again by the route wrapper is one event. */
const sent = new WeakSet<object>()

/** An expected refusal (validation, not found, unauthorized, a conflict, rate limit, not implemented) is not a fault. Only a 5xx is. */
export function isReportable(error: unknown): boolean {
  if (isContactBlocked(error)) return false
  if (error instanceof ApiError) return error.status >= 500 && error.code !== "not_implemented"
  return true
}

/**
 * Sends one error to Sentry (a no-op when no DSN was configured, since nothing was initialised). `where` names the route or the cron step;
 * `tags` are short internal values only (a handler name, a request id), never customer data.
 */
export function reportError(error: unknown, where: string, tags: Record<string, string> = {}): void {
  if (!isReportable(error)) return
  if (typeof error === "object" && error !== null) {
    if (sent.has(error)) return
    sent.add(error)
  }
  try {
    Sentry.withScope((scope) => {
      scope.setTag("where", where)
      for (const [key, value] of Object.entries(tags)) scope.setTag(key, value)
      Sentry.captureException(error)
    })
  } catch {
    // Reporting must never break the request it is reporting on.
  }
}

/** Runs one named step; a failure is reported with the step's name and then rethrown for the caller to decide. */
export async function reportStep<T>(where: string, step: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    reportError(error, where, { step })
    throw error
  }
}

/** Wraps a route function so an error that escapes it is reported with the route's name (then rethrown: Next answers 500 as before). */
export function reporting<A extends unknown[]>(where: string, handler: (...args: A) => Promise<Response> | Response) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args)
    } catch (error) {
      reportError(error, where)
      await flush()
      throw error
    }
  }
}

/** Gives a serverless function time to deliver what it captured before the process is frozen. */
export async function flush(): Promise<void> {
  try {
    await Sentry.flush(2000)
  } catch {
    // ignore
  }
}
