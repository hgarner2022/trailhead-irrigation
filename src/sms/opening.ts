// How every text to a customer opens (Hannah, Dec 23 2026): "Hello from Trailhead Irrigation." and then a sentence that starts with a capital. The name is a setting
// (`settings.company.textsName`, read through `companyOf`), and this is the one place the opening is built. A text to the crew or the office keeps its own "Trailhead:". Pure.
import { DEFAULT_COMPANY_DETAILS, type Company } from "@/lib/settings/company"

/** "Hello from Trailhead Irrigation." */
export const textOpening = (company: Pick<Company, "textsName"> = DEFAULT_COMPANY_DETAILS) => `Hello from ${company.textsName}.`

/** A sentence starts with a capital. */
export const capitalFirst = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** The words as they go out: the opening, then the words with their first letter a capital. Words that start with a link are left as they are. */
export const openText = (words: string, company?: Pick<Company, "textsName">) => `${textOpening(company)} ${/^https?:/i.test(words) ? words : capitalFirst(words)}`

/** A text without its opening, whatever name it was sent under; a text from before Dec 23 2026 opened "Trailhead:". The name holds no full stop (`companyProblem`), so the opening ends at the first one. */
export const withoutOpening = (body: string) => body.replace(/^\s*(?:Hello from [^.!?]+\.|Trailhead:)\s*/i, "")
