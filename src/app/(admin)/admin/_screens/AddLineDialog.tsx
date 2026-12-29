"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { FormRow } from "@/components/blocks/FormRow"
import { TextLink } from "@/components/blocks/TextLink"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Grid } from "@/components/ui/grid"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { money } from "@/lib/admin/format"
import { findSaved, savedPriceWords, type SavedItem } from "./saved-items"

// Add a line, the one place (docs/plans/2026-12-29-quote-line-items-research.md, after Jobber's and Housecall Pro's line item box): type a name, pick a saved item and its name, description and price are
// filled in, or keep what was typed as a line of its own. Everything filled in can be changed for this quote only. Edit opens the same dialog on a line, and "Change" beside the name goes back to the list, so
// swapping the service is the same step as choosing it. A quote's lines and a job's use this one dialog. Pure props: nothing is saved to the list from here.

type Outcome = { ok: true } | { ok: false; message: string }
export type LineDraft = {
  name: string
  description: string
  amount: number
  quantity: number
  /** where the name came from this time: the saved item picked, null for one typed by hand, left out when an edited line kept its own */
  item?: SavedItem | null
}

export interface AddLineDialogProps {
  items: readonly SavedItem[]
  /** the line being edited; left out for a new one */
  line?: { name: string; description?: string; amount: number; quantity?: number }
  onClose: () => void
  onSave: (line: LineDraft) => void | Outcome | Promise<void | Outcome>
  /** takes the line away; what it answers is shown in the dialog when it is refused */
  onRemove?: () => void | Outcome | Promise<void | Outcome>
  removeLabel?: string
  /** false on a sold job's line, whose visit is already the service it was sold as: its words, price and quantity change, the item does not */
  canChange?: boolean
}

const GROUPS = ["Services", "Products"] as const
const whole = (s: string) => /^\d+$/.test(s.trim())

export function AddLineDialog({ items, line, onClose, onSave, onRemove, removeLabel = "Remove this line", canChange = true }: AddLineDialogProps) {
  // the name once it is settled (picked or kept as typed); null while the list is open
  const [name, setName] = useState<string | null>(line?.name ?? null)
  const [picked, setPicked] = useState<SavedItem | null | undefined>(line ? undefined : null)
  const [problem, setProblem] = useState("")
  const [removing, setRemoving] = useState(false)
  const [query, setQuery] = useState("")
  const [description, setDescription] = useState(line?.description ?? "")
  const [price, setPrice] = useState(line?.amount ? String(line.amount) : "")
  const [quantity, setQuantity] = useState(String(line?.quantity ?? 1))
  const typed = query.trim()
  const found = findSaved(items, query)
  const exact = found.some((i) => i.name.toLowerCase() === typed.toLowerCase())
  const badPrice = price.trim() !== "" && !whole(price)
  const badCount = !whole(quantity) || Number(quantity) < 1
  const amount = badPrice ? 0 : Number(price || 0)
  const count = badCount ? 1 : Number(quantity)

  const pick = (i: SavedItem) => {
    setPicked(i)
    setName(i.name)
    setDescription(i.description ?? "")
    setPrice(i.price ? String(i.price) : "")
  }
  const keep = () => {
    setPicked(null)
    setName(typed)
    // swapping a line for one typed by hand starts it clean, as picking does; a new line has nothing to clear
    setDescription("")
    setPrice("")
  }

  const remove = async () => {
    setRemoving(true)
    const out = await onRemove!()
    setRemoving(false)
    if (out && !out.ok) setProblem(out.message)
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={line ? "Edit line" : "Add a line"}
      confirmLabel={line ? "Save" : "Add a line"}
      confirmDisabled={!name?.trim() || badPrice || badCount}
      size="md"
      // while the list is open the row is the choice, so there is no second button that cannot be pressed
      renderConfirm={name === null ? () => null : undefined}
      slot="add-line-dialog"
      onConfirm={async () => (await onSave({ name: name!.trim(), description: description.trim(), amount, quantity: count, ...(picked !== undefined ? { item: picked } : {}) })) ?? { ok: true }}
    >
      {name === null ? (
        <Command label="Find an item" shouldFilter={false} className="h-auto border border-border">
          <CommandInput autoFocus value={query} onValueChange={setQuery} placeholder="Find an item or type your own" />
          <CommandList className="max-h-72">
            {GROUPS.map((g) => {
              const rows = found.filter((i) => i.group === g)
              return rows.length === 0 ? null : (
                <CommandGroup key={g} heading={g}>
                  {rows.map((i) => (
                    <CommandItem key={i.key} value={i.key} onSelect={() => pick(i)} className="min-h-(--control-touch) justify-between gap-4">
                      <span className="min-w-0 font-medium">{i.name}</span>
                      <span className="shrink-0 text-right tabular-nums text-muted-foreground">{i.priceWords?.endsWith("an hour") ? i.priceWords : i.price !== undefined ? money(i.price) : ""}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )
            })}
            {typed && !exact && (
              <CommandGroup>
                <CommandItem value="typed-line" onSelect={keep} className="min-h-(--control-touch)">
                  <Plus aria-hidden />
                  <span className="min-w-0 font-medium">{`Add "${typed}"`}</span>
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      ) : (
        <div className="flex flex-col gap-4 type-ui-small">
          <div className="flex items-end gap-3">
            <FormRow label="Name" className="flex-1">
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
            </FormRow>
            {canChange && (
              <TextLink onClick={() => (setQuery(""), setName(null))} aria-label="Change the item" className="flex h-(--control) items-center max-md:h-(--control-touch)">
                Change
              </TextLink>
            )}
          </div>
          <Grid cols={{ base: 2 }} gap="snug" align="stretch">
            <FormRow label="Price each" error={badPrice ? "Use whole dollars." : ""} hint={picked && savedPriceWords(picked) !== (picked.price !== undefined ? money(picked.price) : "") ? savedPriceWords(picked) : undefined}>
              <Input inputMode="numeric" autoComplete="off" value={price} placeholder="$0" onChange={(e) => setPrice(e.target.value)} />
            </FormRow>
            <FormRow label="Quantity" error={badCount ? "Use a whole number, 1 or more." : ""}>
              <Input inputMode="numeric" autoComplete="off" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </FormRow>
          </Grid>
          <FormRow label="Description" hint="Optional.">
            <Textarea value={description} rows={3} onChange={(e) => setDescription(e.target.value)} />
          </FormRow>
          <p className="flex items-baseline justify-between border-t border-border pt-3 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{money(amount * count)}</span>
          </p>
          {onRemove && (
            <TextLink tone="destructive" onClick={() => !removing && void remove()} className="self-start">
              {removeLabel}
            </TextLink>
          )}
          <p role="alert" className="type-ui-small text-destructive empty:hidden">
            {problem}
          </p>
        </div>
      )}
    </ConfirmDialog>
  )
}
