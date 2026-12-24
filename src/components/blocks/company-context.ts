"use client"

import { createContext, createElement, useContext, type ReactNode } from "react"
import { DEFAULT_COMPANY_DETAILS, type Company } from "@/lib/settings/company"

// The business's own details (Settings, Company settings) for the customer screens that run in the browser: the numbers behind Text Ryan and Call Ryan, the first name in them, the
// company's name on the card page. The root layouts of the account, checkout and booking groups read them once on the server (`loadCompany`) and hand them down here, so no block takes
// them as a prop; a story or a test with no provider reads the seed, the values the screens showed before they became a setting.

const CompanyContext = createContext<Company>(DEFAULT_COMPANY_DETAILS)

export function CompanyProvider({ company, children }: { company: Company; children: ReactNode }) {
  return createElement(CompanyContext.Provider, { value: company }, children)
}

/** The company's details as the layout read them; the seed's without a provider. */
export const useCompany = (): Company => useContext(CompanyContext)
