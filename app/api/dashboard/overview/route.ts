import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";
import { withAuthRoute } from "../../../../lib/routeHandler";

async function getHandler(req: NextRequest, context: unknown, user: unknown) {
  void req;
  void context;
  void user;

  try {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    const [tables, activeOrders, pendingPayments, revenue] = await Promise.all([
      prisma.table.findMany({
        include: {
          currentOrder: {
            include: {
              payments: {
                where: { status: "PENDING" },
              },
              waiter: {
                select: { id: true, name: true },
              },
            },
          },
        },
        orderBy: { number: "asc" },
      }),
      prisma.order.findMany({
        where: { status: { not: "COMPLETED" } },
        include: {
          items: {
            include: { menuItem: true },
          },
        },
      }),
      prisma.payment.count({
        where: { status: "PENDING" },
      }),
      prisma.payment.aggregate({
        where: {
          status: "CONFIRMED",
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
        _sum: { amount: true },
      }),
    ]);

    const delayedOrders = activeOrders.filter((order) =>
      order.items.some((item) => {
        if (item.status !== "PENDING" && item.status !== "COOKING") return false;
        const elapsedMinutes =
          (now.getTime() - new Date(item.createdAt).getTime()) / (1000 * 60);
        return elapsedMinutes > item.menuItem.preparationTime;
      }),
    ).length;

    const tableSummaries = tables.map((table) => {
      const pendingPayment = table.currentOrder?.payments?.[0];
      const dashboardStatus = pendingPayment
        ? "PAYMENT_PENDING"
        : table.currentOrder || table.status === "OCCUPIED"
          ? "OCCUPIED"
          : table.status;

      return {
        id: table.id,
        number: table.number,
        capacity: table.capacity,
        status: dashboardStatus,
        orderId: table.currentOrderId,
        waiterName: table.currentOrder?.waiter?.name ?? null,
        totalAmount: table.currentOrder?.totalAmount ?? 0,
        paymentMethod: pendingPayment?.method ?? null,
      };
    });

    return NextResponse.json({
      tables: tableSummaries,
      stats: {
        activeOrders: activeOrders.length,
        pendingPayments,
        delayedOrders,
        todaysRevenue: revenue._sum.amount ?? 0,
      },
      updatedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("[Dashboard Overview API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const GET = withAuthRoute(getHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
