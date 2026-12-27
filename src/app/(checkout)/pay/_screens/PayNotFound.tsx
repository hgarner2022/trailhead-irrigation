"use client"

import Image from "next/image"
import Link from "next/link"
import { EmptyState } from "@/components/blocks/EmptyState"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { TextRyan } from "@/components/blocks/TextRyan"
import { useCompany } from "@/components/blocks/company-context"

// What /pay/* says when the link is wrong, old or reissued (UX audit row 2): the link is the problem, the way on is the customer's account where every invoice is, or Ryan.
// Same card as the pay page, no marketing chrome. Pure render; a client component for the company's details (`useCompany`).

export const payNotFoundLine = (name: string) => `This invoice link is old or wrong. Sign in to see your invoices, or text ${name}.`
export const PAY_NOT_FOUND_LINE = payNotFoundLine("Ryan")

export function PayNotFound() {
  const company = useCompany()
  return (
    <main data-slot="pay-not-found" className="flex min-h-dvh justify-center px-4 py-8 sm:py-12">
      <Card className="h-fit w-full max-w-(--page-form)">
        <CardContent className="p-5 pt-5 sm:p-8 sm:pt-8">
          <Image src="/images/logo-badge.png" alt="Trailhead Lawn & Irrigation" width={57} height={40} className="h-12 w-auto" priority />
          <EmptyState
            scene="compass"
            size="page"
            titleAs="h1"
            title="We can't open that invoice"
            line={payNotFoundLine(company.contactName)}
            className="mt-5"
            action={
              <div className="space-y-4">
                <Button asChild size="lg" className="w-full">
                  <Link href="/account">Sign in</Link>
                </Button>
                <TextRyan message="my invoice link did not open." why={false} quiet />
              </div>
            }
          />
        </CardContent>
      </Card>
    </main>
  )
}
