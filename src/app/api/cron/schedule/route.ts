import "server-only"
import { reporting } from "@/lib/sentry/report"
import { timingSafeEqual } from "node:crypto"
import { db } from "@/db"
import { readCronSecret } from "@/lib/env"
import { drain } from "@/lib/queue"
import { handlers } from "@/lib/queue/handlers"
import { daily, type DailyResult } from "@/lib/scheduling/server/daily"
import { cronSteps, NOTHING_DRAINED } from "../scheduled-steps"

const NOTHING_DAILY: DailyResult = { dayBefore: 0, dateConfirm: 0, notClosed: 0, summaries: 0 }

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
 * The daily scheduling run: flag unclosed visits, queue tomorrow's day-before texts and the crew note (nothing schedules a visit by itself); then drain the queue. Vercel Hobby allows two cron jobs, once a day
 * each, so `vercel.json` schedules only `/api/cron/daily`, which runs this at 11:00 UTC (5 am in Colorado); this route
 * can also be hit by hand with the secret.
 */
async function run(request: Request) {
  if (!authorised(request)) return Response.json({ error: "unauthorized" }, { status: 401 })
  const database = db()
  // The drain runs whatever the daily run did; a failed step is reported and the answer is 500 with its name.
  const steps = cronSteps("cron-schedule")
  const result = await steps.step("daily-scheduling", NOTHING_DAILY, () => daily(database))
  const drained = await steps.step("drain-queue", NOTHING_DRAINED, () => drain(database, handlers, undefined, undefined, steps.left()))
  return steps.answer({ ...result, ...drained })
}

export const GET = reporting("cron-schedule", run)
