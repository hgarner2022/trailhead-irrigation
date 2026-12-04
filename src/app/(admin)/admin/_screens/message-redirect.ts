"use client"

import { createContext, useContext } from "react"
import type { ConfirmFacts } from "./design/confirm-copy"

// In the phone app there is no message dialog (Hannah, Dec 4 2026: "This is for desktop"). The office's pages that the app shows (a customer, a job) and the stop's own Text all reach `MessageDialog`; inside the phone app that
// component opens the customer's conversation, with the reply box focused, and draws nothing. Outside the phone app the context is empty and the office's dialog is unchanged.
export const MessageRedirectContext = createContext<((facts: ConfirmFacts) => void) | null>(null)
export const MessageRedirectProvider = MessageRedirectContext.Provider
export const useMessageRedirect = () => useContext(MessageRedirectContext)
