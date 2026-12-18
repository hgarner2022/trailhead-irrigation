import { Header } from "@/components/sections/Header"
import { Footer } from "@/components/sections/Footer"
import NotFound from "../(site)/not-found"
import { loadSiteFacts } from "@/lib/site/facts"

// The checkout's off state (SEASON_PASS_CHECKOUT unset) calls notFound(). This
// group has no marketing chrome of its own, so the same "Page not found" page
// gets the marketing Header and Footer here and the 404 is branded.
export default async function CheckoutNotFound() {
  const { company } = await loadSiteFacts()
  return (
    <>
      <Header company={{ phoneDisplay: company.phoneDisplay, phoneTel: company.phoneTel }} />
      <NotFound />
      <Footer company={company} />
    </>
  )
}
