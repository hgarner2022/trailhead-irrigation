// Whether this build may migrate (and seed) the database it was given. See db-migrate-on-build.mjs.
// Off Vercel: yes, as before. On Vercel: only a production build, unless MIGRATE_ON_PREVIEW says otherwise.
export function shouldMigrate(env) {
  if (!env.VERCEL) return true
  if (env.VERCEL_ENV === "production") return true
  return ["on", "1", "true"].includes(String(env.MIGRATE_ON_PREVIEW ?? "").toLowerCase())
}
