import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { Resend } from "resend";
import prisma from "./prisma";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

function logDevelopmentOtp(email: string, otp: string) {
  console.info(`[Auth] Admin OTP for ${email}: ${otp}`);
}

export async function sendAdminOtpEmail(email: string, otp: string) {
  const from = process.env.RESEND_FROM_EMAIL || "POS Admin <onboarding@resend.dev>";

  if (!resend) {
    if (process.env.NODE_ENV !== "production") {
      logDevelopmentOtp(email, otp);
      return;
    }

    throw new Error("RESEND_API_KEY is required to send admin login OTP emails.");
  }

    try {
      const { error } = await resend.emails.send({
        from,
        to: email,
        subject: "Your POS admin login code",
        html: `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#1e293b;max-width:480px;margin:0 auto;padding:20px">
            <div style="background:linear-gradient(135deg,#6366f1 0%,#10b981 100%);border-radius:20px;padding:30px;text-align:center;margin-bottom:25px">
              <div style="background:rgba(255,255,255,0.15);border-radius:15px;padding:20px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,0.2)">
                <h2 style="color:white;margin:0 0 15px 0;font-weight:700;font-size:24px">POS Admin</h2>
                <p style="color:rgba(255,255,255,0.9);margin:0;font-size:16px">Secure Login Code</p>
              </div>
            </div>
            <p style="font-size:16px;margin-bottom:20px">Your 6-digit login code is:</p>
            <div style="background:linear-gradient(135deg,#f8fafc 0%,#e2e8f0 100%);border-radius:16px;padding:20px;text-align:center;margin:25px 0;border:1px solid #e2e8f0">
              <p style="font-size:32px;font-weight:800;letter-spacing:8px;color:#1e293b;margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:linear-gradient(135deg,#6366f1 0%,#10b981 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text">${otp}</p>
            </div>
            <p style="font-size:14px;color:#64748b;margin-bottom:25px">This code expires in 5 minutes for security reasons.</p>
            <div style="text-align:center">
              <a href="#" style="display:inline-block;background:linear-gradient(135deg,#6366f1 0%,#10b981 100%);color:white;text-decoration:none;padding:12px 24px;border-radius:12px;font-weight:600;font-size:14px;transition:all 0.3s ease;box-shadow:0 4px 12px rgba(99,102,241,0.3)">Verify Identity</a>
            </div>
            <hr style="border:none;border-top:1px solid #e2e8f0;margin:25px 0">
            <p style="font-size:12px;color:#94a3b8;text-align:center">
              If you didn't request this code, please ignore this email.<br>
              This is an automated message, please do not reply.
            </p>
          </div>
        `,
      });

    if (error) {
      throw new Error(error.message);
    }
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[Auth] Unable to send admin OTP email with Resend. Falling back to console OTP.", error);
      logDevelopmentOtp(email, otp);
      return;
    }

    throw error;
  }
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET || process.env.JWT_SECRET || "pos-secret-key-change-me",
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "WAITER",
        input: false,
      },
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 8,
    updateAge: 60 * 30,
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      disableSignUp: true,
      allowedAttempts: 3,
      resendStrategy: "reuse",
      async sendVerificationOTP({ email, otp, type }) {
        if (type === "sign-in") {
          await sendAdminOtpEmail(email, otp);
        }
      },
    }),
    nextCookies(),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
