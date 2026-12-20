import { NextRequest, NextResponse } from "next/server";
import { authenticateUser, SESSION_COOKIE_NAME } from "@/lib/auth-store";
import { getClientIp } from "@/lib/ip";

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const { user, token } = await authenticateUser({
      email,
      password,
      clientIp,
      userAgent,
    });

    const response = NextResponse.json({ user }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    const rawMessage =
      error instanceof Error ? error.message : "Unable to sign in.";
    if (rawMessage.startsWith("ACCOUNT_BLOCKED:")) {
      return NextResponse.json(
        { error: rawMessage.replace("ACCOUNT_BLOCKED:", "").trim() },
        { status: 403 }
      );
    }
    const status = rawMessage.includes("Invalid email or password") ? 401 : 500;
    return NextResponse.json({ error: rawMessage }, { status });
  }
}
