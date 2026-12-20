import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/lib/ip";
import { calculateInvoiceTotals } from "@/lib/calculations";
import {
  DAILY_INVOICE_LIMIT,
  recordInvoiceGeneration,
} from "@/lib/invoice-store";
import { InvoiceCustomization, InvoiceData } from "@/types/invoice";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      invoiceData?: InvoiceData;
      customization?: InvoiceCustomization;
    };

    if (!body?.invoiceData || !body?.customization) {
      return NextResponse.json(
        { error: "Missing invoice data or customization payload." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.invoiceData.items) || body.invoiceData.items.length === 0) {
      return NextResponse.json(
        { error: "At least one invoice line item is required." },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const userAgent = request.headers.get("user-agent") || "unknown";
    const totals = calculateInvoiceTotals(body.invoiceData, body.customization);

    const result = await recordInvoiceGeneration({
      invoiceData: body.invoiceData,
      customization: body.customization,
      totals,
      clientIp,
      userAgent,
    });

    if (!result.allowed) {
      return NextResponse.json(
        {
          code: "QUOTA_EXCEEDED",
          error: `Daily quota reached. You have generated ${DAILY_INVOICE_LIMIT} of ${DAILY_INVOICE_LIMIT} invoices allowed per 24 hours from your IP address. Please try again after 24 hours.`,
          quota: result.quota,
        },
        {
          status: 429,
          headers: {
            "Cache-Control": "no-store, max-age=0",
          },
        }
      );
    }

    return NextResponse.json(
      {
        success: true,
        invoiceId: result.invoiceId,
        createdAt: result.createdAt,
        quota: result.quota,
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    console.error("Failed to generate invoice:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to save and generate invoice.",
      },
      { status: 500 }
    );
  }
}
