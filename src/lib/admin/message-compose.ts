// The rules of "Send a message", one place: the office's dialog (`MessageDialog`) and the phone's composer both read them, so a text is counted, opened and closed the same on both.
import { openText } from "@/sms/opening"
import type { Company } from "@/lib/settings/company"

export const STOP = " Reply STOP to opt out."

/** The most words a text may carry (`messages.send` refuses more). */
export const MAX_WORDS = 320

export type Channel = "text" | "email"

/** What goes out: a text opens with the name of the person typing it, "Hey, this is Ryan with Trailhead Lawn & Irrigation." (`openText`, as the server builds it) and, as the first text a number gets, ends with the opt-out line; an email is the words alone. */
export const sentWords = (channel: Channel, body: string, firstText: boolean, company?: Company, person?: string | null): string => (channel === "text" ? `${openText(body, company, person)}${firstText ? STOP : ""}` : body)

/** An empty box counts nothing: the fixed opener alone is not a message the customer will get. */
export const countOf = (channel: Channel, body: string, firstText: boolean, company?: Company, person?: string | null): number => (channel === "text" && body.trim() ? sentWords(channel, body, firstText, company, person).length : 0)

/** "42 of 160, one text" */
export const countLine = (count: number): string => `${count} of 160, ${count <= 160 ? "one text" : `${Math.ceil(count / 153)} texts`}`

/** The box's words before anyone types: "What do you want to tell Abby?" for a text, "Write the email" for an email. */
export const placeholderOf = (channel: Channel, first: string): string => (channel === "text" ? `What do you want to tell ${first}?` : "Write the email")
