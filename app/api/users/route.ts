import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../lib/prisma";
import { type AuthenticatedUser, withAuthRoute } from "../../../lib/routeHandler";
import { z } from "zod";
import bcrypt from "bcryptjs";

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional(),
  pin: z.string().optional(),
  employeeId: z.string().optional(),
  phoneNumber: z.string().optional(),
  shift: z.string().optional(),
  username: z.string().optional(),
  password: z.string().optional(),
  image: z.string().optional(),
  role: z.enum(["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"]),
});

async function getHandler(req: NextRequest, context: unknown, user: AuthenticatedUser) {
  // Only SUPER_ADMIN, MANAGER, COUNTER can list users.
  // counter cannot do admin management and waiter management, meaning counter cannot list users? Or just cannot create/edit/delete?
  // Let's say anyone can list users but UI will hide edit buttons. Or counter can't even see the list.
  if (user.role === "COUNTER") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
      pin: true,
      employeeId: true,
      phoneNumber: true,
      shift: true,
      username: true,
      image: true,
      sessions: {
        select: {
          id: true,
          userAgent: true,
          ipAddress: true,
          createdAt: true,
        }
      }
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ data: users }, { status: 200 });
}

async function postHandler(req: NextRequest, context: unknown, user: AuthenticatedUser) {
  if (user.role === "COUNTER") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  try {
    const body = createUserSchema.parse(await req.json());

    if (user.role === "MANAGER" && body.role !== "WAITER") {
      return NextResponse.json({ message: "Managers can only create waiters" }, { status: 403 });
    }

    let finalPin = body.pin?.replace(/\D/g, "").slice(0, 4);
    if (body.role === "WAITER" && !finalPin) {
      let isUnique = false;
      while (!isUnique) {
        finalPin = Math.floor(1000 + Math.random() * 9000).toString();
        const existing = await prisma.user.findUnique({ where: { pin: finalPin } });
        if (!existing) isUnique = true;
      }
    } else if (finalPin) {
      if (finalPin.length !== 4) {
        return NextResponse.json({ message: "PIN must be 4 digits" }, { status: 400 });
      }

      const existing = await prisma.user.findUnique({ where: { pin: finalPin } });
      if (existing) {
        return NextResponse.json({ message: "PIN is already in use" }, { status: 400 });
      }
    }

    if (body.username) {
      const existing = await prisma.user.findUnique({ where: { username: body.username } });
      if (existing) {
        return NextResponse.json({ message: "Username is already in use" }, { status: 400 });
      }
    }

    let hashedPassword = undefined;
    if (body.password) {
      hashedPassword = await bcrypt.hash(body.password, 10);
    }

    const newUser = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email || `${body.name.toLowerCase().replace(/\s/g, "")}@pos.local`,
        username: body.username,
        password: hashedPassword,
        image: body.image,
        pin: finalPin,
        employeeId: body.employeeId,
        phoneNumber: body.phoneNumber,
        shift: body.shift,
        role: body.role,
        isActive: true,
      },
    });

    const action = body.role === "WAITER" ? "MANAGE_WAITER" : "MANAGE_ADMIN";

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: action,
        details: { type: "CREATE", targetUserId: newUser.id, role: newUser.role },
      },
    });

    return NextResponse.json({
      id: newUser.id,
      name: newUser.name,
      role: newUser.role,
      isActive: newUser.isActive,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Validation error" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ message: "Internal error" }, { status: 500 });
  }
}

export const GET = withAuthRoute(getHandler, { roles: ["SUPER_ADMIN", "MANAGER", "COUNTER"] });
export const POST = withAuthRoute(postHandler, { roles: ["SUPER_ADMIN", "MANAGER"] });
