// How every text to a customer opens, decided in this one place (Hannah, Dec 26 2026). A text about a visit somebody is on, or one a person typed, says who it is from: "Hey, this is Ryan with Trailhead Lawn &
// Irrigation." Every other text says "Hello from Trailhead Lawn & Irrigation." Then a sentence that starts with a capital. The name is the company's own (`Company.textsName`, src/lib/settings/company.ts).
// A text to the crew or the office keeps its own "Trailhead:". Pure.
import { DEFAULT_COMPANY_DETAILS, textSafe, type Company } from "@/lib/settings/company"

type Named = Pick<Company, "textsName">

/** The first name as a text can carry it: plain letters, no full stop ("Zoë" is "Zoe"); "" when there is no one to name. */
export const texterName = (person?: string | null) => textSafe(person ?? "")

/** "Hey, this is Ryan with Trailhead Lawn & Irrigation." when a person is behind the text, else "Hello from Trailhead Lawn & Irrigation." */
export const textOpening = (company: Named = DEFAULT_COMPANY_DETAILS, person?: string | null) => {
  const first = texterName(person)
  return first ? `Hey, this is ${first} with ${company.textsName}.` : `Hello from ${company.textsName}.`
}

/** A sentence starts with a capital. */
export const capitalFirst = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** The words as they go out: the opening, then the words with their first letter a capital. Words that start with a link are left as they are. */
export const openText = (words: string, company?: Named, person?: string | null) => `${textOpening(company, person)} ${/^https?:/i.test(words) ? words : capitalFirst(words)}`

/** A text without its opening, whatever names it was sent under; a text from before Dec 23 2026 opened "Trailhead:". Neither name holds a full stop, so the opening ends at the first one. */
export const withoutOpening = (body: string) => body.replace(/^\s*(?:Hey, this is [^.!?]+ with [^.!?]+\.|Hello from [^.!?]+\.|Trailhead:)\s*/i, "")
