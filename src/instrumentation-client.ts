import * as Sentry from "@sentry/nextjs"
import { sentryOptions } from "@/lib/sentry/options"

// Browser. The public DSN is read as a literal so Next inlines it; with none, nothing initialises and nothing loads.
// No Session Replay and no feedback widget: neither integration is added.
const options = sentryOptions({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV,
  nodeEnv: process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
})
if (options) Sentry.init(options)

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
