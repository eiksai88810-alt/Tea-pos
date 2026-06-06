import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";
import { withAuthRoute } from "../../../../lib/routeHandler";

async function deleteHandler(req: NextRequest, context: { params: Promise<{ id: string }> }, user: any) {
  const { id } = await context.params;

  if (typeof id !== "string") {
    return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
  }

  const session = await prisma.session.findUnique({
    where: { id },
    include: { user: true },
  });

  if (!session) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  if (user.role === "MANAGER" && session.user.role !== "WAITER") {
    return NextResponse.json({ message: "Managers can only manage waiter sessions" }, { status: 403 });
  }

  await prisma.session.delete({
    where: { id },
  });

  return new NextResponse(null, { status: 204 });
}

export const DELETE = withAuthRoute(deleteHandler, { roles: ["SUPER_ADMIN", "MANAGER"] });
