"use client"

import { useState } from "react"
import Image from "next/image"
import { FormRow } from "@/components/blocks/FormRow"
import { Notice } from "@/components/blocks/Notice"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { FIELD_COLUMN, FIELD_PRIMARY } from "./field-kit"

// Sign in to the app: no password (the plan, section 4). Step one is the work email and one button; step two says where the link went and also takes the six-digit code from the same email, because a link
// opened on another device does not sign this phone in. The badge, the title in the display face, nothing else: no marketing, no tour. `denied` is the admin sign-in's own sentence.

export type SignInStep = "email" | "code" | "denied" | "failed"

export interface AppSignInProps {
  step?: SignInStep
  email?: string
  onSend?: (email: string) => void
  onCode?: (code: string) => void
  onResend?: () => void
  onDifferent?: () => void
  className?: string
}

export function AppSignIn({ step = "email", email: initial = "", onSend, onCode, onResend, onDifferent, className }: AppSignInProps) {
  const [email, setEmail] = useState(initial)
  const [code, setCode] = useState("")
  const sent = step === "code"
  const error = step === "denied" ? "That email is not on the admin list. Ask Hannah or Ryan to add it." : step === "failed" ? "We couldn't send the link. Try again in a minute." : null
  return (
    <main data-slot="app-sign-in" data-step={step} className={cn("flex min-h-dvh flex-col justify-center bg-cream py-10", className)}>
      <div className={cn(FIELD_COLUMN, "flex flex-col gap-6")}>
        <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={114} height={80} className="h-20 w-auto self-start" />
        {sent ? (
          <>
            <div className="flex flex-col gap-2" role="status">
              <h1 className="type-field-title text-navy">Check your email</h1>
              <p className="type-field-body">We sent a link to {email || "your email"}. Tap it on this phone, or enter the code from the email.</p>
            </div>
            <FormRow label="Code">
              <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="h-14 tracking-widest type-field-figure md:type-field-figure" />
            </FormRow>
            <Button size="field-primary" className={`w-full ${FIELD_PRIMARY}`} disabled={code.length !== 6} onClick={() => onCode?.(code)}>
              Sign in
            </Button>
            <div className="grid grid-cols-2 gap-3">
              <Button size="field" variant="outline" onClick={onResend}>
                Send it again
              </Button>
              <Button size="field" variant="outline" onClick={onDifferent}>
                Different email
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="type-field-title text-navy">Sign in</h1>
              <p className="type-field-body">Enter your work email and we&apos;ll send you a link.</p>
            </div>
            {error && (
              <Notice tone="error" role="alert" className="type-field-body">
                {error}
              </Notice>
            )}
            <FormRow label="Work email">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" className="h-14 type-field-body md:type-field-body" />
            </FormRow>
            <Button size="field-primary" className={`w-full ${FIELD_PRIMARY}`} disabled={!email.includes("@")} onClick={() => onSend?.(email)}>
              Send link
            </Button>
          </>
        )}
      </div>
    </main>
  )
}
