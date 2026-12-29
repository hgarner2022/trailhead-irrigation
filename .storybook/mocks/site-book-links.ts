// The booking buttons' read is server-only; stories show the switch off, so Book Online goes to /book as on the live site.
import { BOOK_LINKS_OFF } from "../../src/lib/booking-links"

export const loadBookLinks = async () => BOOK_LINKS_OFF
export const pageBookLinks = (): Record<string, string> | undefined => undefined
