import { NextResponse } from "next/server";
import { getCurrentUserFromCookies } from "@/lib/auth-store";
import { listUserHistoryInvoices } from "@/lib/invoice-store";
import { isPaidPlan } from "@/lib/plans";

export async function GET() {
  try {
    const user = await getCurrentUserFromCookies();

    if (!user || !isPaidPlan(user.plan)) {
      return NextResponse.json(
        {
          code: "PLAN_REQUIRED",
          error:
            "You are a free user. You cannot access Invoice History before purchasing a plan.",
        },
        { status: 403 }
      );
    }

    const invoices = await listUserHistoryInvoices(user.id, 50);
    return NextResponse.json(
      { invoices },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("History fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to load invoice history." },
      { status: 500 }
    );
  }
}
