"use client"

import { Button } from "@/components/ui/button"
import { TextLink } from "@/components/blocks/TextLink"
import { cn } from "@/lib/utils"
import { nameOfRoute } from "./data"
import { routeTitle, type Route } from "./routes"

/** "Prototype · Jobs › Andrea Dalton › INV-2026-0042" with Start over: the same quiet strip the flow uses. */
export function Strip({ stack, onJump, onStartOver, owner }: { stack: Route[]; onJump: (index: number) => void; onStartOver: () => void; owner: string }) {
  const nameOf = (r: Route) => (r.screen === "receipt" ? `${owner}'s receipt` : nameOfRoute(r))
  return (
    <nav aria-label="Prototype" data-slot="walkthrough-strip" className="mb-4 flex items-center gap-x-2 gap-y-1 rounded-lg md:flex-wrap border border-border bg-card px-4 py-2 text-sm shadow-sm">
      <span className="font-semibold text-navy max-md:sr-only">Prototype</span>
      <ol className="flex min-w-0 flex-1 items-center gap-x-1.5 text-muted-foreground max-md:overflow-hidden md:flex-wrap">
        {stack.map((route, i) => {
          const last = i === stack.length - 1
          const name = routeTitle(route, nameOf)
          return (
            <li key={`${i}-${name}`} className={cn("flex items-center gap-1.5", last ? "min-w-0 max-md:flex-1" : "max-md:hidden")}>
              <span aria-hidden className="max-md:hidden">{i === 0 ? "·" : "›"}</span>
              {last ? (
                <span aria-current="page" className="truncate font-medium text-foreground">{name}</span>
              ) : (
                <TextLink onClick={() => onJump(i)} className="md:min-h-8">
                  {name}
                </TextLink>
              )}
            </li>
          )
        })}
      </ol>
      <Button size="touch" type="button" variant="outline" onClick={onStartOver}>Start over</Button>
    </nav>
  )
}
