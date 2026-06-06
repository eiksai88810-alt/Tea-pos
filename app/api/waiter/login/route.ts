import { NextRequest, NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { pin } = await req.json();

    if (typeof pin !== "string") {
      return NextResponse.json({ message: "PIN is required" }, { status: 400 });
    }

    const normalizedPin = pin.replace(/\D/g, "").slice(0, 4);

    if (normalizedPin.length !== 4) {
      return NextResponse.json({ message: "PIN must be 4 digits" }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: {
        pin: normalizedPin,
        role: "WAITER",
        isActive: true,
      },
    });

    if (!user) {
      return NextResponse.json({ message: "Invalid PIN or inactive user" }, { status: 401 });
    }

    // Delete existing sessions to enforce "One pin can only be used on one Mobile"
    await prisma.session.deleteMany({
      where: { userId: user.id },
    });

    // Create a new session
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000); // 8 hours

    const userAgent = req.headers.get("user-agent") || "Mobile App";
    const ipAddress = req.headers.get("x-forwarded-for") || "Unknown IP";

    const session = await prisma.session.create({
      data: {
        token,
        expiresAt,
        userId: user.id,
        userAgent,
        ipAddress,
      },
    });

    return NextResponse.json({
      token: session.token,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Waiter login error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
