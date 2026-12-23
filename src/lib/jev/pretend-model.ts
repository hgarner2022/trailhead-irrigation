// Test helper (tests import it): a pretend Anthropic SDK that plays a script of turns, so no test reaches a model. Use with `vi.mock("@anthropic-ai/sdk", () => pretendSdk)`.
import type Anthropic from "@anthropic-ai/sdk"

type Params = Anthropic.MessageCreateParamsNonStreaming
/** what the tools answered so far, newest last, already parsed */
export type Seen = unknown[]
type Turn = (seen: Seen, params: Params) => Partial<Anthropic.Message> | Error

export const model: { calls: Params[]; turns: Turn[]; options: unknown[] } = { calls: [], turns: [], options: [] }

export function play(...turns: Turn[]): void {
  model.calls = []
  model.options = []
  model.turns = turns
}

let n = 0
export const useTool = (name: string, input: unknown): Turn => () => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: `tu_${++n}`, name, input } as Anthropic.ToolUseBlock] })
export const say = (answer: unknown | ((seen: Seen) => unknown)): Turn => (seen) => ({
  stop_reason: "end_turn",
  content: [{ type: "text", text: JSON.stringify(typeof answer === "function" ? (answer as (s: Seen) => unknown)(seen) : answer), citations: null }],
})

const seenIn = (params: Params): Seen =>
  params.messages.flatMap((m) => (Array.isArray(m.content) ? m.content : [])).flatMap((b) => {
    if (b.type !== "tool_result") return []
    try {
      return [JSON.parse(String(b.content))]
    } catch {
      return [{ error: b.content }]
    }
  })

export class APIError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export const pretendSdk = {
  default: class {
    static APIError = APIError
    constructor(options: unknown) {
      model.options.push(options)
    }
    messages = {
      create: async (params: Params): Promise<Anthropic.Message> => {
        // a copy: the loop appends to the same array
        model.calls.push(JSON.parse(JSON.stringify(params)))
        const turn = model.turns.shift()
        if (!turn) throw new Error("the pretend model has no more turns")
        const out = turn(seenIn(params), params)
        if (out instanceof Error) throw out
        return { usage: { input_tokens: 1000, output_tokens: 200 }, ...out } as Anthropic.Message
      },
    }
  },
}
