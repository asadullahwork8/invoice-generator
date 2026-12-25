import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/lib/ip";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { recordInvoiceGeneration } from "@/lib/invoice-store";
import { getCurrentUserFromCookies } from "@/lib/auth-store";
import { getPlanDisplayName, isPaidPlan } from "@/lib/plans";
import { getBlockedIpRecord, getSystemSettings } from "@/lib/settings-store";
import { InvoiceCustomization, InvoiceData } from "@/types/invoice";

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const userAgent = request.headers.get("user-agent") || "unknown";

  try {
    const [blockedIp, user, settings] = await Promise.all([
      getBlockedIpRecord(clientIp),
      getCurrentUserFromCookies(),
      getSystemSettings(),
    ]);

    if (blockedIp) {
      return NextResponse.json(
        {
          code: "IP_BLOCKED",
          error: `Access from your IP address has been restricted.${
            blockedIp.reason ? ` Reason: ${blockedIp.reason}` : ""
          }`,
        },
        { status: 403 }
      );
    }

    if (user?.isBlocked) {
      return NextResponse.json(
        {
          code: "USER_BLOCKED",
          error: `Your account has been suspended.${
            user.blockedReason ? ` Reason: ${user.blockedReason}` : ""
          }`,
        },
        { status: 403 }
      );
    }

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

    if (settings.disabledTemplates.includes(body.customization.templateId)) {
      return NextResponse.json(
        {
          code: "TEMPLATE_DISABLED",
          error:
            "This invoice template is currently disabled by the administrator. Please choose another template.",
        },
        { status: 400 }
      );
    }

    const plan = user?.plan ?? "free";
    const paid = isPaidPlan(plan);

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
      const limitNum = result.quota.limit ?? settings.freeDailyLimit;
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
        reused: result.reused,
        invoiceId: result.invoiceId,
        shareId: result.shareId,
        createdAt: result.createdAt,
        quota: result.quota,
      },
      {
        status: result.reused ? 200 : 201,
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
