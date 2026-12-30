/** The street a property is given when nobody said where the work is (`jobs.create`, a request with no address). A record holds it until the office adds the address; a customer never reads it. */
export const ADDRESS_NEEDED = "Address needed"

export const needsAddress = (street: string | undefined): boolean => !street?.trim() || street.trim() === ADDRESS_NEEDED
