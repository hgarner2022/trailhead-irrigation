/**
 * The privacy filter every Sentry event and breadcrumb passes through before it leaves the app (see docs/ERROR_REPORTING.md).
 * Pure functions, no Sentry import, so they run the same on the server, the edge and in the browser, and are unit-tested.
 *
 * What goes: request bodies, cookies, auth and signature headers, query strings and fragments (signed tokens live in `?token=` and `?t=`),
 * stack-frame variables, and, inside every string, an email address, a phone number, a street address, a signed token or key, and a long opaque secret.
 * What stays: the error's type, message (scrubbed), stack, route, status, a request id, and the internal person id and role.
 */

export const REDACTED = "[redacted]"

const EMAIL = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g
// A North American number in any usual spacing, or an international one with a leading +.
const PHONE = /(?<![\w.])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?![\w])|\+\d[\d\s().-]{8,}\d/g
// "480 Briggs St", "5 Pine Street", "1200 W. South Boulder Rd #4": a number, up to four words, a street word.
const ADDRESS = /\b\d{1,6}\s+(?:[NSEW]\.?\s+)?(?:[A-Za-z0-9'.-]+\s+){0,3}(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|court|ct|circle|cir|way|boulevard|blvd|place|pl|trail|trl|parkway|pkwy|terrace|ter|loop)\b\.?(?:\s+(?:#|apt\.?|unit|suite|ste\.?)\s*\w+)?/gi
// Our own key (th_live_...), Stripe keys and secrets, a JWT, a bearer value, and any 24+ character run (a UUID has hyphens and survives) that holds both letters and digits.
const SECRET = /\b(?:th_live_|sk_(?:live|test)_|pk_(?:live|test)_|rk_(?:live|test)_|whsec_|cs_(?:live|test)_|seti_|pi_)[A-Za-z0-9_]+|\beyJ[\w-]+\.[\w-]+\.[\w-]+|\bBearer\s+\S+/g
const OPAQUE = /\b(?=[A-Za-z0-9_]*\d)(?=[A-Za-z0-9_]*[A-Za-z])[A-Za-z0-9_]{24,}\b/g
// A query string or fragment inside any text: "/pay/inv_1?token=abc.def" -> "/pay/inv_1".
const QUERY_IN_TEXT = /([A-Za-z0-9_\-./~%:]+)\?[^\s"'<>)]*/g

// The code of a text's short link, which opens a signed page: "/l/k3m9x2ab" -> "/l/[redacted]".
const SHORT_LINK = /\/l\/[a-z0-9]{8}(?![A-Za-z0-9])/g

export function scrubString(text: string): string {
  return text
    .replace(QUERY_IN_TEXT, "$1")
    .replace(SHORT_LINK, `/l/${REDACTED}`)
    .replace(SECRET, REDACTED)
    .replace(EMAIL, REDACTED)
    .replace(ADDRESS, REDACTED)
    .replace(PHONE, REDACTED)
    .replace(OPAQUE, REDACTED)
}

/** A URL without its query string or fragment (and without credentials). Not a URL: scrubbed as text. */
export function scrubUrl(url: string): string {
  try {
    const parsed = new URL(url)
    parsed.search = ""
    parsed.hash = ""
    parsed.username = ""
    parsed.password = ""
    return scrubString(parsed.toString())
  } catch {
    return scrubString(url.split(/[?#]/)[0] ?? "")
  }
}

// Keys whose value is never kept, whatever it holds.
const SECRET_KEY = /^(?:authorization|cookie|set-cookie|x-api-key|api[-_]?key|token|access[-_]?token|secret|password|stripe-signature|x-twilio-signature|body|data|query_string|cookies|headers|phone|email|first_?name|last_?name|name|address|street|message_body|text|from|to)$/i
const NO_KEYS = /^$/

function scrubValue(value: unknown, depth: number, keys: RegExp): unknown {
  if (typeof value === "string") return scrubString(value)
  if (value === null || typeof value !== "object") return value
  if (depth <= 0) return REDACTED
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth - 1, keys))
  const out: Record<string, unknown> = {}
  for (const [key, inner] of Object.entries(value as Record<string, unknown>)) out[key] = keys.test(key) && inner !== null && inner !== undefined ? REDACTED : scrubValue(inner, depth - 1, keys)
  return out
}

/** Any free-form object (extra, contexts, breadcrumb data): secret keys redacted, every string scrubbed, depth limited. */
export function scrubObject<T>(value: T, redactKeys = true): T {
  return scrubValue(value, 6, redactKeys ? SECRET_KEY : NO_KEYS) as T
}

interface RequestLike {
  url?: string
  method?: string
  headers?: Record<string, string>
  data?: unknown
  cookies?: unknown
  query_string?: unknown
  env?: unknown
}
type FrameLike = object
interface EventLike {
  message?: string
  request?: RequestLike
  user?: Record<string, unknown>
  extra?: Record<string, unknown>
  contexts?: Record<string, unknown>
  breadcrumbs?: BreadcrumbLike[]
  exception?: { values?: { value?: string; stacktrace?: { frames?: FrameLike[] } }[] }
  server_name?: string
}
export interface BreadcrumbLike {
  message?: string
  data?: Record<string, unknown>
  category?: string
}

const KEPT_HEADERS = new Set(["user-agent", "content-type", "x-request-id", "x-vercel-id"])

export function scrubBreadcrumb<B extends BreadcrumbLike>(crumb: B): B | null {
  // The browser's own request log and console output carry bodies and urls; keep only the kind and a scrubbed url.
  const out: BreadcrumbLike = { ...crumb }
  if (typeof out.message === "string") out.message = scrubString(out.message)
  if (out.data) {
    const data: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(out.data)) {
      if (key === "url" || key === "from" || key === "to") data[key] = typeof value === "string" ? scrubUrl(value) : REDACTED
      else if (key === "method" || key === "status_code" || key === "reason") data[key] = value
      else data[key] = typeof value === "string" ? scrubString(value) : REDACTED
    }
    out.data = data
  }
  return out as B
}

/**
 * The `beforeSend` of every runtime. Returns the event with the user cut to an internal id (and role), the request cut to method and path,
 * and every string scrubbed. Never returns null: dropping an error would hide it.
 */
export function scrubEvent<E extends EventLike>(event: E): E {
  const out: EventLike = { ...event }
  if (typeof out.message === "string") out.message = scrubString(out.message)
  delete out.server_name
  if (out.request) {
    const r = out.request
    const headers: Record<string, string> = {}
    for (const [key, value] of Object.entries(r.headers ?? {})) if (KEPT_HEADERS.has(key.toLowerCase())) headers[key] = scrubString(String(value))
    out.request = { ...(r.method ? { method: r.method } : {}), ...(r.url ? { url: scrubUrl(r.url) } : {}), headers }
  }
  if (out.user) {
    const id = out.user.id
    const role = out.user.role ?? out.user.segment
    out.user = { ...(typeof id === "string" || typeof id === "number" ? { id: String(id) } : {}), ...(typeof role === "string" ? { role } : {}) }
  }
  if (out.extra) out.extra = scrubObject(out.extra)
  if (out.contexts) out.contexts = scrubObject(out.contexts, false)
  if (out.breadcrumbs) out.breadcrumbs = out.breadcrumbs.map((b) => scrubBreadcrumb(b)).filter((b): b is BreadcrumbLike => b !== null)
  if (out.exception?.values)
    out.exception = {
      ...out.exception,
      values: out.exception.values.map((v) => ({
        ...v,
        ...(typeof v.value === "string" ? { value: scrubString(v.value) } : {}),
        ...(v.stacktrace?.frames ? { stacktrace: { ...v.stacktrace, frames: v.stacktrace.frames.map((frame) => Object.fromEntries(Object.entries(frame).filter(([key]) => key !== "vars"))) } } : {}),
      })),
    }
  return out as E
}
