import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth, sendAdminOtpEmail } from "@/lib/auth";
import prisma from "@/lib/prisma";

import { UserRole } from "@/app/generated/prisma/enums";

const requestOtpSchema = z.object({
  email: z.string().email(),
});

export async function POST(req: NextRequest) {
  try {
    const body = requestOtpSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();

    const admin = await prisma.user.findFirst({
      where: {
        email,
        role: { in: [UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.COUNTER] },
        isActive: true,
      },
      select: { id: true },
    });

    if (!admin) {
      return NextResponse.json(
        { message: "No active admin account found for this email." },
        { status: 404 },
      );
    }

    await prisma.verification.deleteMany({
      where: {
        identifier: `sign-in-otp-${email}`,
      },
    });
    const otp = await auth.api.createVerificationOTP({
      body: {
        email,
        type: "sign-in",
      },
    });

    await sendAdminOtpEmail(email, otp);

    return NextResponse.json({ message: "OTP sent" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ message: "Enter a valid admin email." }, { status: 400 });
    }

    console.error("[Admin Request OTP Error]", error);
    return NextResponse.json({ message: "Unable to send OTP." }, { status: 500 });
  }
}
