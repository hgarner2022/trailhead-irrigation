"use client"

import { createContext, createElement, useContext, type ReactNode } from "react"
import { DEFAULT_COMPANY_DETAILS, type Company } from "@/lib/settings/company"

// The business's own details (Settings, Company settings) for the customer screens that run in the browser: the numbers behind Text Ryan and Call Ryan, the first name in them, the
// company's name on the card page. The root layouts of the account, checkout and booking groups read them once on the server (`loadCompany`) and hand them down here, so no block takes
// them as a prop; a story or a test with no provider reads the seed, the values the screens showed before they became a setting.

const CompanyContext = createContext<Company>(DEFAULT_COMPANY_DETAILS)

/** The first name of the person signed in to the admin, as a text they type opens with it ("Hey, this is Ryan with ..."); null outside the admin. */
const TexterContext = createContext<string | null>(null)

export function CompanyProvider({ company, texter = null, children }: { company: Company; texter?: string | null; children: ReactNode }) {
  return createElement(CompanyContext.Provider, { value: company }, createElement(TexterContext.Provider, { value: texter }, children))
}

/** Names who types the texts under it, for a screen whose person is not the layout's (the phone app's prototype, a story). */
export function TexterProvider({ texter, children }: { texter: string | null; children: ReactNode }) {
  return createElement(TexterContext.Provider, { value: texter }, children)
}

/** The company's details as the layout read them; the seed's without a provider. */
export const useCompany = (): Company => useContext(CompanyContext)
/** Who a text typed here is from; null with no provider. */
export const useTexter = (): string | null => useContext(TexterContext)
