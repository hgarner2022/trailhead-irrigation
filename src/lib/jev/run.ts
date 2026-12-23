import "server-only"
import type Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"
import { askModel, type DoorCtx } from "./door"
import { inputTokensOf, MAX_INPUT_TOKENS, MAX_TURNS, RUN_MS } from "./limits"

/** A read-only tool. `run` answers what Jev may read; a refusal is an Error whose message Jev may read too, so it never carries a name or an address. */
export interface JevTool<I extends z.ZodObject = z.ZodObject> {
  name: string
  description: string
  input: I
  run(input: z.infer<I>): Promise<unknown>
}

/** What a tool may say when it refuses. Any other error is told to Jev as "That did not work." */
export class ToolRefusal extends Error {}

const jsonSchema = (schema: z.ZodType): Record<string, unknown> => {
  const { $schema: _omitted, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>
  return rest
}

/**
 * One conversation with the model: it calls tools until it answers in the shape of `answer`. Held to the design's limits (4.4). Null on anything but a finished, well-formed answer; the caller then
 * leaves the engine's own recommendation where it is.
 */
export async function runJev<A extends z.ZodType>(ctx: DoorCtx, run: { system: string; question: unknown; tools: JevTool[]; answer: A }): Promise<z.infer<A> | null> {
  const started = Date.now()
  const tools: Anthropic.Tool[] = run.tools.map((t) => ({ name: t.name, description: t.description, strict: true, input_schema: jsonSchema(t.input) as Anthropic.Tool.InputSchema }))
  const schema = jsonSchema(run.answer)
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: JSON.stringify(run.question) }]
  let read = 0
  let last = 0
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    // the next call reads at least what the last one did
    if (read + last > MAX_INPUT_TOKENS) return null
    const message = await askModel(ctx, { system: run.system, messages, tools, schema }, RUN_MS - (Date.now() - started))
    if (!message) return null
    last = inputTokensOf(message.usage)
    read += last
    if (message.stop_reason === "end_turn") return answerOf(run.answer, message)
    // a cut-off, a refusal or output that missed its schema: nothing in it is used and none of its tool calls run
    if (message.stop_reason !== "tool_use") return null
    messages.push({ role: "assistant", content: message.content })
    const calls = message.content.filter((b) => b.type === "tool_use")
    messages.push({ role: "user", content: await Promise.all(calls.map((c) => resultOf(run.tools, c))) })
  }
  return null
}

function answerOf<A extends z.ZodType>(schema: A, message: Anthropic.Message): z.infer<A> | null {
  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")
  try {
    const parsed = schema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

async function resultOf(tools: JevTool[], call: Anthropic.ToolUseBlock): Promise<Anthropic.ToolResultBlockParam> {
  const refused = (content: string): Anthropic.ToolResultBlockParam => ({ type: "tool_result", tool_use_id: call.id, content, is_error: true })
  const tool = tools.find((t) => t.name === call.name)
  if (!tool) return refused("There is no such tool.")
  const input = tool.input.safeParse(call.input)
  if (!input.success) return refused("The input did not match the tool's schema.")
  try {
    return { type: "tool_result", tool_use_id: call.id, content: JSON.stringify(await tool.run(input.data)) }
  } catch (error) {
    return refused(error instanceof ToolRefusal ? error.message : "That did not work.")
  }
}
