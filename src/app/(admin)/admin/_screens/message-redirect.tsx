"use client"

import { createContext, useContext, type ReactNode } from "react"
import type { ConfirmFacts } from "./design/confirm-copy"

// There is one place to write a text to a customer: their conversation (Hannah, Dec 4 2026: "This is for desktop", then the office's drawer). The pages that reach `MessageDialog` (a customer, a job, a stop's Text) open that
// customer's conversation, with the box focused, and the dialog draws nothing. In the phone app that is the Messages thread; in the office prototype it is the Messages drawer. The dialog stays for an email only: a customer whose
// own channel is email (`keepEmail`, the office), since the conversation is texts. Outside a host the context is empty and the office's dialog is unchanged.
interface Redirect {
  open: (facts: ConfirmFacts) => void
  keepEmail: boolean
  /** false for a customer this host has no conversation for: the dialog stays */
  handles: (facts: ConfirmFacts) => boolean
}
export const MessageRedirectContext = createContext<Redirect | null>(null)

export function MessageRedirectProvider({ value, keepEmail = false, handles = () => true, children }: { value: (facts: ConfirmFacts) => void; keepEmail?: boolean; handles?: (facts: ConfirmFacts) => boolean; children: ReactNode }) {
  return <MessageRedirectContext.Provider value={{ open: value, keepEmail, handles }}>{children}</MessageRedirectContext.Provider>
}
export const useMessageRedirect = () => useContext(MessageRedirectContext)
