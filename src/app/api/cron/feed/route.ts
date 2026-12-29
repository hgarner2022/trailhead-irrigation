import "server-only"
import { reporting } from "@/lib/sentry/report"
import { timingSafeEqual } from "node:crypto"
import { db } from "@/db"
import { readCronSecret } from "@/lib/env"
import { peopleWithFeed } from "@/lib/jobber-feed"
import { drain, enqueue } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { cronSteps, NOTHING_DRAINED } from "../scheduled-steps"

export const dynamic = "force-dynamic"
/** Seconds this function may run before the platform stops it (the most the Hobby plan gives). */
export const maxDuration = 60

function authorised(request: Request): boolean {
  let secret: string
  try { secret = readCronSecret() } catch { return false }
  const given = Buffer.from(request.headers.get("authorization") ?? "")
  const want = Buffer.from(`Bearer ${secret}`)
  return given.length === want.length && timingSafeEqual(given, want)
}

/**
 * Queue a `jobber-feed-sync` for each person with a calendar URL (one per person per five-minute slot) and drain.
 * Vercel's Hobby plan allows two cron jobs, once a day each, so `vercel.json` schedules only `/api/cron/daily`, which
 * runs this first (early morning in
 * Colorado); on a Pro plan set it to every five minutes. The route can also be hit by hand with the secret.
 */
async function run(request: Request) {
  if (!authorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 })
  const database = db()
  const slot = Math.floor(Date.now() / 300_000)
  // The drain runs whatever the queueing did; a failed step is reported and the answer is 500 with its name.
  const steps = cronSteps("cron-feed")
  const people = await steps.step("read-feeds", 0, async () => {
    const found = await peopleWithFeed(database)
    for (const p of found) await enqueue(database, p.organizationId, "jobber-feed-sync", `${p.id}:${slot}`, { personId: p.id })
    return found.length
  })
  const result = await steps.step("drain-queue", NOTHING_DRAINED, () => drain(database, handlers, undefined, undefined, steps.left()))
  return steps.answer({ people, ...result })
}

export const GET = reporting("cron-feed", run)
