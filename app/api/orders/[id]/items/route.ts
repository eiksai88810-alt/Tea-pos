import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "../../../../../lib/prisma";
import { withAuthRoute } from "../../../../../lib/routeHandler";
import { SocketEvent } from "../../../../../types/socket";
import { getIO } from "../../../../../lib/socket";

const patchOrderItemsSchema = z.object({
  items: z.array(z.object({
    id: z.string().optional(),
    menuItemId: z.string(),
    quantity: z.number().int().min(1),
    notes: z.string().optional()
  })).min(1)
});

async function patchHandler(req: NextRequest, context: { params: Promise<{ id: string }> }, user: any) {
  const { id: orderId } = await context.params;

  try {
    const bodyRaw = await req.json();
    const body = patchOrderItemsSchema.parse(bodyRaw);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true }
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    if (order.status !== "PENDING" && order.status !== "COOKING") {
      return NextResponse.json({ message: `Cannot modify order with status ${order.status}` }, { status: 400 });
    }

    const menuItemIds = body.items.map(i => i.menuItemId);
    const menuItems = await prisma.menuItem.findMany({
      where: { id: { in: menuItemIds } }
    });
    const menuItemsMap = new Map(menuItems.map(item => [item.id, item]));

    let additionalAmount = 0;
    const diff: any[] = [];
    const operations: any[] = [];

    for (const reqItem of body.items) {
      const menuItem = menuItemsMap.get(reqItem.menuItemId);
      if (!menuItem) {
        return NextResponse.json({ message: `Menu item not found: ${reqItem.menuItemId}` }, { status: 400 });
      }

      if (reqItem.id) {
        const existingItem = order.items.find(i => i.id === reqItem.id);
        if (!existingItem) {
          return NextResponse.json({ message: `Order item not found: ${reqItem.id}` }, { status: 400 });
        }
        if (reqItem.quantity < existingItem.quantity) {
          return NextResponse.json({ message: "Cannot decrease quantity (cannot delete items)" }, { status: 400 });
        }
        if (reqItem.quantity > existingItem.quantity) {
          const addedQty = reqItem.quantity - existingItem.quantity;
          additionalAmount += addedQty * menuItem.price;
          operations.push(
            prisma.orderItem.update({
              where: { id: existingItem.id },
              data: {
                quantity: reqItem.quantity,
                notes: reqItem.notes ?? existingItem.notes
              }
            })
          );
          diff.push({
            action: "UPDATE",
            itemId: existingItem.id,
            menuItemName: menuItem.name,
            oldQuantity: existingItem.quantity,
            newQuantity: reqItem.quantity
          });
        }
      } else {
        additionalAmount += reqItem.quantity * menuItem.price;
        operations.push(
          prisma.orderItem.create({
            data: {
              orderId: order.id,
              menuItemId: reqItem.menuItemId,
              quantity: reqItem.quantity,
              price: menuItem.price,
              notes: reqItem.notes,
              status: "PENDING"
            }
          })
        );
        diff.push({
          action: "ADD",
          menuItemName: menuItem.name,
          quantity: reqItem.quantity
        });
      }
    }

    if (operations.length === 0) {
      return NextResponse.json({ message: "No changes made", order }, { status: 200 });
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      await Promise.all(operations);

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          totalAmount: { increment: additionalAmount }
        },
        include: {
          items: {
            include: { menuItem: true }
          }
        }
      });

      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "MODIFY_ORDER",
          orderId: order.id,
          details: { diff, additionalAmount }
        }
      });

      return updated;
    });

    try {
      const io = getIO();
      if (io) {
        io.to("kitchen").emit(SocketEvent.ORDER_UPDATED, updatedOrder as any);
      }
    } catch (e) {
      console.log("Socket not initialized yet");
    }

    return NextResponse.json(updatedOrder, { status: 200 });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Validation error", errors: (error as any).errors }, { status: 400 });
    }
    console.error("[Update Order Items API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const PATCH = withAuthRoute(patchHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
