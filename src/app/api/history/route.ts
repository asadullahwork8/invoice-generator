import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      code: "PLAN_REQUIRED",
      error:
        "You are a free user. You cannot access Invoice History before purchasing a plan.",
    },
    { status: 403 }
  );
}
