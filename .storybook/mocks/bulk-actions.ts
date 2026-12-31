// Storybook's stand-in for the lists' bulk archive and delete (`src/app/(admin)/admin/(shell)/bulk-actions.ts`, server-only): each press answers ok and changes nothing.
const ok = async () => ({ ok: true as const, data: undefined })
export const archiveRequests = ok
export const deleteRequests = ok
export const archiveQuotes = ok
export const deleteQuotes = ok
export const archiveCustomers = ok
export const deleteCustomers = ok
