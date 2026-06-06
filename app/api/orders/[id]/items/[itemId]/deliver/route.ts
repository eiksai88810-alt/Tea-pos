import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../../../../lib/prisma";
import { withAuthRoute } from "../../../../../../../lib/routeHandler";
import { SocketEvent } from "../../../../../../../types/socket";
import { getIO } from "../../../../../../../lib/socket";

async function postHandler(req: NextRequest, context: any, user: any) {
  try {
    const { id: orderId, itemId } = await Promise.resolve(context.params);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, table: true }
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    const item = order.items.find(i => i.id === itemId);
    if (!item) {
      return NextResponse.json({ message: "Item not found in order" }, { status: 404 });
    }

    const updatedItem = await prisma.$transaction(async (tx) => {
      const updated = await tx.orderItem.update({
        where: { id: itemId },
        data: {
          status: "DELIVERED",
          deliveredBy: user.userId,
          deliveredAt: new Date()
        }
      });

      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "DELIVER_ITEM",
          orderId: orderId,
          details: { itemId, itemName: item.menuItemId, previousStatus: item.status }
        }
      });

      const allItems = await tx.orderItem.findMany({ where: { orderId } });
      const allDelivered = allItems.every(i => i.status === "DELIVERED");

      if (allDelivered) {
         await tx.order.update({
           where: { id: orderId },
           data: { status: "COMPLETED" } // Waiter has delivered all items.
         });
      }

      return updated;
    });

    try {
      const io = getIO();
      if (io) {
        if (order.tableId) {
          io.to(`table:${order.tableId}`).emit(SocketEvent.ITEM_DELIVERED, { 
            orderId, 
            itemId, 
            waiterId: user.userId 
          });
        }
      }
    } catch (e) {
      console.log("Socket not initialized yet");
    }

    return NextResponse.json({ message: "Item delivered", item: updatedItem }, { status: 200 });

  } catch (error: any) {
    console.error("[Deliver Item API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

// Available for WAITER to mark items as delivered, ADMIN also has fallback access
export const POST = withAuthRoute(postHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
