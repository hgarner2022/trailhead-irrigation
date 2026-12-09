import { OWNER } from "./harness/data"
import { expect, settled, signIn, test } from "./fixtures"

// Every office list fits its box with the default columns: the side rail open at a 1280 laptop and at 1440, the table never scrolls sideways
// and nothing in a header or a cell is cut off (a long cell wraps instead). docs/DESIGN.md, "Tables".
const LISTS = [
  ["Jobs", "/admin/jobs"],
  ["Customers", "/admin/customers"],
  ["Invoices", "/admin/invoices"],
  ["Quotes", "/admin/quotes"],
  ["Requests", "/admin/requests"],
  ["Schedule list", "/admin/schedule?view=list"],
] as const

for (const width of [1280, 1440]) {
  test.describe(`at ${width}`, () => {
    test.use({ viewport: { width, height: 900 } })
    for (const [name, path] of LISTS) {
      test(`${name} fits with its default columns`, async ({ page }) => {
        await signIn(page, OWNER.email, "/admin")
        await page.goto(path)
        await settled(page)
        const table = page.locator("[data-slot=data-grid-table]").first()
        await expect(table).toBeVisible()
        if (process.env.LIST_SHOTS) await page.screenshot({ path: `${process.env.LIST_SHOTS}/${name.replace(/ /g, "-")}-${width}.png` })
        const m = await table.evaluate((el) => {
          const box = el.querySelector("[data-slot=table-container]") as HTMLElement
          const cut: string[] = []
          for (const cell of Array.from(el.querySelectorAll("th, td")) as HTMLElement[]) {
            if (cell.scrollWidth > cell.clientWidth + 1) cut.push((cell.textContent ?? "").trim().slice(0, 40))
          }
          return { scroll: box.scrollWidth, client: box.clientWidth, cut }
        })
        expect(m.scroll, `the ${name} table scrolls sideways (${m.scroll} wide in ${m.client})`).toBeLessThanOrEqual(m.client)
        expect(m.cut, `${name} has cut off cells`).toEqual([])
      })
    }
  })
}

// At 1024 the rail is still open and the content is 720 wide, which is honestly too narrow for a list of seven columns: the table keeps its frozen
// name column and scrolls inside its own box with the fade as the cue (docs/DESIGN.md, "Tables"). This only records how far, so a change shows in the log.
test.describe("at 1024", () => {
  test.use({ viewport: { width: 1024, height: 800 } })
  for (const [name, path] of LISTS) {
    test(`${name} stays inside the page`, async ({ page }) => {
      await signIn(page, OWNER.email, "/admin")
      await page.goto(path)
      await settled(page)
      const table = page.locator("[data-slot=data-grid-table]").first()
      await expect(table).toBeVisible()
      const m = await table.evaluate((el) => {
        const box = el.querySelector("[data-slot=table-container]") as HTMLElement
        return { scroll: box.scrollWidth, client: box.clientWidth, page: document.documentElement.scrollWidth, window: window.innerWidth, more: el.getAttribute("data-more") }
      })
      console.log(`1024 ${name}: table ${m.scroll} in ${m.client}, fade ${m.more}`)
      expect(m.page, "the page itself never scrolls sideways").toBeLessThanOrEqual(m.window)
    })
  }
})

// On a phone every list is cards (or, for Quotes, a row of tabs that fades): the page itself must not scroll sideways, and with LIST_SHOTS set each is photographed.
test.describe("at 375", () => {
  test.use({ viewport: { width: 375, height: 812 } })
  for (const [name, path] of LISTS) {
    test(`${name} stays inside the phone`, async ({ page }) => {
      await signIn(page, OWNER.email, "/admin")
      await page.goto(path)
      await settled(page)
      if (process.env.LIST_SHOTS) await page.screenshot({ path: `${process.env.LIST_SHOTS}/${name.replace(/ /g, "-")}-375.png` })
      const m = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, window: window.innerWidth }))
      expect(m.page, "the page itself never scrolls sideways").toBeLessThanOrEqual(m.window)
    })
  }
})
