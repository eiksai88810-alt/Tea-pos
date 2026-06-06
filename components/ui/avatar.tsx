import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

export function Avatar({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white",
        className,
      )}
      {...props}
    />
  );
}
