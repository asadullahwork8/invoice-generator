import { NextRequest, NextResponse } from "next/server";
import {
  createSubscriptionRequest,
  getCurrentUserFromCookies,
} from "@/lib/auth-store";
import { SUBSCRIPTION_PLANS } from "@/lib/plans";
import { getSystemSettings } from "@/lib/settings-store";

export async function POST(request: NextRequest) {
  const user = await getCurrentUserFromCookies();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in or create an account before subscribing." },
      { status: 401 }
    );
  }

  if (user.isBlocked) {
    return NextResponse.json(
      { error: "Your account is currently suspended and cannot submit requests." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      planId?: string;
      paymentMethod?: string;
      transactionRef?: string;
      phone?: string;
      receiptImageDataUrl?: string | null;
    };

    const selectedPlan = SUBSCRIPTION_PLANS.find((p) => p.id === body.planId);
    if (!selectedPlan) {
      return NextResponse.json(
        { error: "Invalid subscription plan selected." },
        { status: 400 }
      );
    }

    const paymentMethod = (body.paymentMethod || "").trim();
    const transactionRef = (body.transactionRef || "").trim();
    const phone = (body.phone || "").trim();
    const receiptImageDataUrl =
      typeof body.receiptImageDataUrl === "string"
        ? body.receiptImageDataUrl.trim()
        : null;

    if (!paymentMethod) {
      return NextResponse.json(
        { error: "Please select a payment method." },
        { status: 400 }
      );
    }

    if (!transactionRef) {
      return NextResponse.json(
        { error: "Please enter your Transaction ID / Payment Reference." },
        { status: 400 }
      );
    }

    if (receiptImageDataUrl) {
      if (!receiptImageDataUrl.startsWith("data:image/")) {
        return NextResponse.json(
          { error: "Receipt attachment must be a valid image file." },
          { status: 400 }
        );
      }
      if (receiptImageDataUrl.length > 2_200_000) {
        return NextResponse.json(
          { error: "Receipt image is too large. Please upload a smaller image." },
          { status: 400 }
        );
      }
    }

    const settings = await getSystemSettings();
    const dynamicPrice =
      settings.plans[selectedPlan.id]?.pricePkr ?? selectedPlan.pricePkr;

    const result = await createSubscriptionRequest({
      user,
      planId: selectedPlan.id,
      pricePkr: dynamicPrice,
      paymentMethod,
      transactionRef,
      phone,
      receiptImageDataUrl,
    });

    return NextResponse.json(
      {
        success: true,
        requestId: result.requestId,
        user: result.user,
        message: `Your ${selectedPlan.name} plan (${dynamicPrice} PKR) request has been submitted. Once verified by our admin team, your daily quota, Invoice History, and watermark removal will unlock automatically.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Subscription request failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not submit subscription request.",
      },
      { status: 500 }
    );
  }
}
