import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin, isAdminConfigured } from "@/lib/admin-auth";

export async function GET(request: NextRequest) {
  const configured = isAdminConfigured();
  const admin = await getAuthenticatedAdmin(request);

  return NextResponse.json(
    {
      configured,
      authenticated: Boolean(admin),
      admin,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store, max-age=0" },
    }
  );
}
