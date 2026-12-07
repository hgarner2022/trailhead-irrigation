import "server-only"
import { signInEmail } from "@/emails/sign-in"
import { confirmLinkFor } from "./confirm-link"
import { isContactBlocked } from "@/lib/contact-nobody"
import { sendEmailNow, type EmailSender } from "@/lib/messaging/resend"

/** Auth.js's `sendVerificationRequest`, with the sender injectable so tests never send. */
export function makeSendVerificationRequest(send: EmailSender = sendEmailNow) {
  return async ({ identifier, url }: { identifier: string; url: string }) => {
    const { host } = new URL(url)
    // The email links to the confirm page, not the callback, so a mail scanner cannot spend the one-time token.
    // Practice mode: a sign-in link to anyone off the allow list is not sent, and the page says it was sent like any other.
    await send({ to: identifier, ...signInEmail({ url: confirmLinkFor(url), host }) }).catch((error: unknown) => { if (!isContactBlocked(error)) throw error })
  }
}
