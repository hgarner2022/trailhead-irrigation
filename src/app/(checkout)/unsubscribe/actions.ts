"use server"

import { loadCompany } from "@/lib/settings/server/company"
import { saveFailedLine } from "@/lib/settings/company"
import { headers } from "next/headers"
import { callApi } from "@/api/core/call"
import { consentUnsubscribe } from "@/api/v1/consent/handlers"
import { ctxForUnsubscribe } from "@/lib/admin/api-ctx"
import { customerOfUnsubscribeToken } from "@/lib/messaging/tokens"
import { clientIpFrom } from "../season-pass/checkout/client-ip"

export type UnsubscribeResult = { ok: true } | { ok: false; message: string }

const failed = async () => saveFailedLine(await loadCompany())

/**
 * The page's one button. It checks the signed link again, then calls the API as the visitor of that link (which may turn off that one customer's marketing email and do nothing else).
 * Pressing it twice answers the same and writes once.
 */
export async function unsubscribe(token: string): Promise<UnsubscribeResult> {
  const customerId = customerOfUnsubscribeToken(token)
  if (!customerId) return { ok: false, message: await failed() }
  const ctx = await ctxForUnsubscribe(customerId, { clientIp: clientIpFrom(await headers()) })
  if (!ctx) return { ok: false, message: await failed() }
  try {
    await callApi(ctx, consentUnsubscribe, { id: customerId })
    return { ok: true }
  } catch {
    return { ok: false, message: await failed() }
  }
}
