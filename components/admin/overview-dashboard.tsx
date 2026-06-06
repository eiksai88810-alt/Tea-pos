"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock3,
  CreditCard,
  LayoutGrid,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type TableStatus = "AVAILABLE" | "OCCUPIED" | "PAYMENT_PENDING" | "CLEANING";

type DashboardTable = {
  id: string;
  number: number;
  capacity: number;
  status: TableStatus;
  orderId: string | null;
  waiterName: string | null;
  totalAmount: number;
  paymentMethod: string | null;
};

type DashboardOverview = {
  tables: DashboardTable[];
  stats: {
    activeOrders: number;
    pendingPayments: number;
    delayedOrders: number;
    todaysRevenue: number;
  };
  updatedAt: string;
};

type BadgeVariant = "success" | "danger" | "warning" | "muted";

const statusStyles: Record<
  TableStatus,
  {
    label: string;
    badge: BadgeVariant;
    dot: string;
    row: string;
  }
> = {
  AVAILABLE: {
    label: "Available",
    badge: "success",
    dot: "bg-emerald-500",
    row: "text-emerald-700",
  },
  OCCUPIED: {
    label: "Occupied",
    badge: "danger",
    dot: "bg-rose-500",
    row: "text-rose-700",
  },
  PAYMENT_PENDING: {
    label: "Payment due",
    badge: "warning",
    dot: "bg-amber-500",
    row: "text-amber-700",
  },
  CLEANING: {
    label: "Cleaning",
    badge: "muted",
    dot: "bg-slate-400",
    row: "text-slate-600",
  },
};

async function fetchOverview(): Promise<DashboardOverview> {
  const response = await fetch("/api/dashboard/overview", { credentials: "include" });
  if (!response.ok) {
    throw new Error("Unable to load dashboard overview");
  }
  return response.json();
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

function StatusBadge({ status }: { status: TableStatus }) {
  const style = statusStyles[status] ?? statusStyles.AVAILABLE;

  return (
    <Badge variant={style.badge} className="gap-1.5 rounded-md px-2 py-0.5 font-medium">
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
      {style.label}
    </Badge>
  );
}

export function OverviewDashboard() {
  const { data, isLoading, error, isFetching, refetch } = useQuery<DashboardOverview>({
    queryKey: ["dashboard", "overview"],
    queryFn: fetchOverview,
    refetchInterval: 30000,
  });

  const tables = useMemo(() => data?.tables ?? [], [data?.tables]);

  const tableCounts = useMemo(
    () =>
      tables.reduce<Record<TableStatus, number>>(
        (counts, table) => {
          counts[table.status] += 1;
          return counts;
        },
        {
          AVAILABLE: 0,
          OCCUPIED: 0,
          PAYMENT_PENDING: 0,
          CLEANING: 0,
        },
      ),
    [tables],
  );

  const activeTables = tableCounts.OCCUPIED + tableCounts.PAYMENT_PENDING;
  const totalTables = tables.length;
  const utilization = totalTables ? Math.round((activeTables / totalTables) * 100) : 0;
  const updatedAt = data?.updatedAt ? timeFormatter.format(new Date(data.updatedAt)) : "--";

  const metrics = [
    {
      label: "Active Orders",
      value: data?.stats.activeOrders ?? 0,
      helper: `${activeTables}/${totalTables || 0} tables active`,
      icon: ShoppingBag,
    },
    {
      label: "Pending Payments",
      value: data?.stats.pendingPayments ?? 0,
      helper: tableCounts.PAYMENT_PENDING ? `${tableCounts.PAYMENT_PENDING} checks waiting` : "No checks waiting",
      icon: CreditCard,
    },
    {
      label: "Delayed Orders",
      value: data?.stats.delayedOrders ?? 0,
      helper: data?.stats.delayedOrders ? "Needs attention" : "Kitchen timing is clear",
      icon: AlertCircle,
    },
    {
      label: "Revenue Today",
      value: currencyFormatter.format(data?.stats.todaysRevenue ?? 0),
      helper: `Updated ${updatedAt}`,
      icon: TrendingUp,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Overview of table activity, checks, revenue, and kitchen timing.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-fit rounded-md border-slate-200 bg-white shadow-none"
          onClick={() => void refetch()}
        >
          <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label}>
            <CardHeader className="flex-row items-center justify-between space-y-0 p-6 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">{metric.label}</CardTitle>
              <metric.icon className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent className="p-6 pt-0">
              <div className="text-2xl font-semibold tracking-tight text-slate-950">{metric.value}</div>
              <p className="mt-1 text-xs text-slate-500">{metric.helper}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between space-y-0 border-b border-slate-200 p-6">
            <div>
              <CardTitle className="text-base font-semibold">Live Tables</CardTitle>
              <p className="mt-1 text-sm text-slate-500">Current table state and active check details.</p>
            </div>
            <Badge variant="outline" className="hidden rounded-md px-2 py-0.5 text-slate-500 sm:inline-flex">
              {totalTables} tables
            </Badge>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="space-y-3 p-6">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index} className="h-10 animate-pulse rounded-md bg-slate-100" />
                ))}
              </div>
            ) : error ? (
              <div className="p-6 text-sm text-rose-700">
                Dashboard data could not be loaded. Check that you are logged in and the API server is running.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr className="border-b border-slate-200">
                      <th className="px-6 py-3 text-left font-medium">Table</th>
                      <th className="px-6 py-3 text-left font-medium">Status</th>
                      <th className="px-6 py-3 text-left font-medium">Order</th>
                      <th className="px-6 py-3 text-left font-medium">Waiter</th>
                      <th className="px-6 py-3 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tables.map((table) => {
                      const style = statusStyles[table.status] ?? statusStyles.AVAILABLE;

                      return (
                        <tr key={table.id} className="bg-white transition-colors hover:bg-slate-50">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-slate-50">
                                <LayoutGrid className="h-4 w-4 text-slate-500" />
                              </div>
                              <div>
                                <div className="font-medium text-slate-950">Table {table.number}</div>
                                <div className="text-xs text-slate-500">{table.capacity} seats</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={table.status} />
                          </td>
                          <td className="px-6 py-4">
                            {table.orderId ? (
                              <span className="font-mono text-xs text-slate-700">{table.orderId.slice(0, 8)}</span>
                            ) : (
                              <span className="text-slate-400">No order</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-slate-600">{table.waiterName ?? "Unassigned"}</td>
                          <td className={cn("px-6 py-4 text-right font-medium", table.orderId ? style.row : "text-slate-400")}>
                            {table.orderId ? currencyFormatter.format(table.totalAmount) : "--"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="p-6 pb-3">
              <CardTitle className="text-base font-semibold">Floor Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-6 pt-0">
              <div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">Utilization</span>
                  <span className="font-medium text-slate-950">{utilization}%</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100">
                  <div className="h-2 rounded-full bg-slate-950 transition-all" style={{ width: `${utilization}%` }} />
                </div>
              </div>
              {(Object.keys(statusStyles) as TableStatus[]).map((status) => (
                <div key={status} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={cn("h-2 w-2 rounded-full", statusStyles[status].dot)} />
                    {statusStyles[status].label}
                  </span>
                  <span className="font-medium text-slate-950">{tableCounts[status]}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-6 pb-3">
              <CardTitle className="text-base font-semibold">Service Signals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-6 pt-0">
              <div className="flex items-center gap-3 rounded-md border border-slate-200 p-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-950">{tableCounts.AVAILABLE} tables ready</div>
                  <div className="text-xs text-slate-500">Available for seating</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border border-slate-200 p-3">
                <Banknote className="h-4 w-4 text-amber-600" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-950">{data?.stats.pendingPayments ?? 0} payments pending</div>
                  <div className="text-xs text-slate-500">Waiting for confirmation</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border border-slate-200 p-3">
                <Clock3 className="h-4 w-4 text-rose-600" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-950">{data?.stats.delayedOrders ?? 0} delayed orders</div>
                  <div className="text-xs text-slate-500">Kitchen timing signal</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border border-slate-200 p-3">
                <Users className="h-4 w-4 text-slate-500" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-950">
                    {tables.reduce((sum, table) => sum + table.capacity, 0)} total seats
                  </div>
                  <div className="text-xs text-slate-500">Configured dining capacity</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="p-6 pb-3">
              <CardTitle className="text-base font-semibold">Recent Pulse</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-6 pt-0 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <ReceiptText className="h-4 w-4 text-slate-400" />
                  Active orders
                </span>
                <span className="font-medium text-slate-950">{data?.stats.activeOrders ?? 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <TrendingUp className="h-4 w-4 text-slate-400" />
                  Revenue
                </span>
                <span className="font-medium text-slate-950">
                  {currencyFormatter.format(data?.stats.todaysRevenue ?? 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-600">
                  <RefreshCw className={cn("h-4 w-4 text-slate-400", isFetching && "animate-spin")} />
                  Last sync
                </span>
                <span className="font-medium text-slate-950">{updatedAt}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
