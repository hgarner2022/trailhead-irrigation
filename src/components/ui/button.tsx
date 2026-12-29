import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"
import { cn } from "@/lib/utils"
import { forwardRef } from "react"

const buttonVariants = cva(
  "app-btn inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg type-ui-small font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-primary-dark text-white hover:bg-primary-deep shadow-sm",
        secondary: "bg-navy text-white hover:bg-navy-light shadow-sm",
        outline: "border border-border bg-background hover:bg-stone text-foreground",
        ghost: "hover:bg-stone text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        /** the colour of something hard to take back (cancel a visit, cancel the pass, delete) */
        destructive: "bg-destructive text-white hover:bg-destructive/90 shadow-sm",
      },
      size: {
        // every size has the one corner, rounded-lg, from the base class (visual audit, Dec 26 2026); no size names a corner
        // five sizes and no more (Dec 27 2026). Below md, and on any touch screen, every app button is at least 44 high (`app-btn`, app.css); with a mouse the heights below are the whole story (docs/DESIGN.md, "Button sizes")
        default: "h-(--control) px-5 py-2",
        sm: "h-(--control-sm) px-3 type-ui-fine",
        lg: "h-(--control-lg) px-6 type-ui-body",
        xl: "h-(--control-xl) px-8 type-ui-large",
        // `app-btn-icon`: where the app raises a button to 44 high (a phone, any touch screen) an icon button is 44 wide too, so it stays square (app.css)
        icon: "app-btn-icon h-(--control) w-(--control) max-md:w-(--control-touch)",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (an anchor, a Link) with the button's classes instead of a <button> */
  asChild?: boolean
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot.Root : "button"
    return (
      <Comp
        data-slot="button"
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
