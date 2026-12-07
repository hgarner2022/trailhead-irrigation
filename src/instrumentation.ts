import * as Sentry from "@sentry/nextjs"

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config")
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config")
}

// Errors from server components, route handlers, server actions and the proxy. With no DSN the SDK was never initialised and this sends nothing.
export const onRequestError = Sentry.captureRequestError
