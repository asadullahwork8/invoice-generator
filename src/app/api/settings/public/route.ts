import { connection, NextResponse } from "next/server";
import { getSystemSettings } from "@/lib/settings-store";

export async function GET() {
  await connection();
  try {
    const settings = await getSystemSettings();
    return NextResponse.json(
      {
        freeDailyLimit: settings.freeDailyLimit,
        plans: settings.plans,
        disabledTemplates: settings.disabledTemplates,
        paymentAccounts: settings.paymentAccounts.filter((a) => a.enabled),
        updatedAt: settings.updatedAt,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  } catch (error) {
    console.error("Failed to fetch public settings:", error);
    return NextResponse.json(
      { error: "Unable to load application settings." },
      { status: 500 }
    );
  }
}
