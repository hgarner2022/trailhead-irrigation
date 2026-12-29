import "server-only"
import { cache } from "react"
import { currentPrincipal } from "./current"
import type { PersonPrincipal } from "./types"

// One server render asks who is signed in many times (the layout, the page, every loader). React's `cache()` remembers an answer for the life of ONE render and
// never across requests; outside a render (a server action, a route handler, a test) it remembers nothing, so an action that changes a person and reads them again
// always gets a fresh answer. Nothing here takes an argument, so there is no key to get wrong.

/** The signed-in person as their session says, read once per render. */
export const sessionPrincipal = cache(async (): Promise<PersonPrincipal | null> => {
  const { auth } = await import("@/auth")
  return (await auth())?.principal ?? null
})

/**
 * The signed-in person as the database has them now (`currentPrincipal`: out of service is null, a changed role applies), read once per render.
 * Null too when nobody is signed in. A customer comes back as they are.
 */
export const freshSessionPrincipal = cache(async (): Promise<PersonPrincipal | null> => {
  const session = await sessionPrincipal()
  if (!session) return null
  return currentPrincipal((await import("@/db")).db(), session)
})
