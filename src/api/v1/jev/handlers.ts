import "server-only"
import { and, eq, inArray, isNull } from "drizzle-orm"
import { z } from "zod"
import * as s from "@/db/schema"
import type { Ctx } from "../../core/context"
import { callApi } from "../../core/call"
import { ApiError } from "../../core/errors"
import { defineHandler } from "../../core/handler"
import { Day, Id, today, Town } from "../shared"
import { scheduleCheck, scheduleFindTime } from "../schedule/find"
import { scheduleSuggest, type SuggestedDay } from "../schedule/suggest"
import { jevMode } from "@/lib/flags"
import { askJev, jevAvailable, type ChoiceQuestion } from "@/lib/jev/door"
import { RUN_MS } from "@/lib/jev/limits"
import { logSuggestions } from "@/lib/jev/log"
import { labels, shownTimes, type OpenTime } from "@/lib/jev/options"

/**
 * Jev, the scheduling helper (docs/JEV.md). Jev chooses among times the engine says are open and does nothing else: the code below reads them, each through `callApi` as the person who asked, and both
 * calls answer a proposal that a person acts on with the buttons they already have. Nothing here holds, books, moves, records an event or sends. Each question leaves its rows in Jev's own log
 * (`logSuggestions`), and in `shadow` that is all it does: the answer is no pick, so the screens are as they are with Jev off.
 *
 * These two are deliberately NOT in the registry (`v1/index.ts`), as the `public.*` lookups are not: the OpenAPI document, the MCP tools and the HTTPS routes are the same with Jev on or off.
 */

/** The most Unscheduled visits one run looks at. */
export const MAX_JEV_VISITS = 20

const Pick = z.object({
  day: Day,
  start: z.string().describe("HH:MM, Mountain."),
  end: z.string(),
  personId: Id,
  personName: z.string(),
  added: z.number().describe("Minutes of drive this start adds to the person's day, from the engine."),
})

const RULES = `Software has already worked out which appointment times are open for a sprinkler company and how many minutes of driving each adds.
Weigh these together: sooner is better, less added driving is better, and visits in the same town are better on the same day for the same person. The time marked as the software's own choice is the default; choose another only when it is clearly better.`

const notAvailable = () => new ApiError("not_found", "Not found")

type Checked = z.infer<typeof scheduleCheck.output>

/** True when the engine finds nothing at all wrong with the place, asked just before it is proposed. A refusal counts as wrong. */
const passes = async (check: () => Promise<Checked>): Promise<boolean> => {
  try {
    return (await check()).ok
  } catch {
    return false
  }
}

/** One time as Jev reads it, under its made-up label. Every number is the engine's. */
const choiceOf = (today: string, t: { time: string; day: string; start: string; end: string; person: string; added_drive_minutes: number }, engine: boolean, nextTo?: string) => ({
  value: t.time,
  description: `${weekdayName(t.day)} ${t.day}, ${t.start} to ${t.end}, person ${t.person}, ${daysBetween(today, t.day)} days from today, adds ${t.added_drive_minutes} minutes of driving.${nextTo ? ` ${nextTo}` : ""}${engine ? " The software's own choice." : ""}`,
})
const weekdayName = (day: string): string => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)

const Asked = z.object({
  propertyId: Id.optional(),
  town: Town.optional(),
  serviceKey: z.string().min(1),
  zones: z.number().int().min(1).max(16).optional(),
  minutes: z.number().int().min(15).max(720).optional(),
})

export const jevPickTime = defineHandler({
  name: "jev.pickTime",
  tech: { refs: (i) => [["property", i.propertyId]] },
  method: "POST",
  path: "/jev/pick-time",
  scope: "read",
  summary: "New job: the one open time Jev would choose for this address and service, among the times `schedule.findTime` answers, checked again with `schedule.check`. Null when Jev has no answer. Only reads.",
  input: Asked,
  output: z.object({ pick: Pick.extend({ id: z.string().describe("The `schedule.findTime` row's id.") }).nullable() }),
  async run(ctx, input) {
    if (!jevAvailable()) throw notAvailable()
    const place = input.propertyId ? { propertyId: input.propertyId } : { town: input.town }
    const check = ({ time }: { time: OpenTime }) =>
      callApi(ctx, scheduleCheck, { ...place, serviceKey: input.serviceKey, personId: time.personId, day: time.day, start: time.start, ...(input.minutes ? { durationMinutes: input.minutes } : {}) })
    const out = await callApi(ctx, scheduleFindTime, { ...place, serviceKey: input.serviceKey, zones: input.zones, minutes: input.minutes, sort: "recommended", limit: 12 })
    const rows = out.rows.filter((r) => !r.forced).map((r) => ({ ...r, added: r.addedMinutes }))
    // one time is no choice
    if (rows.length < 2) return { pick: null }
    const started = Date.now()
    const shown = shownTimes<(typeof rows)[number]>()
    const rule = rows.find((r) => r.recommended) ?? null
    const day = today(ctx)
    const question: ChoiceQuestion = {
      name: "job",
      instructions: `${RULES}\nChoose the best time for one new ${input.serviceKey} job${input.town ? ` in ${input.town}` : ""}${input.minutes ? `, ${input.minutes} minutes long` : ""}.`,
      choices: rows.map((r) => choiceOf(day, shown.show("job", r), r.recommended, r.nextTo ?? undefined)),
    }
    const answer = await askJev(ctx, `Today is ${day}.`, [question], RUN_MS)
    const found = shown.get(answer?.get("job") ?? "")
    const chosen = found && (await passes(() => check(found))) ? found : null
    // "answered" is a usable choice: a time that failed a check is not Jev agreeing with the rule
    await logSuggestions(ctx, started, [{ question: "time", propertyId: input.propertyId, serviceKey: input.serviceKey, town: input.town, answered: chosen !== null, rule, jev: chosen?.time ?? null }])
    if (!chosen || jevMode() === "shadow") return { pick: null }
    const { id, start, end, personId, personName, added } = chosen.time
    return { pick: { id, day: chosen.time.day, start, end, personId, personName, added } }
  },
})

export const jevPickDays = defineHandler({
  name: "jev.pickDays",
  tech: { refs: (i) => i.visitIds.map((id) => ["visit", id] as const) },
  method: "POST",
  path: "/jev/pick-days",
  scope: "read",
  summary: `Unscheduled: the day and time Jev would choose for each of up to ${MAX_JEV_VISITS} visits that have no day, among the days \`schedule.suggest\` answers, each checked again with \`schedule.check\`. A visit that has a day is never looked at. A visit Jev has no answer for is left out. Only reads.`,
  input: z.object({ visitIds: z.array(Id).min(1).max(MAX_JEV_VISITS) }),
  output: z.object({ picks: z.array(Pick.extend({ visitId: Id })) }),
  async run(ctx, input) {
    if (!jevAvailable()) throw notAvailable()
    const waiting = await withNoDay(ctx, input.visitIds)
    if (!waiting.length) return { picks: [] }
    const offered = (await callApi(ctx, scheduleSuggest, { visitIds: waiting.map((v) => v.id) })).visits
    // One time is no choice, and a visit whose Preference has no open time gets no recommendation from anyone: what is outside it is the person's call.
    const open = offered.filter((v) => v.days.length > 1 && !v.days.some((d) => d.outsidePreference))
    if (!open.length) return { picks: [] }
    const visits = labels("V")
    const started = Date.now()
    const shown = shownTimes<SuggestedDay>()
    const check = ({ time, scope }: { time: OpenTime; scope: string }) => callApi(ctx, scheduleCheck, { visitId: scope, personId: time.personId, day: time.day, start: time.start })
    const day = today(ctx)
    const facts = (id: string) => waiting.find((w) => w.id === id)
    const questions: ChoiceQuestion[] = open.map((v) => {
      const label = visits.of(v.id)
      const { kind, town } = facts(v.id)!
      return { name: label, instructions: `${RULES}\nChoose the time for visit ${label}, a ${kind} in ${town}.`, choices: v.days.map((d) => choiceOf(day, shown.show(v.id, d), d.best)) }
    })
    const answer = await askJev(ctx, `Today is ${day}.`, questions, RUN_MS)
    // A visit with no choice back, or whose choice was dropped, has no usable answer.
    const log = (picked: (OpenTime & { visitId: string })[], dropped: ReadonlySet<string> = new Set()) =>
      logSuggestions(
        ctx,
        started,
        open.map((v) => ({ question: "day" as const, visitId: v.id, serviceKey: facts(v.id)?.kind, town: facts(v.id)?.town, answered: Boolean(answer?.has(visits.of(v.id))) && !dropped.has(v.id), rule: v.days.find((d) => d.best) ?? null, jev: picked.find((p) => p.visitId === v.id) ?? null })),
      )
    if (!answer) {
      await log([])
      return { picks: [] }
    }

    // Every visit starts from the engine's own time, which never clash; a choice is taken only when it is clear of all the others.
    const final = new Map<string, OpenTime>(offered.flatMap((v) => v.days.filter((d) => d.best).map((d) => [v.id, d] as const)))
    // somebody may have given a visit a day while Jev was thinking
    const still = new Set((await withNoDay(ctx, open.map((v) => v.id))).map((v) => v.id))
    const picks: (z.infer<typeof Pick> & { visitId: string })[] = []
    const dropped = new Set<string>()
    for (const v of open) {
      const found = shown.get(answer.get(visits.of(v.id)) ?? "")
      // the engine's own time is already what the row shows
      if (!found || found.scope !== v.id || found.time === v.days.find((d) => d.best)) continue
      const { day, start, end, personId, personName, added } = found.time
      const usable = still.has(v.id) && ![...final].some(([id, other]) => id !== v.id && clash(found.time, other)) && (await passes(() => check(found)))
      if (!usable) {
        dropped.add(v.id)
        continue
      }
      final.set(v.id, found.time)
      picks.push({ visitId: v.id, day, start, end, personId, personName, added })
    }
    await log(picks, dropped)
    return { picks: jevMode() === "shadow" ? [] : picks }
  },
})

/** The visits of these that have no day, in the order asked. Jev is for these only; the engine's `schedule.suggest` also answers for a visit that has a day, so the line is drawn here. */
async function withNoDay(ctx: Ctx, ids: string[]) {
  const rows = await ctx.db
    .select({ id: s.visit.id, kind: s.visit.kind, town: s.property.town })
    .from(s.visit)
    .innerJoin(s.property, eq(s.property.id, s.visit.propertyId))
    .where(and(eq(s.visit.organizationId, ctx.organizationId), inArray(s.visit.id, ids), eq(s.visit.status, "unscheduled"), isNull(s.visit.scheduledOn)))
  return [...new Set(ids)].flatMap((id) => rows.find((r) => r.id === id) ?? [])
}

/** Minutes kept clear between two proposed times, as `schedule.suggest` keeps. */
const PAD = 15
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const clash = (a: OpenTime, b: OpenTime): boolean =>
  a.personId === b.personId && a.day === b.day && minutesOf(a.start) < minutesOf(b.end) + PAD && minutesOf(b.start) < minutesOf(a.end) + PAD
