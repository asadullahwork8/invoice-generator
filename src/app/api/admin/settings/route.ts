import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import { getSystemSettings, updateSystemSettings } from "@/lib/settings-store";
import { SystemSettings } from "@/types/admin";

export async function GET(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await getSystemSettings();
    return NextResponse.json(
      { settings },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Admin settings fetch failed:", error);
    return NextResponse.json(
      { error: "Unable to load settings." },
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
    const body = (await request.json()) as Partial<SystemSettings>;
    const updated = await updateSystemSettings(body);
    return NextResponse.json(
      { success: true, settings: updated },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Admin settings update failed:", error);
    return NextResponse.json(
      { error: "Unable to save settings." },
      { status: 500 }
    );
  }
}
