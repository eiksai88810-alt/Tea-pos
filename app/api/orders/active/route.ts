import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";
import { withAuthRoute } from "../../../../lib/routeHandler";

async function getHandler(req: NextRequest, context: any, user: any) {
  try {
    const { searchParams } = new URL(req.url);
    const tableId = searchParams.get("tableId");
    const waiterId = searchParams.get("waiterId");
    const status = searchParams.get("status");

    const whereClause: any = {
      status: { not: "COMPLETED" }
    };

    if (tableId) whereClause.tableId = tableId;
    if (waiterId) whereClause.waiterId = waiterId;
    if (status) {
      whereClause.status = status;
    }

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        items: {
          include: {
            menuItem: true
          }
        },
        table: true,
        waiter: {
          select: { id: true, name: true }
        }
      },
      orderBy: { createdAt: "asc" }
    });

    const now = new Date();

    const enhancedOrders = orders.map(order => {
      const enhancedItems = order.items.map(item => {
        let isDelayed = false;
        
        if (item.status === "PENDING" || item.status === "COOKING") {
          const prepTimeMinutes = item.menuItem.preparationTime;
          const itemAgeMinutes = (now.getTime() - new Date(item.createdAt).getTime()) / (1000 * 60);
          
          if (itemAgeMinutes > prepTimeMinutes) {
            isDelayed = true;
          }
        }

        return {
          ...item,
          isDelayed
        };
      });

      return {
        ...order,
        items: enhancedItems
      };
    });

    return NextResponse.json(enhancedOrders, { status: 200 });
  } catch (error) {
    console.error("[Get Active Orders API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const GET = withAuthRoute(getHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
