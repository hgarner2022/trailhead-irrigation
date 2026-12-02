"use client"

import { useEffect } from "react"

// The phone app is one step larger than the desktop everywhere (decided Dec 2 2026): body 17, quiet 15, nothing under 13. The sizes are the admin's own type variables, raised on the page while a field screen is mounted
// (see `[data-field-type]` in base.css), so the office pages opened inside the app and the sheets above it read the same size. Only below 768 px; the laptop keeps the admin's sizes.
export function useFieldType(): void {
  useEffect(() => {
    const root = document.documentElement
    root.dataset.fieldType = "on"
    return () => {
      delete root.dataset.fieldType
    }
  }, [])
}
