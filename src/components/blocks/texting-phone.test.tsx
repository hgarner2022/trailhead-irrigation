// Every customer screen's Text Ryan opens the number our texts are sent from, and every Call Ryan dials the company's phone (Dec 23 2026). The sending number here is pretend.
import { cleanup, render, screen } from "@testing-library/react"
import type { ReactElement } from "react"
import { describe, expect, it } from "vitest"
import { companyOf } from "@/lib/settings/company"
import { AccountNotFound } from "@/app/(account)/account/_screens/AccountNotFound"
import { DetailsScreen } from "@/app/(account)/account/_screens/DetailsScreen"
import { HomeScreen } from "@/app/(account)/account/_screens/HomeScreen"
import { VisitScreen } from "@/app/(account)/account/_screens/VisitScreen"
import * as fx from "@/app/(account)/account/_screens/account-fixtures"
import type { QuoteViewOutType } from "@/api/v1/quotes/schemas"
import { QuoteLive } from "@/app/(checkout)/quote/_screens/QuoteLive"
import { PayScreen } from "@/app/(checkout)/pay/[invoiceId]/_screens/PayScreen"
import type { PayBill } from "@/app/(checkout)/pay/[invoiceId]/_screens/pay-model"
import { PayNotFound } from "@/app/(checkout)/pay/_screens/PayNotFound"
import { UnsubscribeNotFound } from "@/app/(checkout)/unsubscribe/_screens/UnsubscribeNotFound"
import { CompanyProvider } from "./company-context"
import { CustomerError } from "./CustomerError"
import { TextRyan } from "./TextRyan"

const company = companyOf(null, "+15555550100")
const QUOTE: QuoteViewOutType = {
  id: "q1", number: "Q-2027-0001", firstName: "Andrea", serviceName: "Christmas lights", address: "212 Spruce Ct", lines: [{ name: "Roofline lights", description: null, quantity: 1, unitPrice: 900 }],
  amount: 900, tax: 0, total: 900, deposit: null, depositPaid: false, depositPaymentId: null, receiptEmail: null, status: "open", decidedOn: null,
}
const CANCELED: PayBill = { id: "inv_1", number: "INV-2026-0001", firstName: "Andrea", lines: [], tax: 0, total: 145, dueOn: "2026-12-01", paidOn: null, status: "cancelled", receiptUrl: null }
const show = (ui: ReactElement) => (cleanup(), render(<CompanyProvider company={company}>{ui}</CompanyProvider>))
const hrefs = (name: string) => screen.getAllByRole("link", { name }).map((a) => a.getAttribute("href")!)

describe("the number customers text", () => {
  it.each<[string, ReactElement]>([
    ["Text Ryan", <TextRyan key="1" message="my invoice link did not open." />],
    ["the account's not-found page", <AccountNotFound key="2" />],
    ["the pay page's not-found page", <PayNotFound key="3" />],
    ["the unsubscribe not-found page", <UnsubscribeNotFound key="4" />],
    ["the error page", <CustomerError key="5" onRetry={() => {}} />],
  ])("%s texts the sending number and calls the company's phone", (_, ui) => {
    show(ui)
    for (const h of hrefs("Text Ryan")) expect(h).toMatch(/^sms:\+15555550100\?&body=Hi%20Ryan/)
    for (const h of hrefs("Call Ryan")) expect(h).toBe("tel:9706927270")
  })
  it("a visit inside the cut-off, on Home and on its own page, still names the visit in the text", () => {
    const id = fx.passJobInsideCutoff.visits.find((v) => v.reschedule === "text" || v.cancel === "text")!.id
    for (const ui of [<HomeScreen key="h" company={company} customer={fx.andrea} jobs={[fx.passJobInsideCutoff]} today="2027-04-27" />, <VisitScreen key="v" company={company} customer={fx.andrea} job={fx.passJobInsideCutoff} visitId={id} today="2027-04-27" days={[]} />]) {
      show(ui)
      const [text] = hrefs("Text Ryan")
      expect(text).toMatch(/^sms:\+15555550100\?&body=/)
      expect(decodeURIComponent(text!.split("body=")[1]!)).toBe("Hi Ryan, it's Andrea Dalton at 480 Briggs St about my spring turn-on on Wednesday, April 28.")
      expect(hrefs("Call Ryan")[0]).toBe("tel:9706927270")
    }
  })
  it("the quote page and a canceled invoice", () => {
    show(<QuoteLive view={QUOTE} approve={async () => ({ ok: true as const, view: QUOTE })} decline={async () => ({ ok: true as const, view: QUOTE })} />)
    expect(hrefs("Text Ryan")[0]).toMatch(/^sms:\+15555550100\?&body=Hi%20Ryan/)
    expect(hrefs("Call Ryan")[0]).toBe("tel:9706927270")
    show(<PayScreen company={company} bill={CANCELED} payAction={async () => undefined} />)
    expect(hrefs("Text Ryan")[0]).toMatch(/^sms:\+15555550100\?&body=Hi%20Ryan/)
    expect(hrefs("(970) 692-7270")[0]).toBe("tel:9706927270")
  })
  it("Details prints the number its link opens", () => {
    show(<DetailsScreen company={company} customer={fx.andrea} />)
    for (const h of hrefs("text us")) expect(h).toBe("sms:5555550100")
    expect(screen.getByText(/at \(555\) 555-0100\./)).toBeInTheDocument()
  })
})
