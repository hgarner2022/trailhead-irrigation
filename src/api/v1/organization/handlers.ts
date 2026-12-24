import "server-only"
import { and, count, desc, eq, isNotNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import { notFound } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { windowAt } from "@/lib/services-window"
import { SEASON_KINDS } from "@/lib/settings/season-windows"
import { loadSeasonTiming } from "@/lib/settings/server/season-timing"
import { Id, Iso, mountainDay } from "../shared"

export const organizationGet = defineHandler({
  name: "organization.get",
  tech: "deny", method: "GET", path: "/organization", scope: "read",
  summary: "The organization: its name, terms version, a settings summary and whether the Jobber mirror is connected and when it last synced.",
  input: z.object({}),
  output: z.object({
    id: Id, name: z.string(), termsVersion: z.string(),
    settings: z.object({ trucks: z.number().int(), areas: z.number().int(), windows: z.array(z.object({ kind: z.string(), opensOn: z.string(), closesOn: z.string() })), bufferPercentEarly: z.number(), bufferPercentLate: z.number() }),
    jobber: z.object({ connected: z.boolean().describe("A Jobber token is stored for the read-only mirror."), lastSyncAt: Iso.nullable(), lastSyncStatus: z.enum(["running", "ok", "failed"]).nullable() }),
  }),
  async run(ctx) {
    const [org] = await ctx.db.select().from(s.organization).where(eq(s.organization.id, ctx.organizationId))
    if (!org) throw notFound("Organization")
    // "trucks" counts the people on the schedule: in service with a truck to drive.
    const [trucks] = await ctx.db.select({ n: count() }).from(s.person).where(and(eq(s.person.organizationId, org.id), eq(s.person.active, true), isNotNull(s.person.truck)))
    const [areas] = await ctx.db.select({ n: count() }).from(s.area).where(eq(s.area.organizationId, org.id))
    const [token] = await ctx.db.select({ id: s.jobberToken.id }).from(s.jobberToken).where(eq(s.jobberToken.organizationId, org.id)).limit(1)
    const [sync] = await ctx.db.select().from(s.syncRun).where(and(eq(s.syncRun.organizationId, org.id), eq(s.syncRun.kind, "mirror"))).orderBy(desc(s.syncRun.startedAt)).limit(1)
    // the saved dates as whole days: the season under way, else the next to open (no saved year is read)
    const day = mountainDay(ctx.now)
    const year = day.slice(0, 4)
    const timing = await loadSeasonTiming(org.id, { database: () => ctx.db })
    const windows = SEASON_KINDS.map((kind) => {
      const { opens, closes } = timing.windows[kind]
      return { kind, ...windowAt({ opensOn: `${year}-${opens}`, closesOn: `${closes < opens ? Number(year) + 1 : year}-${closes}` }, day) }
    })
    return {
      id: org.id,
      name: org.name,
      termsVersion: org.termsVersion,
      settings: {
        trucks: trucks?.n ?? 0,
        areas: areas?.n ?? 0,
        windows,
        bufferPercentEarly: org.settings.bufferPercentEarly,
        bufferPercentLate: org.settings.bufferPercentLate,
      },
      jobber: { connected: Boolean(token), lastSyncAt: sync?.finishedAt?.toISOString() ?? sync?.startedAt.toISOString() ?? null, lastSyncStatus: sync?.status ?? null },
    }
  },
})
