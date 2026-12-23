import { readOptionalEnv } from "@/lib/env"

/**
 * What one Jev run and one month of Jev may use (docs/JEV.md; the run's limits are docs/plans/2026-11-25-scheduler-design.md 4.4). Money is counted in hundredths of a cent, so the
 * counter's whole numbers can hold a call that costs a fraction of a cent.
 */
export const JEV_MODEL = "claude-opus-5-6"
/** Dollars per million tokens of `JEV_MODEL` (platform.claude.com pricing, Dec 10 2026). A price or model change is a change here. */
const PRICE = { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 } as const

export const UNITS_PER_DOLLAR = 10_000
const PER_TOKEN = UNITS_PER_DOLLAR / 1_000_000

export const MAX_TURNS = 8
export const MAX_INPUT_TOKENS = 60_000
/** The design's limit is 60 seconds; the office is on the phone, so a run gives up sooner. */
export const RUN_MS = 30_000
/** Per call, thinking included. */
export const MAX_OUTPUT_TOKENS = 4_000
/** Tokens the API adds around our own text (its tool instructions), on top of the request's bytes. */
const OVERHEAD_TOKENS = 2_000

export const DEFAULT_MONTHLY_USD = 5
/** A mistyped cap ("500" for "5.00") can never be more than this. */
export const MAX_MONTHLY_USD = 100

/** The month's cap in units: JEV_MONTHLY_USD, $5 when unset or unreadable, 0 stops Jev. */
export function monthlyCap(): number {
  const raw = readOptionalEnv("JEV_MONTHLY_USD")
  const usd = raw === undefined ? DEFAULT_MONTHLY_USD : Number(raw)
  const safe = Number.isFinite(usd) && usd >= 0 ? Math.min(usd, MAX_MONTHLY_USD) : DEFAULT_MONTHLY_USD
  return Math.floor(safe * UNITS_PER_DOLLAR)
}

/** The most a call can cost: a token is never shorter than a byte, so the request's bytes bound its input tokens. */
export const worstCost = (requestBytes: number): number => Math.ceil(((requestBytes + OVERHEAD_TOKENS) * PRICE.cacheWrite + MAX_OUTPUT_TOKENS * PRICE.output) * PER_TOKEN)

export interface Used {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

/** What a call did cost, from the API's own count. */
export const costOf = (u: Used): number =>
  Math.ceil((u.input_tokens * PRICE.input + (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite + (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead + u.output_tokens * PRICE.output) * PER_TOKEN)

export const inputTokensOf = (u: Used): number => u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0)
