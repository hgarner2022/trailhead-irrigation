"use client"

import { useState } from "react"
import { WalkGuide } from "./WalkGuide"
import { phoneSrc, type Device } from "./walk-persist"
import type { Who } from "./walk-guide"

// The Phone view of the admin walk: the same walk loaded again in a 375 px frame, so every screen answers to a real phone width. It starts where the desktop walk
// was (walk-persist.ts) and, on switching back to Desktop, the desktop picks up where the phone got to. The guide above it is the same one, so who you are and the steps stay one list.

export function WalkPhone({ who, step, onWho, onStep, onDevice }: { who: Who; step: string | null; onWho: (w: Who) => void; onStep: (key: string) => void; onDevice: (d: Device) => void }) {
  const [src] = useState(() => phoneSrc(window.location.href))
  return (
    <div data-slot="walkthrough" data-route="phone" className="mx-auto max-w-3xl px-4 py-4">
      <WalkGuide who={who} step={step} onWho={onWho} onStep={onStep} device="phone" onDevice={onDevice} />
      {src && <iframe key={`${who}-${step}`} title="Phone view" src={src} className="mx-auto block h-[812px] w-[375px] max-w-full rounded-[28px] border-4 border-navy bg-background shadow-lg" />}
    </div>
  )
}
