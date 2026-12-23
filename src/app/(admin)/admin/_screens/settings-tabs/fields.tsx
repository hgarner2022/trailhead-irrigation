"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/blocks/ConfirmDialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { Actor, SettingsState } from "../settings-model"

/** A 16px box (a checkbox) gets a 44px hit area below `md` without growing: an invisible pseudo-element around it. */
export const TAP_TARGET = "relative after:absolute after:-inset-3.5 md:after:hidden"

/** What a tab calls to change the settings: a reducer and its arguments are applied and logged by the screen. */
export type Apply = (change: (state: SettingsState, actor: Actor) => SettingsState) => void

export interface CommitInputProps {
  value: string | number
  label: string
  onCommit: (raw: string) => void
  type?: "text" | "number"
  min?: number
  max?: number
  className?: string
  describedBy?: string
  /** a FormRow puts its id and description on its one child */
  id?: string
  "aria-describedby"?: string
}

/**
 * An input that changes the settings when the person leaves it or presses
 * Enter, not on every keystroke, so the change log gets one line per edit.
 *
 * Revert on invalid: a blank value, or a number that is not a whole number
 * inside min and max, snaps back to what it was without calling `onCommit`.
 * A value the reducer then refuses (a window that would close before it
 * opens, say) comes back the same way: after every commit the draft is set
 * back to the `value` prop, and when the prop did change the draft follows it
 * in the same render. The field keeps focus throughout; it is never remounted.
 */
export function CommitInput({ value, label, onCommit, type = "text", min, max, className, describedBy, id, "aria-describedby": described }: CommitInputProps) {
  const [draft, setDraft] = useState(String(value))
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(String(value))
  }
  const commit = () => {
    const raw = draft.trim()
    const n = Number(raw)
    const bad = raw === "" || (type === "number" && (!Number.isInteger(n) || (min !== undefined && n < min) || (max !== undefined && n > max)))
    if (!bad && raw !== String(value)) onCommit(raw)
    setDraft(String(value))
  }
  return (
    <Input
      id={id}
      aria-label={label}
      aria-describedby={describedBy ?? described}
      type={type}
      min={min}
      max={max}
      inputMode={type === "number" ? "numeric" : undefined}
      value={draft}
      className={className}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit()
      }}
    />
  )
}

/**
 * An input for a value that is never shown again (a private link): what is typed is masked, a saved one shows as dots with Remove beside it, and it commits like `CommitInput`,
 * except that the field empties afterwards because there is nothing to show.
 */
export function SecretInput({ saved, label, onCommit, id, "aria-describedby": described }: { saved: boolean; label: string; onCommit: (raw: string) => void; id?: string; "aria-describedby"?: string }) {
  const [draft, setDraft] = useState("")
  const commit = () => {
    if (draft.trim()) onCommit(draft)
    setDraft("")
  }
  return (
    <div className="flex w-full items-center gap-2">
      <div className="min-w-0 flex-1">
        <Input
          id={id}
          aria-label={label}
          aria-describedby={described}
          type="password"
          autoComplete="new-password"
          spellCheck={false}
          placeholder={saved ? "••••••••••••" : undefined}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit()
          }}
        />
      </div>
      {saved && (
        <Button type="button" variant="ghost" size="adaptive-sm" aria-label={`Remove ${label}`} onClick={() => onCommit("")}>
          Remove
        </Button>
      )}
    </div>
  )
}

/**
 * A textarea that commits like `CommitInput`, on leaving it. Unlike it, a blank text is a real edit (it clears the
 * field), so the reducer decides what a blank means; a text the reducer refuses comes back the same way, because
 * the draft is set back to `value` after every commit.
 */
export function CommitTextarea({ value, label, onCommit, rows = 4, id, "aria-describedby": described }: { value: string; label: string; onCommit: (raw: string) => void; rows?: number; id?: string; "aria-describedby"?: string }) {
  const [draft, setDraft] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setDraft(value)
  }
  return (
    <Textarea
      id={id}
      aria-label={label}
      aria-describedby={described}
      rows={rows}
      value={draft}
      className="min-h-20"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft.trim() !== value.trim()) onCommit(draft)
        setDraft(value)
      }}
    />
  )
}

export interface ConfirmButtonProps {
  label: string
  title: string
  description: string
  confirm: string
  onConfirm: () => void
}

/** A ghost button that asks before it acts: the one ConfirmDialog, the consequence in words, "Keep it" beside the confirm. */
export function ConfirmButton({ label, title, description, confirm, onConfirm }: ConfirmButtonProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="adaptive-sm" aria-label={label} onClick={() => setOpen(true)}>
        {label.split(" ")[0]}
      </Button>
      <ConfirmDialog
        title={title}
        message={description}
        confirmLabel={confirm}
        destructive
        open={open}
        onOpenChange={setOpen}
        onConfirm={async () => {
          onConfirm()
          return { ok: true }
        }}
      />
    </>
  )
}
