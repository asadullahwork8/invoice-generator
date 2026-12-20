import { NextRequest, NextResponse } from "next/server";
import { authenticateUser, SESSION_COOKIE_NAME } from "@/lib/auth-store";

export async function POST(request: NextRequest) {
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

    const { user, token } = await authenticateUser({ email, password });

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
    const message =
      error instanceof Error ? error.message : "Unable to sign in.";
    const status = message.includes("Invalid email or password") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
