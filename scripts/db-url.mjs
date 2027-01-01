// Which database a process may use. The SAME rule is in src/db/url.ts for the app itself
// (src/db/url.test.ts holds the two equal); this copy is for the build scripts, which run before there is a bundle.
//
// On Vercel, only a PRODUCTION deployment reads DATABASE_URL, the live database. Every other deployment
// (a pull request's preview) reads PREVIEW_DATABASE_URL, a test database of its own, and has NO database
// when that is unset: it never falls back to the live one, whatever DATABASE_URL holds there.
// Off Vercel (a laptop, CI, the end-to-end stack) it is DATABASE_URL, as before.
const clean = (value) => {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

export function databaseUrlOf(env) {
  if (env.VERCEL && env.VERCEL_ENV !== "production") return clean(env.PREVIEW_DATABASE_URL)
  return clean(env.DATABASE_URL)
}

/** True for a deployment on Vercel that is not production. */
export function isPreview(env) {
  return Boolean(env.VERCEL) && env.VERCEL_ENV !== "production"
}
