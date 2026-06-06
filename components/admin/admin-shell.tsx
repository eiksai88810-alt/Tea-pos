"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/providers";
import { cn } from "@/lib/utils";
import { AdminLogin } from "./admin-login";
import {
  BellIcon,
  ChartIcon,
  ChefHatIcon,

  LayoutIcon,
  ReceiptIcon,
  SettingsIcon,
  TableIcon,
  LogOutIcon,
} from "./icons";

type SocketLike = {
  on: (event: string, callback: (payload: unknown) => void) => SocketLike;
  off: (event: string, callback?: (payload: unknown) => void) => SocketLike;
  disconnect: () => void;
};

declare global {
  interface Window {
    io?: (options?: Record<string, unknown>) => SocketLike;
    webkitAudioContext?: typeof AudioContext;
  }
}

type OverviewResponse = {
  stats: {
    activeOrders: number;
    pendingPayments: number;
    delayedOrders: number;
    todaysRevenue: number;
  };
};

type UserResponse = {
  user: {
    userId: string;
    id: string;
    name: string;
    email: string;
    role: "SUPER_ADMIN" | "MANAGER" | "COUNTER" | "WAITER";
  };
};

const navigation = [
  { name: "Overview", href: "/", icon: LayoutIcon },
  { name: "Orders", href: "/orders", icon: ReceiptIcon },
  { name: "Kitchen Display", href: "/kitchen", icon: ChefHatIcon },
  { name: "Tables", href: "/tables", icon: TableIcon },
  { name: "Reports", href: "/reports", icon: ChartIcon },
  { name: "Settings", href: "/settings", icon: SettingsIcon },
];

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "include" });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}



function playOrderAlert() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.value = 0.04;
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.18);
  } catch {
    // Browser audio policies can block alerts before the first user gesture.
  }
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [livePaymentAlerts, setLivePaymentAlerts] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });

      if (response.ok) {
        queryClient.clear(); // Clear all queries on logout
        void refetchUser();
        toast({
          title: "Logged out",
          description: "You have been successfully signed out.",
          tone: "success",
        });
      } else {
        toast({
          title: "Logout failed",
          description: "There was an error signing you out.",
          tone: "danger",
        });
      }
    } catch (error) {
      console.error("Logout error:", error);
      toast({
        title: "Logout error",
        description: "An unexpected error occurred.",
        tone: "danger",
      });
    } finally {
      setIsLoggingOut(false);
    }
  }

  const { data: userData, error: userError, isLoading: isUserLoading, refetch: refetchUser } = useQuery<UserResponse>({
    queryKey: ["auth", "me"],
    queryFn: () => fetchJson<UserResponse>("/api/auth/me"),
    refetchInterval: false,
  });

  const isAuthenticatedAdmin = userData?.user.role === "SUPER_ADMIN" || userData?.user.role === "MANAGER" || userData?.user.role === "COUNTER";

  const { data: overviewData } = useQuery<OverviewResponse>({
    queryKey: ["dashboard", "overview"],
    queryFn: () => fetchJson<OverviewResponse>("/api/dashboard/overview"),
    enabled: isAuthenticatedAdmin,
    refetchInterval: 30000,
  });



  useEffect(() => {
    if (!isAuthenticatedAdmin) return;

    let mounted = true;
    let socket: SocketLike | null = null;

    const connectSocket = () => {
      const ioClient = window.io as undefined | ((options?: Record<string, unknown>) => SocketLike);
      if (!mounted || !ioClient) return;

      socket = ioClient({
        path: "/socket.io",
        transports: ["websocket", "polling"],
        withCredentials: true,
      });

      const handleOrderCreated = (payload: unknown) => {
        const order = payload as { id?: string; tableId?: string | null; totalAmount?: number };
        playOrderAlert();
        toast({
          title: "New order received",
          description: order.tableId
            ? `Table order ${order.id?.slice(0, 8) ?? ""} is ready for the kitchen queue.`
            : "A parcel order is ready for the kitchen queue.",
          tone: "success",
        });
        queryClient.invalidateQueries({ queryKey: ["dashboard", "overview"] });
      };

      const handlePaymentRequested = (payload: unknown) => {
        const payment = payload as { orderId?: string; amount?: number; method?: string };
        setLivePaymentAlerts((count) => count + 1);
        toast({
          title: "Payment requested",
          description: `${payment.method ?? "Payment"} for ${new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: "USD",
          }).format(payment.amount ?? 0)} needs confirmation.`,
          tone: "warning",
        });
        queryClient.invalidateQueries({ queryKey: ["dashboard", "overview"] });
      };

      const handleDelayedOrder = (payload: unknown) => {
        const order = payload as { orderId?: string; tableId?: string };
        toast({
          title: "Order delayed",
          description: order.tableId
            ? `Table ${order.tableId} has an order beyond prep time.`
            : `Order ${order.orderId?.slice(0, 8) ?? ""} needs attention.`,
          tone: "danger",
        });
        queryClient.invalidateQueries({ queryKey: ["dashboard", "overview"] });
      };

      socket.on("ORDER_CREATED", handleOrderCreated);
      socket.on("PAYMENT_REQUESTED", handlePaymentRequested);
      socket.on("ORDER_DELAYED", handleDelayedOrder);
    };

    const ioClient = window.io as undefined | ((options?: Record<string, unknown>) => SocketLike);

    if (ioClient) {
      connectSocket();
    } else {
      const script = document.createElement("script");
      script.src = "/socket.io/socket.io.js";
      script.async = true;
      script.onload = connectSocket;
      document.body.appendChild(script);
    }

    return () => {
      mounted = false;
      socket?.off("ORDER_CREATED");
      socket?.off("PAYMENT_REQUESTED");
      socket?.off("ORDER_DELAYED");
      socket?.disconnect();
    };
  }, [isAuthenticatedAdmin, queryClient, toast]);

  const pendingPaymentCount = useMemo(
    () => (overviewData?.stats.pendingPayments ?? 0) + livePaymentAlerts,
    [livePaymentAlerts, overviewData?.stats.pendingPayments],
  );

  const userName = userData?.user.name ?? "Counter Admin";
  const initials = userName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (isUserLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500 font-medium">
        Loading admin session...
      </div>
    );
  }

  if (!isAuthenticatedAdmin || userError) {
    return (
      <AdminLogin
        onAuthenticated={() => {
          queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
          queryClient.invalidateQueries({ queryKey: ["dashboard", "overview"] });
          void refetchUser();
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-950 selection:bg-indigo-600 selection:text-white">
      <aside className="hidden w-64 shrink-0 bg-slate-950 text-slate-200 lg:flex lg:flex-col border-r border-slate-900 shadow-xl">
        <div className="flex h-16 items-center gap-3 border-b border-slate-900 px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/30">
            <LayoutIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-white uppercase">POS Admin</div>
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest">Operations</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1.5 p-4 overflow-y-auto">
          {navigation.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex h-10 items-center gap-3 rounded-xl px-4 text-sm font-medium transition-all duration-200 relative group",
                  active
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/15 font-semibold"
                    : "text-slate-400 hover:bg-slate-900/60 hover:text-white"
                )}
              >
                <Icon className={cn("h-4 w-4 transition-transform group-hover:scale-110 duration-200", active ? "text-white" : "text-slate-500 group-hover:text-slate-300")} />
                {item.name}
                {active && (
                  <span className="absolute right-3 h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-4 border-b border-slate-200/60 bg-white/80 px-6 backdrop-blur-md">
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Live Operations</div>
            <div className="truncate text-lg font-extrabold tracking-tight text-slate-900">Admin Panel</div>
          </div>

          <div className="flex items-center gap-2">

            <Button
              variant="outline"
              size="icon"
              className="relative h-9 w-9 rounded-xl border-slate-200 bg-white text-slate-600 shadow-none hover:bg-slate-50 hover:text-indigo-600 hover:border-indigo-100 transition-all"
              title="Payment requests"
              onClick={() => setLivePaymentAlerts(0)}
            >
              <BellIcon className="h-4 w-4" />
              {pendingPaymentCount > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white animate-bounce">
                  {pendingPaymentCount}
                </span>
              ) : null}
            </Button>

            <Button
              variant="outline"
              size="icon"
              title="Logout"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="h-9 w-9 rounded-xl border-slate-200 bg-white text-slate-600 shadow-none hover:bg-slate-50 hover:text-rose-600 hover:border-rose-100 transition-all"
            >
              <LogOutIcon className="h-4 w-4" />
            </Button>

            <div className="flex items-center gap-3 pl-3 border-l border-slate-200/60">
              <div className="hidden sm:block text-right">
                <div className="text-sm font-bold text-slate-800 leading-tight">{userName}</div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">{userData?.user.role?.replace("_", " ") ?? "ADMIN"}</div>
              </div>
              <Avatar className="h-9 w-9 rounded-xl bg-slate-900 text-xs font-bold text-white shadow-md border border-slate-100 hover:scale-105 transition-transform duration-200">
                {initials || "AD"}
              </Avatar>
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden bg-slate-50/50 p-6 animate-fade-in">{children}</main>
      </div>
    </div>
  );
}
