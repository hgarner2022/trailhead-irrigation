import "server-only"
import NextAuth, { type DefaultSession } from "next-auth"
import { headers } from "next/headers"
import Resend from "next-auth/providers/resend"
import { clientIpFrom } from "@/app/(checkout)/season-pass/checkout/client-ip"
import { db } from "@/db"
import { authAdapter } from "@/lib/auth/adapter"
import { makeSendVerificationRequest } from "@/lib/auth/send"
import { mayCompleteSignIn, personPrincipal } from "@/lib/auth/session"
import { signInLinkAllowed } from "@/lib/auth/sign-in-limit"
import type { PersonPrincipal } from "@/lib/auth/types"
import { readAuthEnv, readOptionalEnv } from "@/lib/env"

declare module "next-auth" {
  interface Session {
    principal?: PersonPrincipal
    user: DefaultSession["user"]
  }
}
declare module "@auth/core/jwt" {
  interface JWT {
    principal?: PersonPrincipal
  }
}

const SENT_PAGE = "/account/sign-in/sent"

/** The client address asking for a sign-in link, for its brake; undefined where the request's headers cannot be read. */
async function askerAddress(): Promise<string | undefined> {
  try {
    return clientIpFrom(await headers())
  } catch {
    return undefined
  }
}

/**
 * One Auth.js instance for both kinds of person. The config is a function, so
 * it runs per request and nothing reads the environment or the database at
 * import. JWT sessions: the proxy reads the cookie without a database hop.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const { AUTH_SECRET } = readAuthEnv()
  return {
    secret: AUTH_SECRET,
    trustHost: true,
    adapter: authAdapter(db),
    session: { strategy: "jwt" },
    pages: { signIn: "/account/sign-in", verifyRequest: SENT_PAGE, error: "/account/sign-in" },
    providers: [
      Resend({
        // The send goes through sendEmailNow with the shared RESEND_API_KEY, so this key is never used by Auth.js itself.
        apiKey: readOptionalEnv("RESEND_API_KEY") ?? "unused",
        from: "Trailhead <contact@trailheadirrigation.com>",
        maxAge: 600,
        sendVerificationRequest: makeSendVerificationRequest(),
      }),
    ],
    callbacks: {
      async signIn({ user, email }) {
        if (!(await mayCompleteSignIn(db(), user.email))) return "/account/sign-in?error=AccessDenied"
        // Asking for a link (not using one): past the cap nothing is sent and no token is made, and the visitor lands on the same "sent" page as when one went out.
        if (email?.verificationRequest && user.email && !(await signInLinkAllowed(db(), user.email, await askerAddress(), new Date()))) return SENT_PAGE
        return true
      },
      async jwt({ token, user }) {
        if (user?.email && user.id) {
          const principal = await personPrincipal(db(), user.id, user.email)
          if (principal) token.principal = principal
          else delete token.principal
        }
        return token
      },
      async session({ session, token }) {
        if (token.principal) session.principal = token.principal
        return session
      },
    },
  }
})
