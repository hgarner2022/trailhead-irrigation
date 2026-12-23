import "server-only"
import Anthropic from "@anthropic-ai/sdk"
import type { Database } from "@/db/types"
import { readOptionalEnv } from "@/lib/env"
import { jevEnabled } from "@/lib/flags"
import { reportError } from "@/lib/sentry/report"
import { costOf, jevModel, MAX_OUTPUT_TOKENS, worstCost } from "./limits"
import { reserveSpend, settleSpend } from "./spend"

// The one door to the model (docs/JEV.md). Nothing else imports the SDK or reads the key (`jev-sweep.test.ts`), and every call sets its worst cost aside first. Any failure answers null: the engine's
// own recommendation is already on the screen and stays there.

/** Jev can be asked: the switch is on and there is a key. */
export const jevAvailable = (): boolean => jevEnabled() && readOptionalEnv("ANTHROPIC_API_KEY") !== undefined

export interface DoorCtx {
  db: Database
  organizationId: string
  now: Date
}

export type JevRequest = Pick<Anthropic.MessageCreateParamsNonStreaming, "system" | "messages" | "tools"> & { schema: Record<string, unknown> }

export async function askModel(ctx: DoorCtx, request: JevRequest, timeoutMs: number): Promise<Anthropic.Message | null> {
  const apiKey = readOptionalEnv("ANTHROPIC_API_KEY")
  if (!jevEnabled() || !apiKey || timeoutMs <= 0) return null
  const { schema, ...rest } = request
  const model = jevModel()
  const params: Anthropic.MessageCreateParamsNonStreaming = {
    ...rest,
    model,
    max_tokens: MAX_OUTPUT_TOKENS,
    output_config: { effort: "low", format: { type: "json_schema", schema } },
  }
  const reserved = worstCost(model, Buffer.byteLength(JSON.stringify(params)))
  if (!(await reserveSpend(ctx.db, ctx.organizationId, reserved, ctx.now))) return null
  try {
    // The address and the token are named here so nothing in the environment can send this anywhere else. No retries: each would cost again without being set aside.
    const client = new Anthropic({ apiKey, authToken: null, baseURL: "https://api.anthropic.com", maxRetries: 0, timeout: timeoutMs })
    const message = await client.messages.create(params)
    await settleSpend(ctx.db, ctx.organizationId, reserved, costOf(model, message.usage), ctx.now)
    return message
  } catch (error) {
    // the kind and status only: an API error's own text can repeat what was sent
    const status = error instanceof Anthropic.APIError ? error.status : undefined
    reportError(new Error(`jev model: ${status ?? (error instanceof Error ? error.name : "failed")}`), "jev")
    return null
  }
}
