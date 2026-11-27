import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";
type Size = "sm" | "md" | "lg";

// Bevelled grey buttons; the primary action is solid blue. Styles live in
// globals.css (.btn and friends) so links can look like buttons too.
const variantClass: Record<Variant, string> = {
  primary: "btn-primary",
  secondary: "",
  ghost: "btn-ghost",
  danger: "btn-danger",
  success: "btn-success",
};
const sizeClass: Record<Size, string> = { sm: "btn-sm", md: "", lg: "btn-lg" };

export function buttonClassName(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `btn ${variantClass[variant]} ${sizeClass[size]} ${extra}`.replace(/\s+/g, " ").trim();
}

export function Button({
  variant = "primary",
  size = "md",
  icon,
  className = "",
  children,
  ...rest
}: {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={buttonClassName(variant, size, className)} {...rest}>
      {icon}
      {children}
    </button>
  );
}
