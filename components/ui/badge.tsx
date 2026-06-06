import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

type BadgeVariant = "default" | "success" | "warning" | "danger" | "outline" | "muted";

const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-slate-900 text-white shadow-sm",
  success: "bg-emerald-100/80 text-emerald-800 border border-emerald-200/50",
  warning: "bg-amber-100/80 text-amber-900 border border-amber-200/50",
  danger: "bg-rose-100/80 text-rose-800 border border-rose-200/50",
  outline: "border border-slate-200 bg-white text-slate-700",
  muted: "bg-slate-100 text-slate-700",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-1 text-xs font-medium",
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
