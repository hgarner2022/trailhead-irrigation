import * as Sentry from "@sentry/nextjs"
import { sentryOptions } from "@/lib/sentry/options"

// Node.js runtime. Nothing initialises without a DSN (see src/lib/sentry/options.ts).
const options = sentryOptions({
  dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
  vercelEnv: process.env.VERCEL_ENV,
  nodeEnv: process.env.NODE_ENV,
  release: process.env.VERCEL_GIT_COMMIT_SHA,
})
if (options) Sentry.init(options)
