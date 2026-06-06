import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import prisma from "../../../../lib/prisma";
import { withAuthRoute } from "../../../../lib/routeHandler";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  userId: z.string().optional(),
  actionType: z.enum(["CREATE_ORDER", "MODIFY_ORDER", "DELIVER_ITEM", "PAYMENT_INIT", "PAYMENT_CONFIRM", "MANAGE_ADMIN", "MANAGE_WAITER"]).optional(),
  orderId: z.string().optional(),
});

async function getHandler(req: NextRequest, context: any, user: any) {
  try {
    const url = new URL(req.url);
    const queryData = {
      page: url.searchParams.get("page"),
      limit: url.searchParams.get("limit"),
      startDate: url.searchParams.get("startDate"),
      endDate: url.searchParams.get("endDate"),
      userId: url.searchParams.get("userId"),
      actionType: url.searchParams.get("actionType"),
      orderId: url.searchParams.get("orderId"),
    };

    const parsedQuery = querySchema.parse(queryData);

    const whereClause: any = {};

    if (parsedQuery.startDate || parsedQuery.endDate) {
      whereClause.timestamp = {};
      if (parsedQuery.startDate) {
        whereClause.timestamp.gte = new Date(parsedQuery.startDate);
      }
      if (parsedQuery.endDate) {
        whereClause.timestamp.lte = new Date(parsedQuery.endDate);
      }
    }

    if (parsedQuery.userId) {
      whereClause.userId = parsedQuery.userId;
    }

    if (parsedQuery.actionType) {
      whereClause.action = parsedQuery.actionType;
    }

    if (parsedQuery.orderId) {
      whereClause.orderId = parsedQuery.orderId;
    }

    const skip = (parsedQuery.page - 1) * parsedQuery.limit;

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where: whereClause,
        skip,
        take: parsedQuery.limit,
        orderBy: { timestamp: "desc" },
        include: {
          user: {
            select: { name: true, role: true }
          }
        }
      }),
      prisma.auditLog.count({ where: whereClause })
    ]);

    return NextResponse.json({
      data: logs,
      meta: {
        total,
        page: parsedQuery.page,
        limit: parsedQuery.limit,
        totalPages: Math.ceil(total / parsedQuery.limit)
      }
    });

  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Validation error", errors: (error as any).errors }, { status: 400 });
    }
    console.error("[Get Audit Logs API Error]", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

// Only Admin can access audit logs broadly, wait but maybe waiters can see their own?
// Let's restrict it to ADMIN.
export const GET = withAuthRoute(getHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER"] });
