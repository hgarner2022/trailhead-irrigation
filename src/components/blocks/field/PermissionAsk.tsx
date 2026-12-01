import { Bell, Camera, CreditCard, MapPin, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { FIELD_PRIMARY } from "./field-kit"

// A permission, asked in context (HIG: ask when the person is about to use the thing, with one sentence of why; never at launch). Notifications on the first visit assigned, location on the first On my way
// or Directions, the camera on the first Add photo, Tap to Pay only when it is built. The system's own prompt follows "Allow"; "Not now" asks nothing and the feature works without (Directions opens the maps
// app; photos use the library). One icon, one title, one line, two 56 px buttons.

export type Permission = "notifications" | "location" | "camera" | "tap-to-pay"

const ICON: Record<Permission, LucideIcon> = { notifications: Bell, location: MapPin, camera: Camera, "tap-to-pay": CreditCard }

export interface PermissionAskProps {
  kind: Permission
  title: string
  line: string
  onAllow?: () => void
  onLater?: () => void
  className?: string
}

export function PermissionAsk({ kind, title, line, onAllow, onLater, className }: PermissionAskProps) {
  const Icon = ICON[kind]
  return (
    <section aria-labelledby={`perm-${kind}`} data-slot="field-permission" data-kind={kind} className={cn("flex flex-col gap-4 rounded-lg border border-border bg-card p-5", className)}>
      <Icon className="size-8 text-navy" aria-hidden />
      <div className="flex flex-col gap-1">
        <h2 id={`perm-${kind}`} className="type-field-stop text-navy">
          {title}
        </h2>
        <p className="type-field-body text-foreground">{line}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button size="field" variant="outline" onClick={onLater}>
          Not now
        </Button>
        <Button size="field" className={FIELD_PRIMARY} onClick={onAllow}>
          Allow
        </Button>
      </div>
    </section>
  )
}
