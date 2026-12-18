import { loadSiteFacts } from "@/lib/site/facts"
import { ContactPage } from "./contact-client"

// The page is static: the company's phone and email (Settings) are read when it is built or revalidated (`loadSiteFacts`) and handed to the form.
export default async function Contact() {
  const { company } = await loadSiteFacts()
  return <ContactPage company={{ phoneDisplay: company.phoneDisplay, phoneTel: company.phoneTel, email: company.email }} />
}
