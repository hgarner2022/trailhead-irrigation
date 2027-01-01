"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { initialsOf } from "@/lib/admin/people"
import { cn } from "@/lib/utils"
import { personClass } from "./day-map-helpers"

// The ONE picture of a person on the team (docs/plans/2027-01-01-profile-and-company-settings-research.md): their photo, else the initials of their name
// in a circle, as Jobber does. The circle is navy, or the person's own Schedule colour when `colour` gives their place on the Schedule (`personClass`, the
// colour list the Schedule and the map share), or the rail's orange in the navy rail. Staff only (Hannah, Jan 1 2027): a customer never sees it.
// Decorative beside a written name (the default); give `labelled` where the picture stands alone.

export interface PersonAvatarProps {
  name: string
  /** the stored initials; read from the name when left out */
  initials?: string
  /** the photo's address; initials when there is none or it does not load */
  photo?: string | null
  /** the person's place on the Schedule, for their colour; "rail" inside the navy rail; navy when left out */
  colour?: number | "rail"
  size?: "sm" | "default" | "lg"
  /** the picture stands alone, so it says the name */
  labelled?: boolean
  className?: string
}

export function PersonAvatar({ name, initials, photo, colour, size = "default", labelled = false, className }: PersonAvatarProps) {
  const own = colour === undefined || colour === "rail" ? null : personClass(colour)
  // white initials need 4.5:1: the first person's orange is drawn a step darker, as the primary button is
  const fill = colour === "rail" ? "bg-sidebar-primary" : own === null ? "bg-navy" : own === "bg-primary" ? "bg-primary-dark" : own
  return (
    <Avatar data-slot="person-avatar" size={size} className={className} aria-hidden={labelled ? undefined : true} role={labelled ? "img" : undefined} aria-label={labelled ? name : undefined}>
      {photo && <AvatarImage src={photo} alt="" />}
      <AvatarFallback className={cn(fill)}>{initials || initialsOf(name)}</AvatarFallback>
    </Avatar>
  )
}
