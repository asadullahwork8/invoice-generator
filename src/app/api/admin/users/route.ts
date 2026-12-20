import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import {
  getAdminUserDetail,
  listAllUsersForAdmin,
  updateUserByAdmin,
} from "@/lib/auth-store";
import { PlanId } from "@/lib/plans";

const VALID_PLANS: PlanId[] = ["free", "basic", "pro", "premium"];

export async function GET(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      const detail = await getAdminUserDetail(id);
      if (!detail) {
        return NextResponse.json({ error: "User not found." }, { status: 404 });
      }
      return NextResponse.json(
        { detail },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const users = await listAllUsersForAdmin();
    return NextResponse.json(
      { users },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load users:", error);
    return NextResponse.json({ error: "Unable to load users." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      userId?: string;
      plan?: PlanId;
      isBlocked?: boolean;
      blockedReason?: string;
    };

    if (!body.userId) {
      return NextResponse.json({ error: "userId is required." }, { status: 400 });
    }
    if (body.plan && !VALID_PLANS.includes(body.plan)) {
      return NextResponse.json({ error: "Invalid plan value." }, { status: 400 });
    }

    const updated = await updateUserByAdmin(body.userId, {
      plan: body.plan,
      isBlocked: body.isBlocked,
      blockedReason: body.blockedReason,
    });
    if (!updated) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, user: updated }, { status: 200 });
  } catch (error) {
    console.error("Failed to update user:", error);
    return NextResponse.json({ error: "Unable to update user." }, { status: 500 });
  }
}
