import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";
import { type AuthenticatedUser, withAuthRoute } from "../../../../lib/routeHandler";
import bcrypt from "bcryptjs";

async function patchHandler(req: NextRequest, context: { params: Promise<{ id: string }> }, user: AuthenticatedUser) {
  const { id } = await context.params;

  if (typeof id !== "string") {
    return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
  }

  const { name, email, username, password, image, pin, employeeId, phoneNumber, shift, role, isActive } = await req.json();
  const normalizedPin = typeof pin === "string" ? pin.replace(/\D/g, "").slice(0, 4) : pin;
  
  const targetUser = await prisma.user.findUnique({ where: { id } });
  if (!targetUser) return NextResponse.json({ message: "Not found" }, { status: 404 });

  if (user.role === "MANAGER") {
    if (targetUser.role !== "WAITER" || (role && role !== "WAITER")) {
      return NextResponse.json({ message: "Managers can only manage waiters" }, { status: 403 });
    }
  }

  if (normalizedPin && normalizedPin.length !== 4) {
    return NextResponse.json({ message: "PIN must be 4 digits" }, { status: 400 });
  }

  if (normalizedPin && normalizedPin !== targetUser.pin) {
    const existing = await prisma.user.findUnique({ where: { pin: normalizedPin } });
    if (existing) {
      return NextResponse.json({ message: "PIN is already in use" }, { status: 400 });
    }
  }

  if (username && username !== targetUser.username) {
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json({ message: "Username is already in use" }, { status: 400 });
    }
  }

  let hashedPassword = undefined;
  if (password) {
    hashedPassword = await bcrypt.hash(password, 10);
  }

  const updatedUser = await prisma.user.update({
    where: { id },
    data: {
      name,
      email,
      username,
      ...(hashedPassword && { password: hashedPassword }),
      image,
      pin: normalizedPin,
      employeeId,
      phoneNumber,
      shift,
      role,
      isActive,
    },
  });

  const action = updatedUser.role === "WAITER" ? "MANAGE_WAITER" : "MANAGE_ADMIN";
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: action,
      details: { type: "UPDATE", targetUserId: updatedUser.id, role: updatedUser.role },
    },
  });

  return NextResponse.json({
    id: updatedUser.id,
    name: updatedUser.name,
    role: updatedUser.role,
    isActive: updatedUser.isActive,
  }, { status: 200 });
}

async function deleteHandler(req: NextRequest, context: { params: Promise<{ id: string }> }, user: AuthenticatedUser) {
  const { id } = await context.params;

  if (typeof id !== "string") {
    return NextResponse.json({ message: "Invalid ID" }, { status: 400 });
  }

  const targetUser = await prisma.user.findUnique({ where: { id } });
  if (!targetUser) return NextResponse.json({ message: "Not found" }, { status: 404 });

  if (user.role === "MANAGER" && targetUser.role !== "WAITER") {
    return NextResponse.json({ message: "Managers can only manage waiters" }, { status: 403 });
  }

  await prisma.user.delete({
    where: { id },
  });
  
  const action = targetUser.role === "WAITER" ? "MANAGE_WAITER" : "MANAGE_ADMIN";
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: action,
      details: { type: "DELETE", targetUserId: id, role: targetUser.role },
    },
  });
  
  return new NextResponse(null, { status: 204 });
}

export const PATCH = withAuthRoute(patchHandler, { roles: ["SUPER_ADMIN", "MANAGER"] });
export const DELETE = withAuthRoute(deleteHandler, { roles: ["SUPER_ADMIN", "MANAGER"] });
