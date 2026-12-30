import { readOptionalEnv } from "@/lib/env"
import { DEFAULT_JEV } from "@/lib/settings/defaults"
import { jevSettingsOf, MAX_JEV_MONTHLY_USD } from "@/lib/settings/jev"

/**
 * What one Jev question and one month of Jev may use (docs/JEV.md). Money is counted in hundredths of a cent, so the counter's whole numbers can hold a question that costs a fraction of a cent.
 */
export const JEV_MODEL = "typesafe-ai/jev"
/** Dollars per million tokens read (vercel.com/ai-gateway/models/jev, Dec 30 2026). Jev writes no text, so nothing is charged for its answer. */
const PRICE_PER_MILLION = 0.042

export const UNITS_PER_DOLLAR = 10_000
const PER_TOKEN = (UNITS_PER_DOLLAR * PRICE_PER_MILLION) / 1_000_000

/** The office is on the phone, so a question gives up quickly. */
export const RUN_MS = 10_000
/** Tokens the model may count around our own text, on top of the request's bytes. */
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

/** The most a question can cost: a token is never shorter than a byte, so the request's bytes bound its tokens. */
export function worstCost(requestBytes: number): number {
  return Math.ceil((requestBytes + OVERHEAD_TOKENS) * PER_TOKEN)
}

/** What a question did cost: the Gateway's own figure in dollars, else its count of tokens. */
export function costOf(inputTokens: number, dollars?: string): number {
  const told = dollars === undefined ? Number.NaN : Number(dollars)
  return Math.ceil(Number.isFinite(told) && told >= 0 ? told * UNITS_PER_DOLLAR : inputTokens * PER_TOKEN)
}
