"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

// The ONE on/off switch (Dec 28 2026: the account's marketing switch and the admin's consent switches were two hand-made buttons of different sizes). A 44 by 24 track in a 44px
// target, the brand's dark orange when on. It is a button with `role="switch"`: give it `aria-label`, or an `id` a `<label htmlFor>` names.
export interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange" | "role" | "type"> {
  checked: boolean
  onCheckedChange: (next: boolean) => void
}

function Switch({ checked, onCheckedChange, className, onClick, ...props }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      data-slot="switch"
      aria-checked={checked}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) onCheckedChange(!checked)
      }}
      className={cn("group inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50", className)}
      {...props}
    >
      <span className={cn("flex h-6 w-11 items-center rounded-full border px-0.5 transition-colors motion-reduce:transition-none", checked ? "border-primary-dark bg-primary-dark" : "border-input bg-stone")}>
        <span className={cn("size-5 rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none", checked ? "translate-x-5" : "translate-x-0")} />
      </span>
    </button>
  )
}

export { Switch }
