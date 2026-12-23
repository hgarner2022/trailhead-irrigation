import "server-only"
import type { Metadata } from "next"
import type { RecordHeading } from "./record-title"

/**
 * The metadata of a live record page: the browser tab its own heading gives (`record-title.ts`), so what the server says is what `RecordPage` says. A page with a fixed title
 * ("Job") lost its record's name after every action, because the refreshed page put the fixed one back. A record that is not there keeps the plain word.
 */
export const recordMetadata = (heading: Pick<RecordHeading, "tab"> | null | undefined, word: string): Metadata => ({ title: heading ? { absolute: heading.tab } : word })
