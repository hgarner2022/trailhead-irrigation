"use client"

// The drawing on a service card (homepage tiles and city page cards): the booking form's ServiceIcon in a round tile. It draws itself once when it
// scrolls into view (a phone has no hover) and again when a mouse moves onto its card or the keyboard reaches it. Nothing loops; under
// prefers-reduced-motion the finished drawing is simply there (the `.svc-icon` rules in app/base.css).

import { useEffect, useRef, useState } from "react"
import { ServiceIcon, type ServiceIconName } from "@/components/ui/ServiceIcon"
import { cn } from "@/lib/utils"

const ICONS: Record<string, ServiceIconName> = {
  "/spring-turn-on": "spring-turn-on",
  "/sprinkler-tune-up": "inspection",
  "/sprinkler-repair": "repair",
  "/sprinkler-blowout": "fall-blowout",
  "/sprinkler-installation": "install",
  "/smart-controllers": "rachio-install",
  "/water-efficiency": "water-efficiency",
}

export function ServiceCardArt({ href, className }: { href: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [play, setPlay] = useState(0)

  useEffect(() => {
    const tile = ref.current
    if (!tile) return
    const replay = () => setPlay((n) => n + 1)
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        seen.disconnect()
        replay()
      },
      { threshold: 0.6 },
    )
    seen.observe(tile)
    const card = tile.closest("a")
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "mouse") replay()
    }
    card?.addEventListener("pointerenter", onPointer)
    card?.addEventListener("focus", replay)
    return () => {
      seen.disconnect()
      card?.removeEventListener("pointerenter", onPointer)
      card?.removeEventListener("focus", replay)
    }
  }, [])

  return (
    <span
      ref={ref}
      className={cn(
        "relative flex size-14 shrink-0 items-center justify-center rounded-full bg-stone",
        play === 0 && "[&_svg]:invisible motion-reduce:[&_svg]:visible",
        className,
      )}
    >
      {/* A new key draws it again. */}
      <ServiceIcon key={play} name={ICONS[href] ?? "drop"} />
    </span>
  )
}
