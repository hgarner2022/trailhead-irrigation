import { Button } from "@/components/ui/button"
import { WAYS, type Way } from "./receipt-data"
import { ReceiptSet } from "./ReceiptViews"

/** The receipt step: the text, the email and the page for one payment, and the chips that switch how it was paid. */
export function ReceiptsStep({ way, onWay, photos }: { way: Way; onWay: (w: Way) => void; photos?: number }) {
  const choice = WAYS.find((w) => w.way === way)!
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6">
      <h1 className="font-display text-3xl font-semibold text-navy">Your receipt</h1>
      <p className="mt-1 text-base text-muted-foreground">You get a text, an email and a receipt page for one payment. Pick how it was paid to read each wording.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="How it was paid">
        {WAYS.map((w) => (
          <Button key={w.way} type="button" size="touch-sm" variant={w.way === way ? "default" : "outline"} aria-pressed={w.way === way} onClick={() => onWay(w.way)}>{w.label}</Button>
        ))}
      </div>
      <ReceiptSet key={`${way}-${photos}`} way={way} reference={choice.ref} photos={photos} />
    </div>
  )
}
