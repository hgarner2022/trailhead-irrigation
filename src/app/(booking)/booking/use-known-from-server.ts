"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { addressKey, knownFromAnswers, type KnownAddressAnswer, type KnownEmailAnswer } from "@/lib/booking/known-address"
import { emailProblem } from "@/lib/email-check"
import type { PlaceSuggestion } from "@/lib/places"

/** The two server calls the hook asks: the page's actions `lookUpAddress` and `checkEmail` (handed in, so this file never imports the server side and a story can hand in a stand-in). */
export interface KnownAsk {
  lookUpAddress: (q: { street: string; zip: string; town: string }) => Promise<KnownAddressAnswer>
  checkEmail: (q: { street: string; zip: string; town: string; email: string }) => Promise<KnownEmailAnswer>
}

/** How long the typed email rests before it is checked against the one on file, so a check is sent for a finished email, not for every keystroke. */
const EMAIL_REST_MS = 600

/**
 * A repeat customer, by the address alone (Hannah, Nov 23 2026), asked of the server so the browser never holds who lives there: the address step's answer gives On file and the yard's
 * non-sensitive facts (`bookings.knownAddress`); the contact step's typed email, once it is a whole email, is checked against the one on file (`bookings.knownEmail`), and only a match
 * gives the name to fill in and "Welcome back". Each address and each email is asked once. The card on file is not offered (see `knownFromAnswers`).
 */
export function useKnownFromServer({ lookUpAddress, checkEmail }: KnownAsk) {
  const [addresses, setAddresses] = useState<Record<string, KnownAddressAnswer>>({})
  const [matched, setMatched] = useState<{ key: string; email: string; answer: KnownEmailAnswer } | null>(null)
  const askedAddress = useRef(new Set<string>())
  const checked = useRef(new Map<string, KnownEmailAnswer>())
  const place = useRef<{ key: string; place: PlaceSuggestion } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const typed = useRef("")

  const known = useCallback(
    (p: PlaceSuggestion) => {
      const key = addressKey(p)
      if (!key) return null
      place.current = { key, place: p }
      const answer = addresses[key]
      if (!answer) {
        if (!askedAddress.current.has(key)) {
          askedAddress.current.add(key)
          void lookUpAddress({ street: p.line1, zip: p.zip, town: p.town })
            .catch(() => ({ onFile: false }))
            .then((a) => setAddresses((all) => ({ ...all, [key]: a })))
        }
        return null
      }
      return knownFromAnswers(key, answer, matched?.key === key ? matched : null)
    },
    [addresses, matched, lookUpAddress],
  )

  const onEmail = useCallback(
    (email: string) => {
      typed.current = email
      if (timer.current) clearTimeout(timer.current)
      const at = place.current
      if (!at || !addresses[at.key]?.onFile || email.trim() === "" || emailProblem(email)) return
      const id = `${at.key}|${email.trim().toLowerCase()}`
      const settle = (answer: KnownEmailAnswer) => {
        checked.current.set(id, answer)
        if (typed.current !== email || place.current?.key !== at.key) return
        setMatched(answer.match ? { key: at.key, email: email.trim(), answer } : null)
      }
      const before = checked.current.get(id)
      if (before) return settle(before)
      timer.current = setTimeout(() => {
        void checkEmail({ street: at.place.line1, zip: at.place.zip, town: at.place.town, email })
          .catch(() => ({ match: false }))
          .then(settle)
      }, EMAIL_REST_MS)
    },
    [addresses, checkEmail],
  )

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])
  return { known, onEmail }
}
