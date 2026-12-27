"use client"

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// The one confirmation a routine action gets (docs/UX_PATTERNS.md): it has already happened, so the page says
// what happened and offers Undo for ten seconds. Undo runs the reverse through the same handler. Only Cancel
// this visit and Cancel the pass ask first. An action with no reverse (a pass sold: cancelling it is its own
// dialog) shows the same toast with no Undo. `useUndoToast()` is a no-op outside the provider (a bare screen in
// a test), so a screen never needs the shell to render. The toast is portalled to the body, above the side panel's
// scrim (z-60 over its z-50), sits at the TOP of the screen so it never covers a record panel footer (the next step after Mark complete is a footer button), marked live and given pointer events, so it stays clickable and read out while a panel is
// open. Client component.

export const UNDO_SECONDS = 10

interface Toast {
  id: number
  message: string
  undo?: () => Promise<unknown> | void
  /** more buttons before Undo ("Open job" after a booking) */
  extra?: readonly ToastAction[]
}

type Show = (message: string, undo?: Toast["undo"], extra?: readonly ToastAction[]) => void
const UndoContext = createContext<Show | null>(null)
const DismissContext = createContext<(() => void) | null>(null)

/** Takes the toast down (Undo complete is refused once a payment row exists, so its toast goes when the payment does). A no-op outside the provider. */
export function useDismissToast(): () => void {
  return useContext(DismissContext) ?? (() => undefined)
}

export function useUndoToast(): Show {
  return useContext(UndoContext) ?? (() => undefined)
}

export interface ToastAction {
  label: string
  onClick: () => void | Promise<unknown>
}

/**
 * The bar itself, without the timer or the portal: the message and up to two actions (Undo alone for a routine action, Notify and Undo after a move,
 * docs/plans/2026-11-25-scheduler-design.md 7.8) and an optional close. `MovedToast` draws this same bar. It is marked live and given pointer events.
 */
export function ToastBar({ message, actions, onClose, placement = "top", className, slot = "undo-toast", inert = false }: { message: ReactNode; actions: readonly ToastAction[]; onClose?: () => void; placement?: "top" | "bottom"; /** the data-slot; the plain note is `toast` */ slot?: string; /** a note with nothing to press lets clicks through */ inert?: boolean; /** the Schedule's bar rises into place (`cal-rise`) */ className?: string }) {
  const bottom = placement === "bottom"
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ pointerEvents: inert ? "none" : "auto" }}
      data-slot={slot}
      data-placement={placement}
      className={cn(
        "fixed inset-x-4 z-[60] mx-auto flex max-w-md flex-wrap items-center gap-x-1 gap-y-0 rounded-lg bg-navy px-4 py-2 type-admin-body text-white shadow-lg md:flex-nowrap md:inset-x-auto md:left-1/2 md:max-w-xl md:-translate-x-1/2",
        bottom ? "bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6" : "top-[calc(0.75rem+env(safe-area-inset-top))]",
        className,
      )}
    >
      <span className={cn("min-w-0 flex-1 basis-40 py-2", bottom && "order-1", bottom && actions.length > 0 && "md:whitespace-nowrap")}>{message}</span>
      <span className={cn("flex shrink-0 items-center", bottom ? cn("order-3 justify-end md:order-2 md:w-auto", actions.length > 1 ? "w-full" : "order-2 md:order-2") : "contents")}>
        {actions.map((a) => (
          <Button key={a.label} type="button" size="sm" variant="ghost" className="text-primary-light hover:bg-white/10 hover:text-primary-light" onClick={() => void a.onClick()}>
            {a.label}
          </Button>
        ))}
      </span>
      {onClose && (
        <Button type="button" size="icon" variant="ghost" aria-label="Close" className={cn("size-11 text-white hover:bg-white/10 hover:text-white", bottom && (actions.length > 1 ? "order-2 md:order-3" : "order-3"))} onClick={onClose}>
          <X className="size-4" aria-hidden />
        </Button>
      )}
    </div>
  )
}

export function UndoToastProvider({ children, seconds = UNDO_SECONDS }: { children: ReactNode; seconds?: number }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const next = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const show = useCallback<Show>(
    (message, undo, extra) => {
      clearTimeout(timer.current)
      setToast({ id: ++next.current, message, undo, extra })
      timer.current = setTimeout(() => setToast(null), seconds * 1000)
    },
    [seconds],
  )
  useEffect(() => () => clearTimeout(timer.current), [])
  // the phone app reserves the toast's height while it shows (base.css `data-toast-on`), so content scrolls clear of it
  useEffect(() => {
    const root = document.documentElement
    if (toast) root.dataset.toastOn = "1"
    else delete root.dataset.toastOn
    return () => void delete root.dataset.toastOn
  }, [toast])
  // the phone app docks the line in the layout (Dec 3 2026): it is a strip of the bar stack: full width, square, its bottom edge flush on the top edge of the pinned action bar (or the tab bar when no bar is pinned), and the page is given its height as padding while it shows, so the end of the page is always above it and a row is cut by a hard edge, never overlaid by a floating card
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!toast || !root.dataset.fieldType) return
    const bar = () => document.querySelector('[data-slot="field-action-bar"]') ?? document.querySelector('[data-slot="field-tabbar"]')
    const place = () => {
      const top = bar()?.getBoundingClientRect().top
      if (top !== undefined) root.style.setProperty("--toast-bottom", `${Math.max(0, window.innerHeight - top)}px`)
      const el = document.querySelector('[data-slot="undo-toast"]')
      if (el) root.style.setProperty("--toast-h", `${el.getBoundingClientRect().height}px`)
    }
    place()
    const watch = new ResizeObserver(place)
    for (const el of [bar(), document.querySelector('[data-slot="undo-toast"]')]) if (el) watch.observe(el)
    window.addEventListener("resize", place)
    // the line outlives the screen it was raised on (ten seconds): when the next screen pins a bar, or none, it docks to that one
    const follow = window.setInterval(place, 250)
    return () => {
      watch.disconnect()
      window.clearInterval(follow)
      window.removeEventListener("resize", place)
      root.style.removeProperty("--toast-bottom")
      root.style.removeProperty("--toast-h")
    }
  }, [toast])
  const value = useMemo(() => show, [show])
  const dismiss = useCallback(() => (clearTimeout(timer.current), setToast(null)), [])
  return (
    <UndoContext.Provider value={value}>
      <DismissContext.Provider value={dismiss}>
      {children}
      {toast &&
        createPortal(
          <ToastBar
            // while the phone app is mounted (`data-field-type`) the toast sits at the bottom above the pinned bar, never over a title
            placement={document.documentElement.dataset.fieldType ? "bottom" : "top"}
            message={toast.message}
            actions={[
              ...(toast.extra ?? []),
              ...(toast.undo
                ? [
                    {
                      label: "Undo",
                      onClick: async () => {
                        const { undo } = toast
                        setToast(null)
                        await undo!()
                      },
                    },
                  ]
                : []),
            ]}
          />,
          document.body,
        )}
      </DismissContext.Provider>
    </UndoContext.Provider>
  )
}

// THE PLAIN NOTE (was its own file, `Toast.tsx`, with its own markup; one bar now, Dec 27 2026). The thing has happened and the page has already
// changed state: this says so in one line at the bottom, with nothing to press, and goes by itself after four seconds (Hannah, Nov 19 2026:
// "billing never holds a result message"). `useToast()` is a no-op outside the provider.

export const TOAST_SECONDS = 4

type ShowNote = (message: string) => void
const ToastContext = createContext<ShowNote | null>(null)

export function useToast(): ShowNote {
  return useContext(ToastContext) ?? (() => undefined)
}

export function ToastProvider({ children, seconds = TOAST_SECONDS }: { children: ReactNode; seconds?: number }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const next = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const show = useCallback<ShowNote>(
    (message) => {
      clearTimeout(timer.current)
      setToast({ id: ++next.current, message })
      timer.current = setTimeout(() => setToast(null), seconds * 1000)
    },
    [seconds],
  )
  useEffect(() => () => clearTimeout(timer.current), [])
  const value = useMemo(() => show, [show])
  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast &&
        createPortal(
          <ToastBar key={toast.id} slot="toast" inert placement="bottom" message={toast.message} actions={[]} />,
          document.body,
        )}
    </ToastContext.Provider>
  )
}
