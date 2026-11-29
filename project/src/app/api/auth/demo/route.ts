import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveMembership } from "@/lib/auth/membership";
import { createSession } from "@/lib/auth/session";
import { attachSessionCookie } from "@/lib/auth/cookies";
import { ensureDemoAccountExists, DEMO_EMAIL } from "@/lib/auth/demoAccount";
import { rateLimit, rateLimitResponse, getClientIp } from "@/lib/rateLimit";
import { audit } from "@/lib/audit";

/**
 * POST /api/auth/demo
 * One-click sign-in to the shared Unified Live Demo workspace.
 * Rate-limited per IP so concurrent visitors do not block each other.
 */
export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipLimit = rateLimit(`demo-login:ip:${ip}`, 15, 5 * 60 * 1000);
    if (!ipLimit.allowed) return rateLimitResponse(ipLimit);

    await ensureDemoAccountExists();

    const user = await prisma.user.findUnique({
      where: { email: DEMO_EMAIL.toLowerCase() },
    });

    if (!user || !user.isApproved || user.status?.toUpperCase() !== "ACTIVE") {
      return NextResponse.json(
        { success: false, message: "Demo workspace is currently unavailable." },
        { status: 503 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const membership = await resolveMembership(user.id);
    if (!membership || membership.orgStatus === "suspended") {
      return NextResponse.json(
        { success: false, message: "Demo workspace is currently unavailable." },
        { status: 503 }
      );
    }

    const { token } = await createSession(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        organizationId: membership.organizationId,
        orgRole: membership.orgRole,
        orgStatus: membership.orgStatus,
        platformRole: user.platformRole,
      },
      {
        ip: ip === "unknown" ? null : ip,
        userAgent: req.headers.get("user-agent"),
      }
    );

    const res = NextResponse.json({
      success: true,
      message: "Welcome to the live demo workspace!",
      organization: {
        id: membership.organizationId,
        name: membership.orgName,
        slug: membership.orgSlug,
        role: membership.orgRole,
        status: membership.orgStatus,
      },
    });

    await audit(
      {
        userId: user.id,
        email: user.email,
        organizationId: membership.organizationId,
      },
      req,
      "login.success",
      "User",
      user.id,
      { demo: true }
    );

    return attachSessionCookie(res, token);
  } catch (error) {
    console.error("Demo login error:", error);
    return NextResponse.json(
      { success: false, message: "Unable to launch demo. Please try again." },
      { status: 500 }
    );
  }
}
