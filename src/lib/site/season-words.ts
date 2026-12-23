// The month words the website prints about the seasons, each read from the saved dates (Settings › Services) with the derivations the rest of the product uses: `windowMonths`, `preferenceWords` and
// `partOfMonth`. The pages and the published text take them as `prices.season` (`pricesOf`), so nothing in marketing types a season's month. With the seed dates each one is the word the page always
// had (season-words.test.ts). Climate facts (the first hard freeze, overnight freezes) are not season dates and stay prose. Pure.
import { partOfMonth, preferenceWords } from "@/lib/scheduling/timing"
import { seasonTiming, windowMonths, type SeasonKind, type SeasonTiming } from "@/lib/settings/season-windows"
import { mainBlowoutMonth } from "./season-phase"

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const monthOf = (md: string) => MONTHS[Number(md.slice(0, 2)) - 1]!
/** "late April", "mid-October": a part of a month inside a sentence */
const inSentence = (words: string) => words.replace(/^Early /, "early ").replace(/^Late /, "late ").replace(/^Mid /, "mid-")
const monthIn = (words: string) => words.split(/[ -]/).pop()!
/** The start of a sentence or a label: "Late September". */
export const sentenceStart = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`

/** "a July", "an August" */
export const withArticle = (month: string) => `${/^[AO]/.test(month) ? "an" : "a"} ${month}`

export interface SeasonWords {
  /** each visit's label in the Season Pass table: "April to May", "July", "October" */
  when: Record<SeasonKind, string>
  /** the turn-on window's months: "April and May", "April-May" */
  turnOnMonths: string
  turnOnMonthsShort: string
  /** "late April through May" */
  turnOnSpan: string
  /** "late April to early May" */
  turnOnBest: string
  /** "July", and with its article: "a July" */
  inspection: string
  anInspection: string
  /** the busy month: "October" */
  blowout: string
  /** when blowouts start and the end of the good weeks: "late September", "October" */
  blowoutFrom: string
  blowoutTo: string
  /** the recommended weeks: "mid-October" */
  blowoutBest: string
  /** the months the good weeks fall in: "September", "October" (one when they are the same) */
  blowoutMonths: string[]
  /** the last month: "November" */
  blowoutLast: string
}

/**
 * The published text says blowouts start in "late September" while the seed's window opens on October 1 (the owner's own sentences on the blowout page, kept word for word). It stands for that opening
 * day only: any other saved day is named by its own part of the month.
 */
const SEED_OPENS = seasonTiming().windows.blowout.opens
const PUBLISHED_START = "late September"

export function seasonWords(timing: SeasonTiming): SeasonWords {
  const { "turn-on": turnOn, inspection, blowout } = timing.windows
  /** where a span ends, never the month it started in */
  const endOf = (from: string, candidates: string[], closes: string) => candidates.find((m) => m !== monthIn(from)) ?? inSentence(partOfMonth(closes))
  const [first, last] = [monthOf(turnOn.opens), monthOf(turnOn.closes)]
  const next = (Number(turnOn.opens.slice(0, 2)) % 12) + 1 === Number(turnOn.closes.slice(0, 2))
  const turnOnFrom = inSentence(preferenceWords("turn-on", "earlier", timing))
  const turnOnRecommended = inSentence(preferenceWords("turn-on", "recommended", timing))
  const july = monthOf(inspection.opens)
  const main = MONTHS[mainBlowoutMonth(timing)]!
  const blowoutFrom = blowout.opens === SEED_OPENS ? PUBLISHED_START : inSentence(partOfMonth(blowout.opens))
  const blowoutTo = endOf(blowoutFrom, [main, monthOf(blowout.closes)], blowout.closes)
  return {
    when: { "turn-on": windowMonths("turn-on", timing), inspection: july, blowout: main },
    turnOnMonths: first === last ? first : next ? `${first} and ${last}` : windowMonths("turn-on", timing),
    turnOnMonthsShort: first === last ? first : `${first}-${last}`,
    turnOnSpan: `${turnOnFrom} through ${endOf(turnOnFrom, [last], turnOn.closes)}`,
    turnOnBest: turnOnFrom === turnOnRecommended ? turnOnFrom : `${turnOnFrom} to ${turnOnRecommended}`,
    inspection: july,
    anInspection: withArticle(july),
    blowout: main,
    blowoutFrom,
    blowoutTo,
    blowoutBest: inSentence(preferenceWords("blowout", "recommended", timing)),
    blowoutMonths: [...new Set([monthIn(blowoutFrom), monthIn(blowoutTo)])],
    blowoutLast: monthOf(blowout.closes),
  }
}
