import { NextRequest, NextResponse } from "next/server";
import { submitClientPaymentNotice } from "@/lib/invoice-store";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ shareId: string }> }
) {
  const { shareId } = await context.params;

  try {
    const body = (await request.json()) as {
      payerName?: string;
      transactionRef?: string;
      note?: string;
    };

    const transactionRef = (body.transactionRef || "").trim();
    const payerName = (body.payerName || "").trim();
    const note = (body.note || "").trim();

    if (!transactionRef) {
      return NextResponse.json(
        { error: "Please enter a Transaction ID or payment reference." },
        { status: 400 }
      );
    }

    const notice = await submitClientPaymentNotice(shareId, {
      payerName: payerName || "Client",
      transactionRef,
      note,
    });

    if (!notice) {
      return NextResponse.json(
        { error: "Invoice link not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, notice },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to record client payment notice:", error);
    return NextResponse.json(
      { error: "Unable to submit payment confirmation." },
      { status: 500 }
    );
  }
}
