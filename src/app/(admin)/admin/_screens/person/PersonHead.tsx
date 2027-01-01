"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { PersonAvatar } from "@/components/blocks/PersonAvatar"
import { SectionCard } from "@/components/blocks/SectionCard"
import { useToast } from "@/components/blocks/Toast"
import { PHOTO_ACCEPT } from "@/lib/photos/rules"
import { setPersonPhotoFlow } from "@/lib/photos/upload"
import type { PersonPhotoActions } from "../action-types"

// The top of a person's page (docs/plans/2027-01-01-profile-and-company-settings-research.md): who they are, as Jobber opens a team member's page. Their picture
// (`PersonAvatar`: the photo, else their initials), their name and the role line Settings, People shows. The photo acts at once, as photos do: Add photo
// (then Replace) picks a file, which goes straight to the private store, and Remove takes it away. Staff only: a customer never sees it. Without `actions`
// (a person not saved yet, or a host with none) there are no buttons. Needs a ToastProvider above.

export interface PersonHeadProps {
  personId: string
  name: string
  /** "Admin, takes visits" */
  line: string
  photo?: string | null
  /** their place on the Schedule, for the colour of their initials; navy for a person who takes no visits */
  colour?: number
  actions?: PersonPhotoActions
}

export function PersonHead({ personId, name, line, photo, colour, actions }: PersonHeadProps) {
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = async (file: File | undefined) => {
    if (!file || !actions) return
    setBusy(true)
    const out = await setPersonPhotoFlow(file, personId, actions.set, actions.send)
    setBusy(false)
    toast(out.ok ? (photo ? "Photo replaced" : "Photo added") : out.message)
  }
  const remove = async () => {
    if (!actions) return
    setBusy(true)
    const out = await actions.remove(personId)
    setBusy(false)
    toast(out.ok ? "Photo removed" : out.message)
  }
  return (
    <SectionCard>
      <div data-slot="person-head" className="flex flex-wrap items-center gap-4">
        <PersonAvatar size="lg" name={name} photo={photo} colour={colour} />
        <div className="min-w-40 flex-1">
          <p className="type-admin-card text-navy">{name}</p>
          <p className="type-admin-meta text-muted-foreground">{line}</p>
        </div>
        {actions && (
          <div className="flex flex-wrap gap-2">
            <input ref={input} type="file" accept={PHOTO_ACCEPT} className="sr-only" tabIndex={-1} aria-label={`Photo of ${name}`} onChange={(e) => (void pick(e.target.files?.[0]), (e.target.value = ""))} />
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? "Uploading" : photo ? "Replace" : "Add photo"}
            </Button>
            {photo && (
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={remove}>
                Remove
              </Button>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  )
}
