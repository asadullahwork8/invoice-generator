import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/lib/ip";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { recordInvoiceGeneration } from "@/lib/invoice-store";
import { getCurrentUserFromCookies } from "@/lib/auth-store";
import { getPlanDisplayName, isPaidPlan } from "@/lib/plans";
import { InvoiceCustomization, InvoiceData } from "@/types/invoice";

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "unknown";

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

    if (
      !Array.isArray(body.invoiceData.items) ||
      body.invoiceData.items.length === 0
    ) {
      return NextResponse.json(
        { error: "At least one invoice line item is required." },
        { status: 400 }
      );
    }

    const user = await getCurrentUserFromCookies();
    const plan = user?.plan ?? "free";
    const paid = isPaidPlan(plan);

    // Server-side enforcement: free users cannot strip watermark
    const sanitizedCustomization: InvoiceCustomization = {
      ...body.customization,
      removeWatermark: paid ? Boolean(body.customization.removeWatermark) : false,
    };

    const totals = calculateInvoiceTotals(
      body.invoiceData,
      sanitizedCustomization
    );

    const result = await recordInvoiceGeneration({
      invoiceData: body.invoiceData,
      customization: sanitizedCustomization,
      totals,
      clientIp,
      userAgent,
      userId: user?.id ?? null,
      plan,
    });

    if (!result.allowed) {
      const limitNum = result.quota.limit ?? 7;
      return NextResponse.json(
        {
          code: "QUOTA_EXCEEDED",
          error: `Daily quota reached on the ${getPlanDisplayName(
            plan
          )} plan (${limitNum} of ${limitNum} invoices per 24 hours from your IP address). Upgrade your plan or try again after 24 hours.`,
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
