import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../../lib/prisma";
import { withAuthRoute } from "../../../../../lib/routeHandler";

const TAX_RATE = 0.05; // 5% tax

async function getHandler(req: NextRequest, context: { params: Promise<{ id: string }> }, user: any) {
  const { id: orderId } = await context.params;

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            menuItem: true
          }
        },
        table: true,
        waiter: { select: { name: true } }
      }
    });

    if (!order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    let subtotal = 0;
    const itemDetails = order.items.map(item => {
      const itemTotal = item.quantity * item.price;
      subtotal += itemTotal;
      return {
        name: item.menuItem.name,
        quantity: item.quantity,
        price: item.price,
        total: itemTotal
      };
    });

    const taxAmount = subtotal * TAX_RATE;
    const grandTotal = subtotal + taxAmount;

    const bill = {
      orderId: order.id,
      tableNumber: order.table?.number || "N/A",
      orderType: order.type,
      waiterName: order.waiter.name,
      date: order.createdAt,
      items: itemDetails,
      summary: {
        subtotal,
        taxRate: TAX_RATE,
        taxAmount,
        grandTotal
      }
    };

    return NextResponse.json(bill, { status: 200 });
  } catch (error) {
    console.error("[Get Order Bill API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export const GET = withAuthRoute(getHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"] });
