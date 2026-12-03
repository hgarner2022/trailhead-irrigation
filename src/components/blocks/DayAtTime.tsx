import type { ReactNode } from "react"

// A day and its exact time as one headline ("Wednesday, April 28 at 10:30 am"). On a phone the line breaks between the day and the time, never inside the date ("Wednesday, April / 28 at 10:30 am"):
// each half is an inline block, so they share a line when they fit and stack when they do not. Any other text is drawn as it is. Pure, server-safe.

const AT_TIME = /^(.*\S) (at \d{1,2}:\d{2} (?:am|pm)\.?)$/

export function DayAtTime({ children }: { children: string }): ReactNode {
  const match = AT_TIME.exec(children)
  if (!match) return children
  return (
    <>
      <span className="inline-block">{match[1]}</span> <span className="inline-block">{match[2]}</span>
    </>
  )
}
