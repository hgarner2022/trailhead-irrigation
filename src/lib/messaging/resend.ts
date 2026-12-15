import "server-only"
import { Resend } from "resend"
import { guardRecipient } from "@/lib/contact-nobody"
import { readEnv } from "@/lib/env"

export interface OutgoingEmail {
  to: string
  subject: string
  text: string
  html?: string
  /** extra mail headers: a marketing email carries `List-Unsubscribe` and `List-Unsubscribe-Post` (RFC 8058) */
  headers?: Record<string, string>
}

export type EmailSender = (message: OutgoingEmail) => Promise<void>
/** The same, returning Resend's id so `message_log` can keep it. */
export type LoggedEmailSender = (message: OutgoingEmail) => Promise<{ id: string | null }>

export const FROM = "Trailhead <contact@trailheadirrigation.com>"

/** Sends one email through Resend with the shared `RESEND_API_KEY` and returns its id. Tests pass their own sender and never reach Resend. */
export const sendEmailLogged: LoggedEmailSender = async (message) => {
  // Practice mode (docs/PRACTICE_MODE.md): throws before anything reaches Resend unless `to` is on the allow list.
  guardRecipient("email", message.to)
  const { RESEND_API_KEY } = readEnv(["RESEND_API_KEY"])
  const { data, error } = await new Resend(RESEND_API_KEY).emails.send({ from: FROM, ...message })
  if (error) throw new Error(`Resend failed: ${error.message}`)
  return { id: data?.id ?? null }
}

export const sendEmailNow: EmailSender = async (message) => {
  await sendEmailLogged(message)
}

/**
 * The website contact form's email to the office, which needs its own sender name and a reply-to. The one other way to reach Resend,
 * behind the same practice-mode guard. Answers Resend's own `{ error }` shape; a blocked send answers no error (nothing was sent).
 */
export async function sendContactFormEmail(message: { from: string; to: string; subject: string; text: string; replyTo: string }): Promise<{ error: { message: string } | null }> {
  try {
    guardRecipient("email", message.to)
  } catch {
    return { error: null }
  }
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send(message)
  return { error }
}
