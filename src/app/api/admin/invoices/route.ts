import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { listStoredInvoicesForAdmin } from "@/lib/invoice-store";

export async function GET(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || "100");
    const invoices = await listStoredInvoicesForAdmin(
      Number.isFinite(limitParam) ? limitParam : 100
    );

    return NextResponse.json(
      { count: invoices.length, invoices },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Admin invoice fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to fetch stored invoices." },
      { status: 500 }
    );
  }
}
