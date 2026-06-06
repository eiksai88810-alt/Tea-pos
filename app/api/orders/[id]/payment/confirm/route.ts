import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../../../lib/prisma";
import { withAuthRoute } from "../../../../../../lib/routeHandler";
import { SocketEvent } from "../../../../../../types/socket";
import { getIO } from "../../../../../../lib/socket";

async function postHandler(req: NextRequest, context: any, user: any) {
  try {
    const { id: orderId } = await Promise.resolve(context.params);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true, items: { include: { menuItem: true } } }
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    const pendingPayment = order.payments.find(p => p.status === "PENDING");
    if (!pendingPayment) {
      return NextResponse.json({ message: "No pending payment found for this order" }, { status: 400 });
    }

    const updatedData = await prisma.$transaction(async (tx) => {
      // Update Payment
      const payment = await tx.payment.update({
        where: { id: pendingPayment.id },
        data: {
          status: "CONFIRMED",
          confirmedBy: user.userId
        }
      });

      // Update Order
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: "COMPLETED",
          paymentStatus: "CONFIRMED",
          completedAt: new Date()
        },
        include: { items: { include: { menuItem: true } } }
      });

      // Update Table to AVAILABLE
      if (order.tableId) {
        await tx.table.update({
          where: { id: order.tableId },
          data: {
            status: "AVAILABLE",
            currentOrderId: null
          }
        });
      }

      // Audit Log
      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "PAYMENT_CONFIRM",
          orderId,
          details: { paymentId: payment.id, amount: payment.amount }
        }
      });

      return { order: updatedOrder, payment };
    });

    try {
      const io = getIO();
      if (io) {
        if (order.tableId) {
          io.to(`table:${order.tableId}`).emit(SocketEvent.PAYMENT_CONFIRMED, { 
            orderId, 
            paymentId: updatedData.payment.id 
          });
        }
        // Also emit to kitchen/admin so they know it's completed
        io.to("kitchen").emit(SocketEvent.PAYMENT_CONFIRMED, { 
          orderId, 
          paymentId: updatedData.payment.id 
        });
      }
    } catch (e) {
      console.log("Socket not initialized yet");
    }

    return NextResponse.json({ 
      message: "Payment confirmed", 
      receipt: {
        order: updatedData.order,
        payment: updatedData.payment
      } 
    }, { status: 200 });

  } catch (error: any) {
    console.error("[Payment Confirm API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const POST = withAuthRoute(postHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER"] });
