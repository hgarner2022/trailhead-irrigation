"use client"

import { useCompany } from "./company-context"
import { callAtLine } from "@/lib/settings/company"
import Image from "next/image"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { maskEmail } from "@/lib/auth/mask-email"
import { cn } from "@/lib/utils"
import { TextLink } from "./TextLink"

// The sign-in card for /admin/sign-in and /account/sign-in (docs/DESIGN.md,
// app surfaces): the badge, the title in the display face, one email field,
// one button and an error line. No marketing furniture, nothing from
// src/components/sections. `sent` swaps the form for the "check your email"
// note; `denied` keeps the form and says why. The page passes the server action. A client component only
// so that the browser's own refusal of an empty or half-typed address ("Please fill out this field.") is written under the field, where a
// screen reader and a screenshot find it, instead of in the browser's bubble.

export type SignInAudience = "admin" | "customer"
export type SignInState = "form" | "sent" | "denied" | "failed" | "expired"

export interface SignInCardProps {
  audience: SignInAudience
  state?: SignInState
  /** prefilled in the field, and named in the sent note */
  email?: string
  /** the server action behind the button; without one the form does not submit */
  action?: (formData: FormData) => void | Promise<void>
  /** where "Use a different email" goes in the sent state */
  retryHref?: string
  /** the server action behind "Send it again" in the sent state; without one, or without an address, the button is not shown */
  resendAction?: (formData: FormData) => void | Promise<void>
  className?: string
}

const FAILED = "We couldn't send the link. Try again in a minute."
const EXPIRED = "That sign-in link has expired or was already used. Enter your email for a new one."

const COPY = {
  admin: {
    title: "Sign in to admin",
    lead: "Enter your work email and we'll send you a link.",
    denied: "That email is not on the admin list. Ask Hannah or Ryan to add it.",
  },
  customer: {
    title: "Sign in to your account",
    lead: "Enter the email we have for you and we'll send you a link.",
    // the company's first name and phone (Settings, Company settings) are put in where the card is drawn
    denied: "We don't have that email.",
  },
} as const

export function SignInCard({ audience, state = "form", email = "", action, retryHref, resendAction, className }: SignInCardProps) {
  const company = useCompany()
  const copy = audience === "customer" ? { ...COPY.customer, denied: `${COPY.customer.denied} ${callAtLine(company)}` } : COPY[audience]
  const [problem, setProblem] = useState<string | null>(null)
  const sent = state === "sent"
  const error = problem ?? (state === "denied" ? copy.denied : state === "failed" ? FAILED : state === "expired" ? EXPIRED : null)
  return (
    <main className={cn("flex min-h-dvh items-center justify-center px-4 py-10", className)}>
      <Card data-slot="sign-in-card" data-audience={audience} data-state={state} className="w-full max-w-sm">
        <CardContent className="flex flex-col gap-6 p-6 sm:p-8">
          <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={114} height={80} className="h-20 w-auto self-start" />
          {sent ? (
            <div className="flex flex-col gap-3" role="status">
              <h1 className="type-title text-navy">Check your email</h1>
              <p className="type-ui-small text-foreground">
                We sent a sign-in link to {email ? <strong data-slot="sent-to" className="break-all font-semibold">{maskEmail(email)}</strong> : "your email"}.
              </p>
              <p className="type-ui-small text-muted-foreground">If you don&apos;t see it in a minute, look in your spam folder.</p>
              <p className="type-ui-small text-muted-foreground">The link works one time and expires in 10 minutes.</p>
              {email && resendAction && (
                <form action={resendAction}>
                  <input type="hidden" name="email" value={email} />
                  <Button type="submit" variant="outline" size="lg" className="w-full">
                    Send it again
                  </Button>
                </form>
              )}
              {retryHref && (
                <TextLink href={retryHref} native weight="medium" className="type-ui-small">
                  Use a different email
                </TextLink>
              )}
            </div>
          ) : (
            <form action={action} onSubmit={action ? undefined : (e) => e.preventDefault()} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <h1 className="type-title text-navy">{copy.title}</h1>
                <p className="type-ui-small text-muted-foreground">{copy.lead}</p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="sign-in-email">Email</Label>
                <Input
                  id="sign-in-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  defaultValue={email}
                  onInvalid={(e) => {
                    e.preventDefault()
                    setProblem(e.currentTarget.validationMessage)
                  }}
                  onChange={() => setProblem(null)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "sign-in-error" : undefined}
                />
                {error && (
                  <p id="sign-in-error" role="alert" data-slot="sign-in-error" className="type-ui-small text-destructive">
                    {error}
                  </p>
                )}
              </div>
              <Button type="submit" size="lg" className="w-full">
                Email me a link
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
