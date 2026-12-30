import Image from "next/image"
import Link from "next/link"
import { ServiceCardArt } from "@/components/sections/ServiceCardArt"
import { cn } from "@/lib/utils"

// The one service card: the homepage tiles (with a photo) and the city page cards (without). The whole card is the link: no button
// text and no arrow (Hannah, Dec 30 2026). A lift and an orange title on hover make that obvious, and the drawn icon answers.

export interface ServiceLinkCardProps {
  href: string
  title: string
  body: string
  image?: { src: string; alt: string; position?: string }
  /** One local sentence under the body. */
  note?: string
}

export function ServiceLinkCard({ href, title, body, image, note }: ServiceLinkCardProps) {
  return (
    <Link
      href={href}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-background transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {image && (
        <div className="relative aspect-[16/9]">
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            style={{ objectPosition: image.position ?? "center" }}
          />
        </div>
      )}
      <div className={cn("flex flex-1 flex-col gap-3", image ? "p-5" : "p-6")}>
        <ServiceCardArt href={href} className={cn(image && "-mt-12 border-4 border-background")} />
        <h3 className="type-site-card text-navy transition-colors group-hover:text-primary">{title}</h3>
        <p className={cn("leading-relaxed text-muted-foreground", image ? "type-site-small" : "type-site-body")}>{body}</p>
        {note && <p className="mt-1 border-l-2 border-primary pl-3 type-site-small leading-relaxed text-foreground">{note}</p>}
      </div>
    </Link>
  )
}
