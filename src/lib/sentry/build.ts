// What the build does about source maps, decided from the environment alone so it can be tested and printed in one line.
// No "server-only" here: next.config.ts imports this file. Nothing returned or logged ever holds a secret, only whether a name is set.

export interface SentryBuildEnv {
  SENTRY_AUTH_TOKEN?: string
  SENTRY_ORG?: string
  SENTRY_PROJECT?: string
  VERCEL_GIT_COMMIT_SHA?: string
}

export interface SentryBuildPlan {
  upload: boolean
  org?: string
  project?: string
  /** The release the uploaded maps belong to: the commit SHA, which is also the `release` the SDK reports. */
  release?: string
  /** The one line the build log prints. */
  line: string
}

const clean = (value: string | undefined) => value?.trim() || undefined

export function sentryBuildPlan(env: SentryBuildEnv): SentryBuildPlan {
  const token = clean(env.SENTRY_AUTH_TOKEN)
  const org = clean(env.SENTRY_ORG)
  const project = clean(env.SENTRY_PROJECT)
  const release = clean(env.VERCEL_GIT_COMMIT_SHA)
  const missing = [!token && "SENTRY_AUTH_TOKEN", !org && "SENTRY_ORG", !project && "SENTRY_PROJECT"].filter(Boolean) as string[]
  if (missing.length > 0) return { upload: false, org, project, release, line: `sentry: source maps NOT uploaded (not set in this build: ${missing.join(", ")})` }
  const where = `${org}/${project}`
  return release
    ? { upload: true, org, project, release, line: `sentry: source maps will upload to ${where} for release ${release.slice(0, 7)} (the commit; the SDK reports the same release)` }
    : { upload: true, org, project, line: `sentry: source maps will upload to ${where} with no VERCEL_GIT_COMMIT_SHA, so the release is detected by the plugin and the SDK reports none` }
}
