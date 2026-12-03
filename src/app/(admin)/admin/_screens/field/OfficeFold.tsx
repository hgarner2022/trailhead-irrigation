"use client"

import { useEffect, type RefObject } from "react"

// Long office pages on a phone (problem 14 of the Dec 2 2026 review: a customer is 3,011 px, a job 3,129, an invoice 2,281): the page keeps its title, its state and its first facts, and every titled card under them folds to ONE 56 px
// row with its count ("Jobs · 3"), opening in place. The office's page is not changed: this reads its cards (`section-card` with a title bar) from outside, below 768 px only, and puts a real button in front of each. The card's own
// title bar and its links stay inside it, so no button holds another. Nothing here knows what a card holds beyond how many rows it lists.

const ROW = "flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-card px-5 text-left type-admin-section text-navy outline-hidden focus-visible:ring-2 focus-visible:ring-ring"

function sync(root: HTMLElement) {
  for (const stray of root.querySelectorAll<HTMLElement>("[data-fold-btn]")) {
    const next = stray.nextElementSibling as HTMLElement | null
    if (!next || next.dataset.slot !== "section-card" || next.dataset.foldId !== stray.dataset.foldBtn) stray.remove()
  }
  let n = 0
  for (const card of root.querySelectorAll<HTMLElement>('section[data-slot="section-card"]')) {
    if (card.dataset.foldId) continue
    const bar = card.querySelector<HTMLElement>('[data-slot="section-card-bar"]')
    const title = (bar?.querySelector("h2, h3") ?? bar)?.textContent?.trim()
    // a card with a field to fill in (a quote's lines) is the page's work: it stays open
    if (!title || card.querySelector("input:not([type=checkbox]), textarea, select")) continue
    const id = `fold-${Date.now()}-${n++}`
    card.dataset.foldId = id
    const rows = card.querySelectorAll('[data-slot="section-card-body"] li, [data-slot="section-card-body"] tbody tr').length
    const btn = document.createElement("button")
    btn.type = "button"
    btn.dataset.foldBtn = id
    btn.className = ROW
    btn.setAttribute("aria-expanded", "false")
    btn.innerHTML = `<span>${title.replace(/[<>&]/g, "")}${rows > 0 ? ` · ${rows}` : ""}</span><span aria-hidden="true">+</span>`
    card.hidden = true
    btn.addEventListener("click", () => {
      card.hidden = !card.hidden
      btn.setAttribute("aria-expanded", String(!card.hidden))
      ;(btn.lastElementChild as HTMLElement).textContent = card.hidden ? "+" : "−"
      // open, the row IS the card's header: one heading (the row's, with its count); the card keeps only its own button at the right, and the two join into one card
      const bar = card.querySelector<HTMLElement>('[data-slot="section-card-bar"]')
      const heading = bar?.querySelector<HTMLElement>("h2, h3")
      const open = !card.hidden
      if (bar && heading) {
        heading.style.display = open ? "none" : ""
        bar.hidden = open && !bar.querySelector("a, button")
        for (const inner of [bar, ...bar.querySelectorAll<HTMLElement>(":scope > *")]) inner.style.justifyContent = open ? "flex-end" : ""
      }
      btn.style.borderBottomLeftRadius = btn.style.borderBottomRightRadius = open ? "0" : ""
      card.style.borderTopLeftRadius = card.style.borderTopRightRadius = open ? "0" : ""
      card.style.borderTopWidth = open ? "0" : ""
    })
    card.before(btn)
  }
}

export function useOfficeFold(ref: RefObject<HTMLElement | null>, on = true): void {
  useEffect(() => {
    const root = ref.current
    if (!root || !on || !window.matchMedia("(max-width: 767px)").matches) return
    sync(root)
    const watch = new MutationObserver(() => sync(root))
    watch.observe(root, { childList: true, subtree: true })
    return () => watch.disconnect()
  }, [ref, on])
}
