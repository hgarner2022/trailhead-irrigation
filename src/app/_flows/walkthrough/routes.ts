// The customer walkthrough's links, pure (docs/plans/2026-11-19-prototype-walkthrough-spec.md, section 7). `classifyHref` turns the hrefs the customer
// screens draw (`/account`, `/account/visits/<id>`, `/pay/<id>`, `/booking`, `/season-pass/checkout`, and the absolute ones the texts carry) into where
// the prototype goes: one of its screens, an account page the account reducer opens, a labelled placeholder, or nowhere (tel:, mailto:, other sites).

export type Where = "empty" | "again" | "buypass" | "oldlink" | "book" | "texts" | "invoice" | "account" | "receipts" | "pass" | "renew" | "quote" | "sign-in" | "card-updated" | "season-pass-page" | "placeholder"
export type Target = { where: "invoice" } | { where: "sign-in" } | { where: "card-updated" } | { where: "season-pass-page" } | { where: "book"; service?: string } | { where: "texts" } | { where: "quote" } | { where: "receipts" } | { where: "account"; href: string } | { where: "pass" } | { where: "renew" } | { where: "buypass"; zones?: number } | { where: "placeholder"; title: string; path: string } | { where: "outside" }

const HOSTS = ["www.trailheadirrigation.com", "trailheadirrigation.com"]

// What is still a stand-in: the screens of the live app the prototype does not draw
const TITLES: [RegExp, string][] = [[/^\/contact/, "Contact"]]

// The live screens that render in the phone (`LiveScreens.tsx`): sign in, the card-saved page Stripe returns to, and the Season Pass marketing page
const LIVE: [RegExp, Target][] = [
  [/^\/account\/sign-in(\/sent)?$/, { where: "sign-in" }],
  [/^\/account\/pass\/card-updated$/, { where: "card-updated" }],
  [/^\/season-pass$/, { where: "season-pass-page" }],
]

export function classifyHref(href: string): Target {
  if (!href || href.startsWith("#")) return { where: "outside" }
  let url: URL
  try {
    url = new URL(href, "http://prototype.local")
  } catch {
    return { where: "outside" }
  }
  if (url.origin !== "http://prototype.local" && !HOSTS.includes(url.hostname)) return { where: "outside" }
  const path = url.pathname.replace(/\/$/, "") || "/"
  if (/^\/(booking|book)(\/|$)/.test(path)) return url.searchParams.get("service") ? { where: "book", service: url.searchParams.get("service")! } : { where: "book" }
  if (path === "/account/pass") return { where: "pass" }
  // the website's Season Pass entry (the page's button, the calculator, the renewal email) lands in the booking form's pass path, never a form of its own; `?zones=` is the calculator's count
  if (path === "/season-pass/checkout") {
    const zones = Number(url.searchParams.get("zones"))
    return url.searchParams.get("renew") ? { where: "renew" } : Number.isInteger(zones) && zones > 0 ? { where: "buypass", zones } : { where: "buypass" }
  }
  if (/^\/quote\/[^/]+$/.test(path)) return { where: "quote" }
  const live = LIVE.find(([re]) => re.test(path))
  if (live) return live[1]
  const hit = TITLES.find(([re]) => re.test(path))
  if (hit) return { where: "placeholder", title: hit[1], path }
  if (path === "/account" || /^\/account\/(visits|details|receipts)(\/|$)/.test(path) || /^\/pay\/[^/]+(\/paid)?$/.test(path)) return { where: "account", href: `${path}${url.search}` }
  if (path.startsWith("/account")) return { where: "placeholder", title: "Your Trailhead account", path }
  return { where: "outside" }
}

// One customer's whole life in one line, in the order it happens, under short headings (Hannah, Dec 1 2026).
export const GROUPS = ["Start", "Book", "Account", "Pay", "Season Pass", "More"] as const
export const STEPS = [
  { key: "signin", label: "Sign in", group: "Start" },
  { key: "empty", label: "Nothing booked", group: "Start" },
  { key: "book", label: "Book a visit", group: "Book" },
  { key: "again", label: "Book again", group: "Book" },
  { key: "texts", label: "The texts and emails", group: "Book" },
  { key: "account", label: "Home", group: "Account" },
  { key: "list", label: "Your visits", group: "Account" },
  { key: "visits", label: "A visit", group: "Account" },
  { key: "pay", label: "Pay an invoice", group: "Pay" },
  { key: "receipts", label: "Your receipt", group: "Pay" },
  { key: "buypass", label: "Buy a Season Pass", group: "Season Pass" },
  { key: "pass", label: "Your Season Pass", group: "Season Pass" },
  { key: "details", label: "Details", group: "More" },
  { key: "quote", label: "A quote", group: "More" },
  { key: "oldlink", label: "An old link", group: "More" },
] as const
export type StepKey = (typeof STEPS)[number]["key"]

/** Which step a screen belongs to, for the strip. A placeholder is none. */
export function stepOf(where: Where, accountPage?: string): StepKey | null {
  if (where === "book" || where === "again" || where === "buypass" || where === "empty" || where === "oldlink" || where === "texts" || where === "quote" || where === "receipts") return where
  if (where === "invoice") return "pay"
  if (where === "pass" || where === "renew") return "pass"
  if (where === "sign-in") return "signin"
  if (where === "placeholder" || where === "card-updated" || where === "season-pass-page") return null
  if (accountPage === "details") return "details"
  if (accountPage === "visits") return "list"
  if (accountPage === "visit") return "visits"
  if (accountPage === "pay" || accountPage === "paid" || accountPage === "receipt") return "pay"
  return "account"
}
