import { Header } from "@/components/sections/Header"
import { Footer } from "@/components/sections/Footer"
import NotFound from "../(site)/not-found"
import { loadSiteFacts } from "@/lib/site/facts"
import { seasonProp } from "@/lib/site/season-phase"
import { bookLink } from "@/lib/booking-links"
import { loadBookLinks } from "@/lib/site/book-links"

// The checkout's off state (SEASON_PASS_CHECKOUT unset) calls notFound(). This
// group has no marketing chrome of its own, so the same "Page not found" page
// gets the marketing Header and Footer here and the 404 is branded.
export default async function CheckoutNotFound() {
  const { company, season } = await loadSiteFacts()
  const book = await loadBookLinks()
  return (
    <>
      <Header company={{ phoneDisplay: company.phoneDisplay, phoneTel: company.phoneTel }} book={{ online: bookLink(book), turnOn: bookLink(book, "spring-turn-on") }} {...seasonProp(season)} />
      <NotFound />
      <Footer company={company} bookHref={bookLink(book)} />
    </>
  )
}
