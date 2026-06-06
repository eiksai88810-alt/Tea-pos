import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { withAuthRoute } from "@/lib/routeHandler";
import { SocketEvent } from "@/types/socket";
import { getIO } from "@/lib/socket";

const updateStatusSchema = z.object({
  status: z.enum(["COOKING", "READY", "COMPLETED"]).optional(), // Order status
  itemId: z.string().optional(),
  itemStatus: z.enum(["COOKING", "READY"]).optional() // Item status
});

async function postHandler(req: NextRequest, context: any, user: any) {
  try {
    const { id: orderId } = await Promise.resolve(context.params);
    const bodyRaw = await req.json();
    const body = updateStatusSchema.parse(bodyRaw);

    if (body.itemId && body.itemStatus) {
      // Update specific item status
      const item = await prisma.orderItem.update({
        where: { id: body.itemId },
        data: { status: body.itemStatus }
      });
      
      // Check if all items are READY or DELIVERED
      const allItems = await prisma.orderItem.findMany({ where: { orderId } });
      const allReady = allItems.every((i: any) => i.status === "READY" || i.status === "DELIVERED");
      
      if (allReady) {
        const order = await prisma.order.update({
          where: { id: orderId },
          data: { status: "READY" },
          include: { table: true }
        });
        
        try {
          const io = getIO();
          if (io) {
            io.to("kitchen").emit(SocketEvent.ORDER_READY, { orderId, tableId: order.tableId || "" });
            if (order.tableId) {
               io.to(`table:${order.tableId}`).emit(SocketEvent.ORDER_READY, { orderId, tableId: order.tableId });
            }
          }
        } catch (e) {
          console.log("Socket not initialized yet");
        }
      }
      return NextResponse.json({ message: "Item status updated", item }, { status: 200 });
      
    } else if (body.status) {
      // Update order status
      const order = await prisma.order.update({
        where: { id: orderId },
        data: { status: body.status },
        include: { table: true }
      });

      // Also update all pending/cooking items if order is marked as ready
      if (body.status === "READY") {
        await prisma.orderItem.updateMany({
          where: { 
            orderId,
            status: { in: ["PENDING", "COOKING"] }
          },
          data: { status: "READY" }
        });

        try {
          const io = getIO();
          if (io) {
            io.to("kitchen").emit(SocketEvent.ORDER_READY, { orderId, tableId: order.tableId || "" });
            if (order.tableId) {
               io.to(`table:${order.tableId}`).emit(SocketEvent.ORDER_READY, { orderId, tableId: order.tableId });
            }
          }
        } catch (e) {
          console.log("Socket not initialized yet");
        }
      }

      return NextResponse.json({ message: "Order status updated", order }, { status: 200 });
    } else {
      return NextResponse.json({ message: "Invalid request body" }, { status: 400 });
    }
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Validation error", errors: (error as any).errors }, { status: 400 });
    }
    console.error("[Update Order Status API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const POST = withAuthRoute(postHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER"] }); // Kitchen staff uses admin dashboard
