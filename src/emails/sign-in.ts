// The sign-in email on the one frame: the link, the host and who it is for in, the subject, the text and the HTML out.
// No greeting and no account link: the sign-in is asked for with an email address and the route never knows a name.
import { SIGN_OFF } from "./format"
import { button, compose, fallbackLink, small } from "./layout"
import type { RenderedEmail } from "./types"

export interface SignInEmailInput {
  url: string
  /** the site's host, shown so people can see where the link goes */
  host: string
}

export type SignInEmail = RenderedEmail

const WHY = "You are getting this because someone asked to sign in to Trailhead with this email address."

export function signInEmail({ url, host }: SignInEmailInput): SignInEmail {
  const out = compose({
    origin: new URL(url).origin,
    preheader: "Your sign-in link works once and for ten minutes.",
    title: "Sign in to Trailhead",
    lead: `Use this link to sign in to Trailhead at ${host}.`,
    parts: [button(url, "Sign in"), small("The link works one time and expires in 10 minutes. If you didn't ask for it, ignore this email. Your account stays as it is."), fallbackLink(url)],
    why: WHY,
    signOff: SIGN_OFF,
  })
  return { subject: "Your Trailhead sign-in link", ...out }
}
