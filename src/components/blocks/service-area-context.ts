"use client"

import { createContext, createElement, useContext, type ReactNode } from "react"
import { DEFAULT_SERVICE_AREA_DETAILS, type ServiceArea } from "@/lib/settings/service-area"

// The service area (Settings, Service area) for the customer screens that run in the browser: the ZIP codes the booking form and the Season Pass checkout check an address against,
// and the towns their out-of-area line names. The root layouts of the checkout and booking groups read it once on the server (`loadServiceArea`) and hand it down here, as they do the
// company's details; a story or a test with no provider reads the seed, the ZIP codes the screens checked before they became a setting.

const ServiceAreaContext = createContext<ServiceArea>(DEFAULT_SERVICE_AREA_DETAILS)

export function ServiceAreaProvider({ area, children }: { area: ServiceArea; children: ReactNode }) {
  return createElement(ServiceAreaContext.Provider, { value: area }, children)
}

/** The service area as the layout read it; the seed's without a provider. */
export const useServiceArea = (): ServiceArea => useContext(ServiceAreaContext)
