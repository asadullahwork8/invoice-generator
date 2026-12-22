import { NextRequest, NextResponse } from "next/server";
import { getSharedInvoiceByShareId } from "@/lib/invoice-store";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ shareId: string }> }
) {
  const { shareId } = await context.params;
  const skipTrack = request.nextUrl.searchParams.get("track") === "0";

  try {
    const invoice = await getSharedInvoiceByShareId(shareId, !skipTrack);
    if (!invoice) {
      return NextResponse.json(
        { error: "Shared invoice not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { invoice },
      { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error) {
    console.error("Failed to fetch shared invoice:", error);
    return NextResponse.json(
      { error: "Unable to load shared invoice." },
      { status: 500 }
    );
  }
}
