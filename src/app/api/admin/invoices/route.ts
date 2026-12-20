import { NextRequest, NextResponse } from "next/server";
import { listStoredInvoicesForAdmin } from "@/lib/invoice-store";

export async function GET(request: NextRequest) {
  const configuredKey = process.env.ADMIN_API_KEY?.trim();

  if (!configuredKey) {
    return NextResponse.json(
      {
        error:
          "Admin API is disabled because ADMIN_API_KEY is not configured. View invoices directly in MongoDB Atlas or set ADMIN_API_KEY.",
      },
      { status: 503 }
    );
  }

  const providedKey = request.headers.get("x-admin-key")?.trim();
  if (!providedKey || providedKey !== configuredKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || "50");
    const invoices = await listStoredInvoicesForAdmin(
      Number.isFinite(limitParam) ? limitParam : 50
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
