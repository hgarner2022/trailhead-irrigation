import { longDay } from "@/lib/admin/format"
import { visitsWords } from "./schedule-prototype-model"

// The words of Close this day and Move this day's visits (prototype, docs/plans/2027-01-01-close-a-day-research.md). Not approved yet: Hannah reviews them in Storybook. One place, so a change
// of a word is one edit. Pure.

export const CLOSED_WORD = "Closed"
export const DAY_TOOLS = {
  close: "Close this day",
  open: "Open this day",
  move: "Move this day's visits",
  toDay: "To a day",
  toUnscheduled: "To Unscheduled",
  where: "Where they go",
  moveAndText: "Move and text the customers",
  moveQuiet: "Move without texting",
  moveUnscheduled: "Move to Unscheduled",
  keeps: "Each visit keeps its time and its person.",
  waits: "They wait in Unscheduled. Nobody is texted.",
  line: "A line for the text",
  lineHint: "Optional. It goes after the new day.",
} as const

/** "Close Wednesday, October 13? Nobody can be booked on a closed day. 19 visits are on it. They stay where they are." */
export const closeQuestion = (day: string, visits: number) =>
  [`Close ${longDay(day)}? Nobody can be booked on a closed day.`, visits > 0 && `${visitsWords(visits)} ${visits === 1 ? "is" : "are"} on it. ${visits === 1 ? "It stays where it is" : "They stay where they are"} until you move ${visits === 1 ? "it" : "them"}.`].filter(Boolean).join(" ")

/** "19 visits on Wednesday, October 13." */
export const moveCount = (day: string, visits: number) => `${visitsWords(visits)} on ${longDay(day)}.`
