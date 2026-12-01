import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// shadcn/ui-style Button. The variants map onto the shared .btn classes in src/styles/base.css,
// so every screen's buttons look the same and keep the 44px tap target.
const buttonVariants = cva("btn", {
  variants: {
    variant: { default: "", primary: "primary", ok: "ok", no: "no", mini: "mini", ghost: "mini ghost", link: "link" },
  },
  defaultVariants: { variant: "default" },
});

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, type = "button", ...props }, ref) => (
  <button ref={ref} type={type} className={cn(buttonVariants({ variant }), className)} {...props} />
));
Button.displayName = "Button";

export { Button, buttonVariants };
