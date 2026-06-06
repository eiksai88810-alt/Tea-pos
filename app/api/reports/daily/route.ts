import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "../../../../lib/prisma";
import { withAuthRoute } from "../../../../lib/routeHandler";

const querySchema = z.object({
  date: z.string().optional() // YYYY-MM-DD
});

async function getHandler(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const parsedQuery = querySchema.parse({ date: url.searchParams.get("date") || undefined });
    
    // Set start and end of the day
    const targetDate = parsedQuery.date ? new Date(parsedQuery.date) : new Date();
    // Use local time bounds for the report
    const startDate = new Date(targetDate);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(targetDate);
    endDate.setHours(23, 59, 59, 999);

    // 1. Sales summary by payment method
    const payments = await prisma.payment.groupBy({
      by: ["method"],
      where: {
        status: "CONFIRMED",
        createdAt: { gte: startDate, lte: endDate }
      },
      _sum: { amount: true }
    });

    const salesSummary = payments.reduce((acc, curr) => {
      acc[curr.method] = curr._sum.amount || 0;
      return acc;
    }, {} as Record<string, number>);

    // 2. Waiter performance
    // Orders taken
    const ordersTaken = await prisma.order.groupBy({
      by: ["waiterId"],
      where: { createdAt: { gte: startDate, lte: endDate } },
      _count: { id: true }
    });

    // Items delivered
    const itemsDelivered = await prisma.orderItem.groupBy({
      by: ["deliveredBy"],
      where: {
        status: "DELIVERED",
        deliveredAt: { gte: startDate, lte: endDate },
        deliveredBy: { not: null }
      },
      _count: { id: true }
    });

    // Need waiter names
    const waiterIds = new Set([
      ...ordersTaken.map(o => o.waiterId),
      ...itemsDelivered.map(i => i.deliveredBy as string)
    ]);

    const waiters = await prisma.user.findMany({
      where: { id: { in: Array.from(waiterIds) } },
      select: { id: true, name: true }
    });
    const waiterMap = new Map(waiters.map(w => [w.id, w.name]));

    const waiterPerformance = Array.from(waiterIds).map(id => {
      const orders = ordersTaken.find(o => o.waiterId === id)?._count.id || 0;
      const items = itemsDelivered.find(i => i.deliveredBy === id)?._count.id || 0;
      return {
        waiterId: id,
        name: waiterMap.get(id) || "Unknown",
        ordersTaken: orders,
        itemsDelivered: items
      };
    });

    // 3. Kitchen performance
    const completedItems = await prisma.orderItem.findMany({
      where: {
        status: "DELIVERED",
        deliveredAt: { gte: startDate, lte: endDate }
      },
      include: { menuItem: true }
    });

    let totalPrepTimeMinutes = 0;
    let delayedOrdersCount = 0;

    completedItems.forEach(item => {
      if (item.deliveredAt) {
        const prepTimeMs = item.deliveredAt.getTime() - item.createdAt.getTime();
        const prepTimeMinutes = prepTimeMs / (1000 * 60);
        totalPrepTimeMinutes += prepTimeMinutes;

        if (prepTimeMinutes > item.menuItem.preparationTime) {
          delayedOrdersCount++;
        }
      }
    });

    const averagePrepTime = completedItems.length > 0 
      ? totalPrepTimeMinutes / completedItems.length 
      : 0;

    const kitchenPerformance = {
      averagePrepTimeMinutes: Math.round(averagePrepTime * 100) / 100,
      delayedItemsCount: delayedOrdersCount,
      totalCompletedItems: completedItems.length
    };

    // 4. Table turnover rate
    const totalTables = await prisma.table.count();
    const completedDineInOrders = await prisma.order.count({
      where: {
        type: "DINE_IN",
        status: "COMPLETED",
        completedAt: { gte: startDate, lte: endDate }
      }
    });

    const tableTurnoverRate = totalTables > 0 
      ? Math.round((completedDineInOrders / totalTables) * 100) / 100
      : 0;

    return NextResponse.json({
      date: startDate.toISOString().split("T")[0],
      salesSummary,
      waiterPerformance,
      kitchenPerformance,
      tableTurnoverRate: {
        rate: tableTurnoverRate,
        completedDineInOrders,
        totalTables
      }
    });

  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Validation error", errors: (error as any).errors }, { status: 400 });
    }
    console.error("[Get Daily Report API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const GET = withAuthRoute(getHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER"] });
