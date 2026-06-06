import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "../../../../../../lib/prisma";
import { withAuthRoute } from "../../../../../../lib/routeHandler";
import { SocketEvent } from "../../../../../../types/socket";
import { getIO } from "../../../../../../lib/socket";

const requestPaymentSchema = z.object({
  method: z.enum(["CASH", "CARD", "UPI"]),
});

async function postHandler(req: NextRequest, context: any, user: any) {
  try {
    const { id: orderId } = await Promise.resolve(context.params);
    const bodyRaw = await req.json();
    const body = requestPaymentSchema.parse(bodyRaw);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true }
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    if (order.status === "COMPLETED") {
      return NextResponse.json({ message: "Order is already completed" }, { status: 400 });
    }

    // Check if there is already a pending payment
    const existingPendingPayment = order.payments.find(p => p.status === "PENDING");
    if (existingPendingPayment) {
      return NextResponse.json({ message: "Payment already requested" }, { status: 400 });
    }

    const payment = await prisma.$transaction(async (tx) => {
      const newPayment = await tx.payment.create({
        data: {
          orderId,
          amount: order.totalAmount,
          method: body.method,
          status: "PENDING",
          initiatedBy: user.userId
        }
      });

      // Update order to block further modifications (we use paymentStatus = PENDING conceptually)
      // Since it's already PENDING by default, we just ensure it's saved.
      // But let's log the audit action
      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "PAYMENT_INIT",
          orderId,
          details: { amount: order.totalAmount, method: body.method, paymentId: newPayment.id }
        }
      });

      return newPayment;
    });

    try {
      const io = getIO();
      if (io) {
        io.to("kitchen").emit(SocketEvent.PAYMENT_REQUESTED, { 
          orderId, 
          amount: payment.amount, 
          method: payment.method 
        });
      }
    } catch (e) {
      console.log("Socket not initialized yet");
    }

    return NextResponse.json({ message: "Payment requested", payment }, { status: 201 });

  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Validation error", errors: (error as any).errors }, { status: 400 });
    }
    console.error("[Payment Request API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const POST = withAuthRoute(postHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
