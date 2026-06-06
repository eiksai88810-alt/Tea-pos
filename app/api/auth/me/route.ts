import { NextRequest, NextResponse } from "next/server";
import { AuthenticatedUser, withAuthRoute } from "../../../../lib/routeHandler";

async function handler(req: NextRequest, context: unknown, user: AuthenticatedUser) {
  void req;
  void context;

  return NextResponse.json({ user });
}

export const GET = withAuthRoute(handler);
