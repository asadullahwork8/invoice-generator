import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import {
  getAdminOverviewStats,
  listSubscriptionRequestsForAdmin,
} from "@/lib/auth-store";
import { listStoredInvoicesForAdmin } from "@/lib/invoice-store";
import { getSystemSettings } from "@/lib/settings-store";

export async function GET(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [stats, settings, requests, invoices] = await Promise.all([
      getAdminOverviewStats(),
      getSystemSettings(),
      listSubscriptionRequestsForAdmin(),
      listStoredInvoicesForAdmin(10),
    ]);

    return NextResponse.json(
      {
        stats,
        settings,
        recentPendingRequests: requests
          .filter((r) => r.status === "pending")
          .slice(0, 6),
        recentInvoices: invoices.slice(0, 8),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Admin overview failed:", error);
    return NextResponse.json(
      { error: "Unable to load admin overview." },
      { status: 500 }
    );
  }
}
