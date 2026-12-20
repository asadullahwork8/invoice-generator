import { NextResponse } from "next/server";
import { getCurrentUserFromCookies } from "@/lib/auth-store";

export async function GET() {
  try {
    const user = await getCurrentUserFromCookies();
    return NextResponse.json(
      { user },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Auth check failed:", error);
    return NextResponse.json({ user: null }, { status: 200 });
  }
}
