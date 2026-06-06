import { NextRequest, NextResponse } from "next/server";
import { auditContext } from "./auditContext";
import { auth } from "./auth";
import prisma from "./prisma";

export type AuthenticatedUser = {
  userId: string;
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "MANAGER" | "COUNTER" | "WAITER";
};

export function withAuthRoute<TContext = unknown>(
  handler: (
    req: NextRequest,
    context: TContext,
    user: AuthenticatedUser,
  ) => Promise<NextResponse>,
  options?: { roles?: ("SUPER_ADMIN" | "MANAGER" | "COUNTER" | "WAITER")[] }
) {
  return async (req: NextRequest, context: TContext) => {
    const session = await auth.api.getSession({
      headers: req.headers,
    });

    if (!session) {
      return NextResponse.json({ message: "Invalid or expired token" }, { status: 401 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    if (!dbUser?.isActive) {
      return NextResponse.json({ message: "Account inactive" }, { status: 403 });
    }

    if (options?.roles && !options.roles.includes(dbUser.role)) {
      return NextResponse.json({ message: "Access denied: insufficient permissions" }, { status: 403 });
    }

    const user: AuthenticatedUser = {
      userId: dbUser.id,
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
    };

    return auditContext.run({ userId: user.userId }, () => {
      return handler(req, context, user);
    });
  };
}
