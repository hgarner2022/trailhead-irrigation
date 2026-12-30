import "server-only"
import { getVercelOidcToken } from "@vercel/oidc"
import { z } from "zod"
import type { Database } from "@/db/types"
import { readOptionalEnv } from "@/lib/env"
import { jevEnabled } from "@/lib/flags"
import { reportError } from "@/lib/sentry/report"
import { costOf, JEV_MODEL, worstCost } from "./limits"
import { reserveSpend, settleSpend } from "./spend"

// The one door to the model (docs/JEV.md). Jev is TypeSafe's decision model, asked through Vercel AI Gateway: facts and named choice questions go in, one of the listed choices comes back for each. It
// writes no text. Nothing else names the Gateway or reads its key (`jev-sweep.test.ts`), and every call sets its worst cost aside first. Any failure answers null: the engine's own recommendation is
// already on the screen and stays there.

const URL_DECISIONS = "https://ai-gateway.vercel.sh/v1/decisions"

/** A key typed by hand wins; on Vercel the deployment's own identity token is used, so no key is needed. */
const hasCredential = (): boolean => Boolean(readOptionalEnv("AI_GATEWAY_API_KEY") ?? readOptionalEnv("VERCEL_OIDC_TOKEN") ?? readOptionalEnv("VERCEL"))

/** Jev can be asked: the switch is on and there is a way to sign in to the Gateway. */
export const jevAvailable = (): boolean => jevEnabled() && hasCredential()

export interface DoorCtx {
  db: Database
  organizationId: string
  now: Date
}

export interface ChoiceQuestion {
  name: string
  instructions: string
  choices: { value: string; description: string }[]
}

const Response = z.object({
  answers: z.array(z.object({ name: z.string().nullish(), type: z.string(), choice: z.string().optional() })),
  usage: z.object({ input_tokens: z.number() }),
  provider_metadata: z.object({ gateway: z.object({ cost: z.string().optional() }).optional() }).optional(),
})

async function credential(): Promise<string | null> {
  try {
    return readOptionalEnv("AI_GATEWAY_API_KEY") ?? (await getVercelOidcToken())
  } catch {
    reportError(new Error("jev model: no token"), "jev")
    return null
  }
}

/** The choice made for each question, by the question's name. A question with no usable choice is left out. Null when nothing usable came back. */
export async function askJev(ctx: DoorCtx, facts: string, questions: ChoiceQuestion[], timeoutMs: number): Promise<Map<string, string> | null> {
  if (!jevAvailable() || !questions.length || timeoutMs <= 0) return null
  const token = await credential()
  if (!token) return null
  const body = JSON.stringify({
    model: JEV_MODEL,
    input: facts,
    questions: questions.map((q) => ({ type: "choice", ...q })),
    // the provider keeps neither the question nor the answer
    providerOptions: { gateway: { zeroDataRetention: true } },
  })
  const reserved = worstCost(Buffer.byteLength(body))
  if (!(await reserveSpend(ctx.db, ctx.organizationId, reserved, ctx.now))) return null
  try {
    // No retries: each would cost again without being set aside.
    const res = await fetch(URL_DECISIONS, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body, signal: AbortSignal.timeout(timeoutMs) })
    // the status only: an error's own text can repeat what was sent
    if (!res.ok) throw new Error(String(res.status))
    const out = Response.parse(await res.json())
    await settleSpend(ctx.db, ctx.organizationId, reserved, costOf(out.usage.input_tokens, out.provider_metadata?.gateway?.cost), ctx.now)
    const chosen = new Map<string, string>()
    for (const answer of out.answers) {
      const asked = questions.find((q) => q.name === answer.name)
      if (asked && answer.choice && asked.choices.some((c) => c.value === answer.choice)) chosen.set(asked.name, answer.choice)
    }
    return chosen
  } catch (error) {
    const kind = error instanceof Error ? (/^\d{3}$/.test(error.message) ? error.message : error.name) : "failed"
    reportError(new Error(`jev model: ${kind}`), "jev")
    return null
  }
}
