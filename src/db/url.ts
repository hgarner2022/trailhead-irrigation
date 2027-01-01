/**
 * Which database this process may use. The same rule as `scripts/db-url.mjs` (the build scripts' copy;
 * `url.test.ts` holds the two equal).
 *
 * On Vercel only a PRODUCTION deployment reads `DATABASE_URL`, the live database. Every other deployment
 * (a pull request's preview) reads `PREVIEW_DATABASE_URL`, a test database of its own, and has NO database
 * when that is unset: it never falls back to the live one. Off Vercel it is `DATABASE_URL`, as before.
 */
export function databaseUrlOf(env: Record<string, string | undefined>): string | undefined {
  const clean = (value: string | undefined) => value?.trim() || undefined
  if (env.VERCEL && env.VERCEL_ENV !== "production") return clean(env.PREVIEW_DATABASE_URL)
  return clean(env.DATABASE_URL)
}
