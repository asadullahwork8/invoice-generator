import { NextRequest, NextResponse } from "next/server";
import {
  createSubscriptionRequest,
  getCurrentUserFromCookies,
} from "@/lib/auth-store";
import { SUBSCRIPTION_PLANS } from "@/lib/plans";

export async function POST(request: NextRequest) {
  const user = await getCurrentUserFromCookies();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in or create an account before subscribing." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      planId?: string;
      paymentMethod?: string;
      transactionRef?: string;
      phone?: string;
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

    if (!paymentMethod) {
      return NextResponse.json(
        { error: "Please select a payment method." },
        { status: 400 }
      );
    }

    if (!transactionRef && !phone) {
      return NextResponse.json(
        { error: "Please enter a payment reference or contact number." },
        { status: 400 }
      );
    }

    const result = await createSubscriptionRequest({
      user,
      planId: selectedPlan.id,
      pricePkr: selectedPlan.pricePkr,
      paymentMethod,
      transactionRef,
      phone,
    });

    return NextResponse.json(
      {
        success: true,
        requestId: result.requestId,
        user: result.user,
        message: `Your ${selectedPlan.name} plan (${selectedPlan.pricePkr} PKR) request has been submitted and recorded. Once verified, your account limit and watermark removal will unlock automatically.`,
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
