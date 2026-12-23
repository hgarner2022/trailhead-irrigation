import type { JevSettings } from "@/lib/admin/types"
import { DEFAULT_JEV } from "./defaults"

// What Jev, the scheduling helper, may spend in a month (docs/JEV.md): `settings.jev.monthlyUsd`, a key in the organization's settings JSON (no migration), over the seed (`DEFAULT_JEV`, $5). A row that
// never saved it, or a value outside 0 to 100, reads the seed. 0 stops Jev. Pure, no I/O. On no Settings screen yet: its label is the owner's to give.

/** A mistyped cap ("500" for "5.00") can never be more than this. */
export const MAX_JEV_MONTHLY_USD = 100

/** Why a cap cannot be saved; null when it can. */
export const jevMonthlyUsdProblem = (value: unknown): string | null => (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_JEV_MONTHLY_USD ? null : "That value is not valid")

/** The saved cap over the seed. */
export function jevSettingsOf(settings?: { jev?: { monthlyUsd?: unknown } | null } | null): JevSettings {
  const saved = settings?.jev?.monthlyUsd
  return jevMonthlyUsdProblem(saved) ? DEFAULT_JEV : { monthlyUsd: saved as number }
}

/** "$5", "$7.50": the cap in the change log. */
export const usdWords = (usd: number): string => (Number.isInteger(usd) ? `$${usd}` : `$${usd.toFixed(2)}`)
