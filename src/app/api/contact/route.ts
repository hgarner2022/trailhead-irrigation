import { clientIpFrom } from "@/app/(checkout)/season-pass/checkout/client-ip"
import { loadCompany } from "@/lib/settings/server/company"
import { requestsCreate } from "@/api/v1/requests/handlers"
import { callApi } from "@/api/core/call"
import { ctxForCheckout } from "@/lib/admin/api-ctx"
import { sendContactFormEmail } from "@/lib/messaging/resend"
import { NextResponse } from "next/server"


interface Inquiry {
  name: string
  email: string
  phone: string
  address: string
  service: string
  message: string
}

/**
 * Keeps the post as a request (Hannah, Dec 8 2026): held in Requests outside Customers, Jobs and the schedule until a person acts, with a Home row and an email to the office. It goes
 * through the same handler as every other request, as the anonymous visitor, so the same brakes apply (a mail server for the email, three requests per email and three per address an
 * hour). The email to Ryan is the alert and the fallback: whatever goes wrong here (a refused post, a cap, the database) is logged and never stops it.
 */
async function saveRequest(request: Request, f: Inquiry): Promise<void> {
  try {
    const [first = "", ...rest] = f.name.trim().split(/\s+/)
    const ctx = await ctxForCheckout(undefined, { clientIp: clientIpFrom(request.headers) })
    await callApi(ctx, requestsCreate, {
      firstName: first.slice(0, 80),
      ...(rest.length ? { lastName: rest.join(" ").slice(0, 80) } : {}),
      phone: f.phone,
      email: f.email,
      contact: "both",
      ...(f.address ? { street: f.address.slice(0, 200) } : {}),
      serviceName: f.service.slice(0, 120),
      ...(f.message ? { words: f.message.slice(0, 2000) } : {}),
      source: "contact-form",
    })
  } catch (err) {
    console.error("Contact form request not saved:", err instanceof Error ? err.message : err)
  }
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData()

    const name = formData.get("name") as string
    const email = formData.get("email") as string
    const phone = formData.get("phone") as string
    const address = formData.get("address") as string
    const service = formData.get("service") as string
    const message = formData.get("message") as string
    // A hidden field a person never fills: a post that fills it is a bot. It is answered as a success and nothing is stored or sent.
    if (String(formData.get("website") ?? "").trim() !== "") return NextResponse.json({ success: true })

    if (!name || !email || !phone || !service) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    await saveRequest(request, { name, email, phone, address: address ?? "", service, message: message ?? "" })

    const { error: sendError } = await sendContactFormEmail({
      from: "Trailhead Website <contact@trailheadirrigation.com>",
      // the company's email address (Settings, Company settings)
      to: (await loadCompany()).email,
      subject: `New Contact: ${service} — ${name}`,
      replyTo: email,
      text: [
        `Name: ${name}`,
        `Phone: ${phone}`,
        `Email: ${email}`,
        `Address: ${address || "(Not provided)"}`,
        `Service: ${service}`,
        ``,
        `Message:`,
        message || "(No message provided)",
      ].join("\n"),
    })

    if (sendError) {
      console.error("Resend error:", sendError)
      return NextResponse.json(
        { error: "Failed to send message" },
        { status: 500 }
      )
    }


    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("Contact form error:", err)
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    )
  }
}
