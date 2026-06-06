import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../../../lib/prisma";
import { withAuthRoute } from "../../../../../../lib/routeHandler";

async function postHandler(req: NextRequest, context: any, user: any) {
  try {
    const { id: orderId } = await Promise.resolve(context.params);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true }
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    const pendingPayment = order.payments.find(p => p.status === "PENDING");
    if (!pendingPayment) {
      return NextResponse.json({ message: "No pending payment to cancel" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      // Delete the pending payment to "cancel" the request
      await tx.payment.delete({
        where: { id: pendingPayment.id }
      });

      // Optionally, we could add an audit log for cancellation
      await tx.auditLog.create({
        data: {
          userId: user.userId,
          action: "MODIFY_ORDER", // Or a new PAYMENT_CANCEL action if it existed
          orderId,
          details: { message: "Pending payment request cancelled", paymentId: pendingPayment.id }
        }
      });
    });

    return NextResponse.json({ message: "Payment request cancelled successfully" }, { status: 200 });

  } catch (error: any) {
    console.error("[Payment Cancel API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const POST = withAuthRoute(postHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER"] });
