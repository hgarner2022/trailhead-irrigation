"use client"

import { useState, type ReactNode } from "react"
import { ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Stack } from "@/components/ui/grid"
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

// One dropdown that switches between a customer's homes (Hannah, Dec 30 2026: "Drop down a caret. It can switch to different properties."): the street with a caret, and under it only the chosen
// home's content, never two homes stacked down the page. With one home there is no switcher and the content stands alone. The Season Pass is the first to use it: one pass per home, on the
// customer's Season Pass page, their Home and the office's customer page. The panels may be server-rendered; this only picks which one is on screen.

export interface HomeSwitcherProps {
  homes: readonly { id: string; /** "480 Briggs St, Erie" */ street: string; panel: ReactNode }[]
}

export function HomeSwitcher({ homes }: HomeSwitcherProps) {
  const [picked, setPicked] = useState<string>()
  // a home that is gone after a change (its pass was canceled) falls back to the first
  const shown = homes.find((h) => h.id === picked) ?? homes[0]
  if (!shown) return null
  if (homes.length === 1) return <>{shown.panel}</>
  return (
    <Stack data-slot="home-switcher" gap="snug">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="w-full justify-between">
            <span className="truncate">{shown.street}</span>
            <ChevronDown aria-hidden className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-(--radix-dropdown-menu-trigger-width)">
          <DropdownMenuRadioGroup value={shown.id} onValueChange={setPicked}>
            {homes.map((h) => (
              <DropdownMenuRadioItem key={h.id} value={h.id} className="min-h-(--control-touch) cursor-pointer type-ui-body">
                {h.street}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {/* keyed by the home, so an open form or a saved message never carries over to the other */}
      <div key={shown.id} data-slot="home-panel">
        {shown.panel}
      </div>
    </Stack>
  )
}
