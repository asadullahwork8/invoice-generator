import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import {
  listSubscriptionRequestsForAdmin,
  reviewSubscriptionRequestByAdmin,
} from "@/lib/auth-store";

export async function GET(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const requests = await listSubscriptionRequestsForAdmin();
    return NextResponse.json(
      { requests },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to list subscription requests:", error);
    return NextResponse.json(
      { error: "Unable to load subscription requests." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      requestId?: string;
      action?: "approve" | "reject";
      adminNote?: string;
    };

    if (
      !body.requestId ||
      (body.action !== "approve" && body.action !== "reject")
    ) {
      return NextResponse.json(
        { error: "requestId and action (approve | reject) are required." },
        { status: 400 }
      );
    }

    const updated = await reviewSubscriptionRequestByAdmin({
      requestId: body.requestId,
      action: body.action,
      adminNote: body.adminNote,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Subscription request not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, request: updated },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to review subscription request:", error);
    return NextResponse.json(
      { error: "Unable to update subscription request." },
      { status: 500 }
    );
  }
}
