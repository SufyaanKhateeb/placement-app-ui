import * as React from "react"
import { Button as ButtonPrimitive } from "@ui-sdk/react/button"
import { renderElement } from "@ui-sdk/react/primitive"
import { cva, type VariantProps } from "class-variance-authority"

import { Spinner } from "./spinner"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center [&_[data-icon]]:pointer-events-none [&_[data-icon]]:size-4 [&_[data-icon]]:shrink-0 whitespace-nowrap rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-link underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ComponentPropsWithoutRef<typeof ButtonPrimitive>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  pending?: boolean
  pendingLabel?: string
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, children, type, pending, pendingLabel, ...props }, ref) => {
    const styled = { ...props, className: cn(buttonVariants({ variant, size }), pending && "gap-2", className), ref }
    if (asChild && React.isValidElement(children)) {
      return renderElement("button", styled, children)
    }
    return (
      <ButtonPrimitive {...styled} type={type ?? "submit"} aria-busy={pending || props["aria-busy"]}>
        {pending ? state => (
          <>
            <Spinner data-icon="inline-start" aria-hidden="true" />
            {pendingLabel ?? (typeof children === "function" ? children(state) : children)}
          </>
        ) : children}
      </ButtonPrimitive>
    )
  }
)
Button.displayName = "Button"

export { Button }
