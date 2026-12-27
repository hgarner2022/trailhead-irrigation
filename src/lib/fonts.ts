import { Inter, Outfit } from "next/font/google"

// Type pairing (the Slate theme, Hannah, Dec 27 2026): Outfit, a round geometric face, for headings over Inter for
// everything else. Both self-hosted by next/font, so no third-party request and no layout shift. Every root layout
// uses fontClassName so the two CSS variables exist wherever tokens.css reads them (--font-display, --font-sans).
const display = Outfit({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display-src",
  display: "swap",
})
const body = Inter({
  subsets: ["latin"],
  variable: "--font-body-src",
  display: "swap",
})

export const fontClassName = `${display.variable} ${body.variable}`
