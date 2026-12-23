import { passSeasonOn } from "@/lib/season-pass"

/** The season a day belongs to: the calendar year, the next year from the day Settings says (`nextSeasonFrom`, November 1 in the seed; wiring plan, decision 15). `today` is YYYY-MM-DD, Mountain time. */
export const currentSeason = passSeasonOn
