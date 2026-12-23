import { readOptionalEnv } from "@/lib/env"
import { DEFAULT_JEV } from "@/lib/settings/defaults"
import { jevSettingsOf, MAX_JEV_MONTHLY_USD } from "@/lib/settings/jev"

/**
 * What one Jev run and one month of Jev may use (docs/JEV.md; the run's limits are docs/plans/2026-11-25-scheduler-design.md 4.4). Money is counted in hundredths of a cent, so the
 * counter's whole numbers can hold a call that costs a fraction of a cent.
 */
const DEFAULT_MODEL = "claude-opus-5-6"

interface Price {
  input: number
  cacheRead: number
  output: number
}
/** Dollars per million tokens (platform.claude.com pricing, Dec 10 2026) of the models Jev's request shape fits. */
const PRICES: Record<string, Price> = {
  "claude-opus-5-6": { input: 4, cacheRead: 0.2, output: 20 },
  "claude-opus-5-5": { input: 4, cacheRead: 0.2, output: 20 },
  "claude-sonnet-5-6": { input: 2, cacheRead: 0.1, output: 10 },
  "claude-sonnet-5-5": { input: 2, cacheRead: 0.1, output: 10 },
  "claude-fable-5-2": { input: 8, cacheRead: 0.2, output: 40 },
}
/** A model with no price here is counted at the dearest price Anthropic listed on Dec 10 2026, so an unknown name can only make Jev stop sooner. A dearer model needs its own row first. */
const UNKNOWN: Price = { input: 10, cacheRead: 10, output: 50 }

/** The model Jev asks: `JEV_MODEL`, else Claude Opus 5.6. The one place it is read. */
export const jevModel = (): string => readOptionalEnv("JEV_MODEL") ?? DEFAULT_MODEL
const priceOf = (model: string): Price => (Object.hasOwn(PRICES, model) ? PRICES[model]! : UNKNOWN)
/** Writing to the cache costs a quarter more than reading plain input. */
const cacheWrite = (p: Price) => p.input * 1.25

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

/**
 * The month's cap in units: what Settings holds (`settings.jev.monthlyUsd`, $5 until saved), never above `JEV_MONTHLY_USD` when that is set, a hard ceiling only the deployment can raise.
 * A ceiling that cannot be read counts as the $5 seed, never as no ceiling.
 */
export function monthlyCap(settings: { jev?: { monthlyUsd?: unknown } | null } | null | undefined): number {
  const raw = readOptionalEnv("JEV_MONTHLY_USD")
  const typed = Number(raw)
  const ceiling = raw === undefined ? MAX_JEV_MONTHLY_USD : Number.isFinite(typed) && typed >= 0 ? typed : DEFAULT_JEV.monthlyUsd
  return Math.floor(Math.min(jevSettingsOf(settings).monthlyUsd, ceiling) * UNITS_PER_DOLLAR)
}

/** The most a call can cost: a token is never shorter than a byte, so the request's bytes bound its input tokens. */
export function worstCost(model: string, requestBytes: number): number {
  const p = priceOf(model)
  return Math.ceil(((requestBytes + OVERHEAD_TOKENS) * cacheWrite(p) + MAX_OUTPUT_TOKENS * p.output) * PER_TOKEN)
}

export interface Used {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

/** What a call did cost, from the API's own count. */
export function costOf(model: string, u: Used): number {
  const p = priceOf(model)
  return Math.ceil((u.input_tokens * p.input + (u.cache_creation_input_tokens ?? 0) * cacheWrite(p) + (u.cache_read_input_tokens ?? 0) * p.cacheRead + u.output_tokens * p.output) * PER_TOKEN)
}

export const inputTokensOf = (u: Used): number => u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0)
