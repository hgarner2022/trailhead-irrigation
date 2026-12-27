"use client"

import { useRef, useState, type FocusEvent } from "react"
import { AddressSearch } from "@/components/blocks/AddressSearch"
import { Button } from "@/components/ui/button"
import { typedPlace, type PlaceProvider, type PlaceSuggestion } from "@/lib/places"

// A person's start point (Settings, People): the address type-ahead the booking form and the checkout use, in the admin's density. A start point may be
// anywhere (a home outside the six towns, a shop), so nothing is refused for its town. The typed-address fallback is the box itself: when the
// type-ahead finds nothing (or the site has no Places key), what was typed is kept when the box is left, and the lookup after Save reads it as written.

const savedPlace = (address: string): PlaceSuggestion | null => (address ? typedPlace(address, "") : null)
const placeLine = (p: PlaceSuggestion) => (p.zip ? `${p.line1}, ${p.town}, ${p.state} ${p.zip}` : [p.line1, p.town, p.state].filter(Boolean).join(", "))

export interface StartPointFieldProps {
  name: string
  value: string
  provider: PlaceProvider
  onCommit: (address: string) => void
}

export function StartPointField({ name, value, provider, onCommit }: StartPointFieldProps) {
  const [text, setText] = useState(value)
  // a saved address counts as chosen, so the list does not open over it until it is edited
  const [picked, setPicked] = useState<PlaceSuggestion | null>(() => savedPlace(value))
  const [seen, setSeen] = useState(value)
  // the saved value changed underneath (a discard, or this box's own commit coming back): the box follows it
  if (value !== seen) {
    setSeen(value)
    if (value !== text) {
      setText(value)
      setPicked(savedPlace(value))
    }
  }
  const wrap = useRef<HTMLDivElement>(null)
  const commit = (address: string) => {
    if (address.trim() !== value) onCommit(address)
  }
  const pick = (place: PlaceSuggestion) => {
    const line = placeLine(place)
    setPicked(place)
    setText(line)
    commit(line)
  }
  // leaving the box keeps what was typed: the fallback when the type-ahead finds nothing
  const leave = (event: FocusEvent<HTMLDivElement>) => {
    if (wrap.current?.contains(event.relatedTarget as Node | null)) return
    if (!picked) commit(text)
  }
  return (
    <div ref={wrap} onBlur={leave} className="flex w-full max-w-md flex-col items-start gap-2">
      <AddressSearch
        label={`${name} start point`}
        placeholder="Start typing an address"
        value={text}
        picked={picked}
        provider={provider}
        onChange={(t) => {
          setText(t)
          setPicked(null)
        }}
        onPick={pick}
        className="w-full [&_input]:h-10"
      />
      {value && (
        <Button
          type="button"
          variant="ghost"
          className="min-h-(--control-touch) px-2 md:min-h-0"
          aria-label={`Clear ${name} start point`}
          onClick={() => {
            setText("")
            setPicked(null)
            onCommit("")
          }}
        >
          Clear
        </Button>
      )}
    </div>
  )
}
