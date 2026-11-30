// The one address of a receipt (journeys audit finding 23): our printable receipt page for the payment, which carries the card receipt link inside it for a card payment. Every "View the receipt"
// goes here: the pay page once paid, the thank-you page Stripe returns to, the quote's deposit and the receipt email. Pure.

/** "/account/receipts/pay_9": the printable receipt of one payment. */
export const receiptPath = (paymentId: string) => `/account/receipts/${encodeURIComponent(paymentId)}`

/** The receipt of the payment that settled an invoice, for a page that knows only the invoice (Stripe's return page): it opens the payment's receipt page. */
export const invoiceReceiptPath = (invoiceId: string) => `/account/receipts/invoice/${encodeURIComponent(invoiceId)}`

/** The receipt page as a full link, for an email. */
export const receiptLink = (origin: string, paymentId: string) => `${origin.replace(/\/$/, "")}${receiptPath(paymentId)}`
