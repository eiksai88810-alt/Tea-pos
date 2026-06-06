"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

type Toast = {
  id: number;
  title: string;
  description?: string;
  tone?: "default" | "success" | "warning" | "danger";
};

type ToastContextValue = {
  toast: (toast: Omit<Toast, "id">) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside AppProviders");
  }
  return context;
}

const toneClasses: Record<NonNullable<Toast["tone"]>, string> = {
  default: "border-zinc-200 bg-white",
  success: "border-emerald-200 bg-emerald-50",
  warning: "border-amber-200 bg-amber-50",
  danger: "border-rose-200 bg-rose-50",
};

export function AppProviders({ children }: { children: ReactNode }) {
  const queryClient = useMemo(() => new QueryClient(), []);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const value = useMemo<ToastContextValue>(
    () => ({
      toast: (nextToast) => {
        const id = Date.now() + Math.random();
        setToasts((current) => [...current, { ...nextToast, id }].slice(-4));
        window.setTimeout(() => {
          setToasts((current) => current.filter((toast) => toast.id !== id));
        }, 5000);
      },
    }),
    [],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ToastContext.Provider value={value}>
        {children}
        <div className="fixed right-4 top-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-3">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`${toneClasses[toast.tone ?? "default"]} rounded-lg border p-4 text-sm text-zinc-950 shadow-lg`}
            >
              <div className="font-semibold">{toast.title}</div>
              {toast.description ? (
                <div className="mt-1 text-zinc-600">{toast.description}</div>
              ) : null}
            </div>
          ))}
        </div>
      </ToastContext.Provider>
    </QueryClientProvider>
  );
}
