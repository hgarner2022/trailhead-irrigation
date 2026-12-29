import { cn } from "@/lib/utils"
import { forwardRef } from "react"

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string | null
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => {
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, "-")}` : undefined)
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="type-ui-small font-medium text-foreground">
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          data-slot="input"
          aria-invalid={!!error}
          className={cn(
            // 44 high below md (a phone's tap height), as a minimum so a caller's own height (`h-12`, `h-9`) still works from md and is never undercut on a phone
            "h-(--control) max-md:min-h-(--control-touch) w-full rounded-lg border border-border bg-background px-3 py-2 type-ui-body md:type-ui-small text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
            error && "border-destructive focus-visible:ring-destructive/50",
            className
          )}
          {...props}
        />
        {error && <p className="type-ui-small text-destructive">{error}</p>}
      </div>
    )
  }
)
Input.displayName = "Input"

export { Input }
