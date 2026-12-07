// The end-to-end suite (docs/CHECKS.md, "End to end") runs the real app against a throwaway database and a pretend Stripe, both listening on
// this machine. Two names carry their addresses: `E2E_NEON_PROXY_URL` (the Postgres the Neon driver talks to) and `E2E_STRIPE_API_URL`.
// Nothing here changes what a customer reads. It is inert unless a name is set, and it can only ever point at this machine: an address that is
// not loopback is refused with an error (never followed), and on Vercel (`VERCEL` is set) it is ignored whatever is set. No other code
// reads these names. Pure: no `server-only`, so the scripts and the tests can use it too.

type Env = Readonly<Record<string, string | undefined>>

export type E2eEndpointName = "E2E_NEON_PROXY_URL" | "E2E_STRIPE_API_URL"

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"])

/** True for http(s) to this machine only. */
export function isLoopbackUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === "http:" || url.protocol === "https:") && LOOPBACK.has(url.hostname)
  } catch {
    return false
  }
}

/** The local address named by `name`, or undefined when it is unset or the code runs on Vercel. Throws when it names anywhere but this machine. */
export function e2eEndpoint(name: E2eEndpointName, env: Env = process.env): URL | undefined {
  if (env.VERCEL) return undefined
  const value = env[name]?.trim()
  if (!value) return undefined
  if (!isLoopbackUrl(value)) throw new Error(`${name} must be an address on this machine`)
  return new URL(value)
}
