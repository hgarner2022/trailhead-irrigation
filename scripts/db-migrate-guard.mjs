// Whether this build may migrate (and seed) a database. See db-migrate-on-build.mjs and db-url.mjs.
// A build migrates the database it is allowed to use, and only that one: off Vercel and on a production
// build that is DATABASE_URL; a preview migrates only a database of its own (PREVIEW_DATABASE_URL).
import { databaseUrlOf } from "./db-url.mjs"

export function shouldMigrate(env) {
  return databaseUrlOf(env) !== undefined
}
