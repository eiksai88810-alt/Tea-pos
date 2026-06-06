import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";
import { withAuthRoute } from "../../../../lib/routeHandler";

async function getHandler(req: NextRequest, context: any, user: any) {
  try {
    const orders = await prisma.order.findMany({
      where: {
        status: {
          in: ["PENDING", "COOKING", "READY"]
        }
      },
      include: {
        items: {
          include: {
            menuItem: true
          }
        },
        table: true
      },
      orderBy: {
        createdAt: 'asc' // Oldest first (FIFO priority)
      }
    });

    const pendingOrders: any[] = [];
    const completedOrders: any[] = [];
    
    const now = new Date().getTime();

    for (const order of orders) {
      let isDelayed = false;
      
      const timeElapsed = Math.floor((now - new Date(order.createdAt).getTime()) / 60000); // in minutes
      
      const itemsWithPrep = order.items.map(item => {
        const prepTime = item.menuItem.preparationTime;
        const itemCreatedAt = new Date(item.createdAt).getTime();
        const itemElapsed = Math.floor((now - itemCreatedAt) / 60000);
        
        if (item.status === "PENDING" || item.status === "COOKING") {
          if (itemElapsed > prepTime) {
            isDelayed = true;
          }
        }
        
        return {
          ...item,
          timeElapsed: itemElapsed
        };
      });
      
      const orderData = {
        ...order,
        items: itemsWithPrep,
        timeElapsed,
        isDelayed
      };

      if (["PENDING", "COOKING"].includes(order.status)) {
        pendingOrders.push(orderData);
      } else {
        completedOrders.push(orderData);
      }
    }

    return NextResponse.json({
      pending: pendingOrders,
      completed: completedOrders
    });
  } catch (error) {
    console.error("[Kitchen Orders API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const GET = withAuthRoute(getHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
