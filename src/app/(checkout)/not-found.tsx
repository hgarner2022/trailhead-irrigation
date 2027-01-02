import { Header } from "@/components/sections/Header"
import { Footer } from "@/components/sections/Footer"
import NotFound from "../(site)/not-found"
import { loadSiteFacts } from "@/lib/site/facts"
import { bookLink } from "@/lib/booking-links"
import { closedBlowout, loadBookLinks } from "@/lib/site/book-links"

// A page of this group that is not there (a pay, quote or unsubscribe link) calls notFound(). This
// group has no marketing chrome of its own, so the same "Page not found" page
// gets the marketing Header and Footer here and the 404 is branded.
export default async function CheckoutNotFound() {
  const { company } = await loadSiteFacts()
  const book = await loadBookLinks()
  return (
    <>
      <Header company={{ phoneDisplay: company.phoneDisplay, phoneTel: company.phoneTel }} book={{ online: bookLink(book), turnOn: bookLink(book, "spring-turn-on") }} closed={closedBlowout(book)} />
      <NotFound />
      <Footer company={company} bookHref={bookLink(book)} />
    </>
  )
}
