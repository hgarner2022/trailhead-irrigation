import { scrubBreadcrumb, scrubEvent } from "./scrub"

/**
 * The one set of Sentry options, shared by the server, edge and browser init files. Error reporting is OFF unless a DSN is present:
 * `sentryOptions` returns null without one, and the init files then call nothing (CI, local runs, tests and Storybook have no DSN).
 * Privacy settings are fixed here, not per runtime: no PII, no tracing, no replay, no feedback widget, every event and breadcrumb scrubbed.
 */
export interface SentryEnv {
  dsn?: string
  vercelEnv?: string
  nodeEnv?: string
  release?: string
}

export function sentryEnvironment(env: SentryEnv): "production" | "preview" | "development" {
  if (env.vercelEnv === "production" || env.vercelEnv === "preview" || env.vercelEnv === "development") return env.vercelEnv
  return env.nodeEnv === "production" ? "production" : "development"
}

export function sentryOptions(env: SentryEnv) {
  const dsn = env.dsn?.trim()
  if (!dsn) return null
  return {
    dsn,
    environment: sentryEnvironment(env),
    ...(env.release ? { release: env.release } : {}),
    sendDefaultPii: false,
    // Tracing is off to start (0): only errors are sent. Raise it deliberately, with the privacy review again, if performance data is ever wanted.
    tracesSampleRate: 0,
    maxBreadcrumbs: 20,
    // `Sentry.replayIntegration` and `Sentry.feedbackIntegration` are never added: no session replay, no feedback widget.
    beforeSend: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  }
}
