import { NextRequest, NextResponse } from "next/server";
import { activateUserPlanByEmail } from "@/lib/auth-store";
import { PlanId } from "@/lib/plans";

const VALID_PLANS: PlanId[] = ["free", "basic", "pro", "premium"];

export async function POST(request: NextRequest) {
  const configuredKey = process.env.ADMIN_API_KEY?.trim();

  if (!configuredKey) {
    return NextResponse.json(
      { error: "ADMIN_API_KEY is not configured." },
      { status: 503 }
    );
  }

  const providedKey = request.headers.get("x-admin-key")?.trim();
  if (!providedKey || providedKey !== configuredKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { email?: string; plan?: PlanId };
    if (!body.email || !body.plan || !VALID_PLANS.includes(body.plan)) {
      return NextResponse.json(
        { error: "Valid email and plan (free | basic | pro | premium) are required." },
        { status: 400 }
      );
    }

    const updated = await activateUserPlanByEmail(body.email, body.plan);
    if (!updated) {
      return NextResponse.json(
        { error: "No user found with that email address." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, user: updated }, { status: 200 });
  } catch (error) {
    console.error("Plan activation failed:", error);
    return NextResponse.json(
      { error: "Unable to update user plan." },
      { status: 500 }
    );
  }
}
