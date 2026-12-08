import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
const button = cva("btn", {
  variants: {
    variant: { primary: "primary", secondary: "secondary", plain: "plain" },
  },
  defaultVariants: { variant: "secondary" },
});
export function Button({
  asChild,
  variant,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  asChild?: boolean;
  variant?: "primary" | "secondary" | "plain";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={button({ variant, className })} {...props} />;
}
