import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "../../../lib/prisma";
import { withAuthRoute } from "../../../lib/routeHandler";
import { SocketEvent } from "../../../types/socket";
import { getIO } from "../../../lib/socket";

const createOrderSchema = z.object({
  tableId: z.string().optional(),
  type: z.enum(["DINE_IN", "PARCEL"]),
  items: z.array(z.object({
    menuItemId: z.string(),
    quantity: z.number().int().min(1),
    notes: z.string().optional()
  })).min(1)
});

async function postHandler(req: NextRequest, context: any, user: any) {
  try {
    const bodyRaw = await req.json();
    const body = createOrderSchema.parse(bodyRaw);

    if (body.type === "DINE_IN" && !body.tableId) {
      return NextResponse.json({ message: "Table ID is required for DINE_IN orders" }, { status: 400 });
    }

    if (body.tableId) {
      const table = await prisma.table.findUnique({
        where: { id: body.tableId }
      });
      if (!table) {
        return NextResponse.json({ message: "Table not found" }, { status: 404 });
      }
      if (table.currentOrderId) {
        return NextResponse.json({ message: "Table already has an active order" }, { status: 400 });
      }
    }

    const menuItemIds = body.items.map(i => i.menuItemId);
    const menuItems = await prisma.menuItem.findMany({
      where: { id: { in: menuItemIds } }
    });

    const menuItemsMap = new Map(menuItems.map(item => [item.id, item]));

    let totalAmount = 0;
    for (const item of body.items) {
      const menuItem = menuItemsMap.get(item.menuItemId);
      if (!menuItem) {
        return NextResponse.json({ message: `Menu item not found: ${item.menuItemId}` }, { status: 400 });
      }
      totalAmount += menuItem.price * item.quantity;
    }

    const order = await prisma.$transaction(async (tx) => {
      const newOrder = await tx.order.create({
        data: {
          tableId: body.tableId,
          waiterId: user.userId,
          status: "PENDING",
          type: body.type,
          totalAmount,
          items: {
            create: body.items.map(item => ({
              menuItemId: item.menuItemId,
              quantity: item.quantity,
              price: menuItemsMap.get(item.menuItemId)!.price,
              notes: item.notes,
              status: "PENDING"
            }))
          }
        },
        include: {
          items: {
            include: {
              menuItem: true
            }
          }
        }
      });

      if (body.tableId) {
        await tx.table.update({
          where: { id: body.tableId },
          data: {
            status: "OCCUPIED",
            currentOrderId: newOrder.id
          }
        });
      }

      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "CREATE_ORDER",
          orderId: newOrder.id,
          details: { message: "Order created", totalAmount, type: body.type, items: body.items }
        }
      });

      return newOrder;
    });

    try {
      const io = getIO();
      if (io) {
        io.to("kitchen").emit(SocketEvent.ORDER_CREATED, order as any);
      }
    } catch (e) {
      console.log("Socket not initialized yet");
    }

    return NextResponse.json(order, { status: 201 });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Validation error", errors: (error as any).errors }, { status: 400 });
    }
    console.error("[Create Order API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const POST = withAuthRoute(postHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
