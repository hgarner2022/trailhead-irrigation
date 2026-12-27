import * as React from "react"
import { cn } from "@/lib/utils"

// The one wrapper of a customer page: centred, one of three widths, the page gutter at the sides. The widths are tokens (`--page-form`, `--page-text`, `--page` in
// tokens.css), so every form page is as wide as the booking form and every reading page as wide as Visits. A screen never types `mx-auto max-w-*` for its page.

type Width = "form" | "text" | "page"

const WIDTH: Record<Width, string> = {
  form: "max-w-(--page-form)",
  text: "max-w-(--page-text)",
  page: "max-w-(--page)",
}

export interface PageContainerProps extends React.HTMLAttributes<HTMLElement> {
  /** `form`: one form or one card. `text`: a page that is read. `page`: two columns. */
  width?: Width
  /** the element drawn; a page's own wrapper is its `main` */
  as?: "main" | "div" | "section"
  /** the page gutter at the sides; off for a wrapper inside one that already has it */
  pad?: boolean
}

function PageContainer({ width = "text", as: Tag = "div", pad = true, className, ...props }: PageContainerProps) {
  return <Tag data-slot="page-container" data-width={width} className={cn("mx-auto w-full", WIDTH[width], pad && "container-padding-x", className)} {...props} />
}

export { PageContainer }
