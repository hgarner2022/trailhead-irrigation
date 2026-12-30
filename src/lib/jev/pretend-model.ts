// Test helper (tests import it): a pretend Vercel AI Gateway that plays a script of answers, so no test reaches a model. Use with `vi.stubGlobal("fetch", pretendFetch)`.

export interface Sent {
  model: string
  input: string
  questions: { type: string; name: string; instructions: string; choices: { value: string; description: string }[] }[]
  providerOptions: unknown
}
/** the choice for each question by name, an HTTP status to fail with, a whole response, or an error the network throws */
type Reply = (sent: Sent) => Record<string, string> | number | Response | Error

export const model: { calls: Sent[]; replies: Reply[]; requests: { url: string; headers: Record<string, string> }[]; tokens: number } = { calls: [], replies: [], requests: [], tokens: 1000 }

export function play(...replies: Reply[]): void {
  Object.assign(model, { calls: [], requests: [], replies, tokens: 1000 })
}

export const choose = (answers: Record<string, string> | ((sent: Sent) => Record<string, string>)): Reply => (sent) => (typeof answers === "function" ? answers(sent) : answers)
export const fail = (status: number): Reply => () => status
export const raw = (body: string): Reply => () => new Response(body, { status: 200 })
export const broken = (name: string): Reply => () => Object.assign(new Error("refused: 777 Hidden Ln"), { name })

/** The value of a question's first choice that is, or is not, the software's own. */
export const own = (sent: Sent, question: string, is = true): string => sent.questions.find((q) => q.name === question)!.choices.find((c) => c.description.includes("software's own choice") === is)!.value

export const pretendFetch = async (url: string, init: { headers: Record<string, string>; body: string }): Promise<Response> => {
  const sent = JSON.parse(init.body) as Sent
  model.calls.push(sent)
  model.requests.push({ url, headers: init.headers })
  const reply = model.replies.shift()
  if (!reply) throw new Error("the pretend model has no more answers")
  const out = reply(sent)
  if (out instanceof Error) throw out
  if (out instanceof Response) return out
  if (typeof out === "number") return new Response("refused: 777 Hidden Ln", { status: out })
  return Response.json({
    model: sent.model,
    answers: Object.entries(out).map(([name, choice]) => ({ type: "choice", name, choice })),
    usage: { input_tokens: model.tokens, output_tokens: 0 },
  })
}
