import "server-only"
import { lookup as dnsLookup } from "node:dns/promises"
import { BlockList, isIPv4 } from "node:net"
import { calendarAddress } from "@/lib/admin/people"

/** The most a calendar may weigh, once unpacked. A year of a busy person's items is well under one. */
export const MAX_FEED_BYTES = 5 * 1024 * 1024
const MAX_REDIRECTS = 3

const v4 = new BlockList()
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const)
  v4.addSubnet(net, bits)
// Only 2000::/3 is the public internet; loopback, link-local, private and IPv4-mapped addresses are all outside it. Inside it, the ranges that carry or stand for another address are out.
const v6 = new BlockList()
v6.addSubnet("2000::", 3, "ipv6")
const v6Not = new BlockList()
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) v6Not.addSubnet(net, bits, "ipv6")

/** Whether an address a name resolved to is on the public internet. */
export function isPublicIp(ip: string): boolean {
  return isIPv4(ip) ? !v4.check(ip) : v6.check(ip, "ipv6") && !v6Not.check(ip, "ipv6")
}

export type Lookup = (host: string) => Promise<{ address: string }[]>
const lookupAll: Lookup = (host) => dnsLookup(host, { all: true })

const raceSignal = <T,>(work: Promise<T>, signal: AbortSignal): Promise<T> =>
  Promise.race([work, new Promise<never>((_, no) => (signal.aborted ? no(signal.reason) : signal.addEventListener("abort", () => no(signal.reason), { once: true })))])

/** The body as text, given up on as soon as it passes the cap (null). Counted after unpacking, so a small packed file cannot grow past it. */
async function readCapped(res: Response): Promise<string | null> {
  if (Number(res.headers.get("content-length") ?? 0) > MAX_FEED_BYTES) {
    await res.body?.cancel().catch(() => undefined)
    return null
  }
  if (!res.body) return ""
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let text = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > MAX_FEED_BYTES) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
}

/**
 * Fetches a calendar somebody typed the address of. Every address, the first and each redirect's, must pass `calendarAddress` (https, a public name, the usual port, no sign-in in it)
 * and resolve only to public addresses, before anything is sent to it. The name is resolved again by `fetch` itself, so an answer that changes in between is not caught here; the
 * certificate https asks for is what stands in the way then. Throws on a refusal; `body` is null when the file is too big.
 */
export async function safeFetch(link: string, opts: { fetch?: typeof fetch; lookup?: Lookup; timeoutMs: number }): Promise<{ status: number; body: string | null }> {
  const signal = AbortSignal.timeout(opts.timeoutMs)
  let url = calendarAddress(link)
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!url) throw new Error("refused")
    const found = await raceSignal((opts.lookup ?? lookupAll)(url.hostname), signal)
    if (found.length === 0 || !found.every((a) => isPublicIp(a.address))) throw new Error("refused")
    const res = await (opts.fetch ?? fetch)(url.href, { headers: { accept: "text/calendar" }, signal, cache: "no-store", redirect: "manual" })
    const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null
    if (!next) return { status: res.status, body: res.ok ? await readCapped(res) : "" }
    await res.body?.cancel().catch(() => undefined)
    url = calendarAddress(new URL(next, url).href)
  }
  throw new Error("refused")
}
