import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import { FIELD_COLUMN, FIELD_PRIMARY } from "./field-kit"

// The one full-screen block the app can show: this build is too old for the server. One icon, one sentence, one button to the update (TestFlight, later the Custom App). Nothing else on the screen works, so nothing else is on it.

export function UpdateRequired({ onUpdate }: { onUpdate?: () => void }) {
  return (
    <main data-slot="update-required" className="flex min-h-dvh flex-col justify-center bg-cream py-10">
      <div className={`${FIELD_COLUMN} flex flex-col items-start gap-4`}>
        <Download className="size-10 text-navy" aria-hidden />
        <h1 className="type-field-title text-navy">Update the app</h1>
        <p className="type-field-body">This version is too old to open your day.</p>
        <Button size="field-primary" className={`w-full ${FIELD_PRIMARY}`} onClick={onUpdate}>
          Update
        </Button>
      </div>
    </main>
  )
}
