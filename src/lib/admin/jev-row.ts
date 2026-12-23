/** Jev's name in the money counter, and the start of its Home row's key ("jev-2027-04"). */
export const JEV_PRODUCT = "jev"

/** Home's row for Jev at its monthly cap. It shares its kind with the drive-times row, whose name ("Drive times") and button ("Open Schedule") are not true of it, so it shows its own words and Dismiss only. */
export const isJevRow = (item: { kind: string; key?: string }): boolean => item.kind === "provider-limit" && Boolean(item.key?.startsWith(`${JEV_PRODUCT}-`))
