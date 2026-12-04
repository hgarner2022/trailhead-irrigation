// Round 5: the screens of the office walkthrough (A, laptop) the press pass visits. Each `go` starts from a fresh load of the story.
export const A_URL = (base) => `${base}/iframe.html?id=admin-walkthrough-clickable--laptop&viewMode=story`
const sleep = (page, ms) => page.waitForTimeout(ms)
export const aScreens = (page) => {
  const nav = async (name) => { await page.getByRole("link", { name: new RegExp(`^${name}`) }).first().click(); await sleep(page, 1500) }
  const link = async (name, n = 0) => { await page.getByRole("link", { name }).nth(n).click(); await sleep(page, 1500) }
  const row = async (text) => { await page.locator("main, [data-slot=walkthrough]").getByText(text, { exact: false }).first().click(); await sleep(page, 1500) }
  const cmdk = async () => { await page.getByRole("button", { name: "Search" }).first().click(); await sleep(page, 900) }
  return [
    { name: "Home", go: async () => { await nav("Home") } },
    { name: "Jobs list", go: async () => {} },
    { name: "Schedule", go: async () => { await nav("Schedule") } },
    { name: "Customers list", go: async () => { await nav("Customers") } },
    { name: "Requests list", go: async () => { await nav("Requests") } },
    { name: "Quotes list", go: async () => { await nav("Quotes") } },
    { name: "Invoices list", go: async () => { await nav("Invoices") } },
    { name: "Reports", go: async () => { await nav("Reports") } },
    { name: "Customer page (Andrea Dalton)", go: async () => { await nav("Customers"); await row("Andrea Dalton") } },
    { name: "Customer page (Dale Whitaker)", go: async () => { await nav("Customers"); await row("Dale Whitaker") } },
    { name: "Request page", go: async () => { await nav("Requests"); await page.locator("[data-slot=data-grid-table] tbody tr, main table tbody tr").first().click(); await sleep(page, 1500) } },
    { name: "Quote page", go: async () => { await nav("Quotes"); await page.locator("main table tbody tr").first().click(); await sleep(page, 1500) } },
    { name: "One-off job (Andrea repair)", go: async () => { await row("Sprinkler repair") } },
    { name: "Season Pass job (Dale)", go: async () => { await row("Season Pass") } },
    { name: "Invoice page", go: async () => { await nav("Invoices"); await page.locator("main table tbody tr").first().click(); await sleep(page, 1500) } },
    { name: "New job sheet", go: async () => { await page.getByRole("button", { name: "New job" }).first().click(); await sleep(page, 1200) } },
    { name: "New quote", go: async () => { await nav("Quotes"); await page.getByRole("button", { name: /New quote/ }).first().click(); await sleep(page, 1200) } },
    { name: "Cmd+K search, typed", go: async () => { await cmdk(); await page.getByRole("dialog").getByPlaceholder(/Search by name/).fill("Dalton"); await sleep(page, 1200) } },
    ...["People", "Services", "Billing", "Messages", "API keys"].map((s) => ({ name: `Settings, ${s}`, go: async () => { await nav("Settings"); const b = page.getByRole("button", { name: new RegExp(`^${s}`) }).first(); if (await b.count()) await b.click(); else await page.getByText(s, { exact: true }).first().click(); await sleep(page, 1200) } })),
  ]
}
