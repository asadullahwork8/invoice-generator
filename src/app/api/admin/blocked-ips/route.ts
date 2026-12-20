import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedAdmin } from "@/lib/admin-auth";
import {
  addBlockedIp,
  listBlockedIps,
  removeBlockedIp,
} from "@/lib/settings-store";

export async function GET(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const blockedIps = await listBlockedIps();
    return NextResponse.json(
      { blockedIps },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to list blocked IPs:", error);
    return NextResponse.json(
      { error: "Unable to load blocked IPs." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { ip?: string; reason?: string };
    const ip = (body.ip || "").trim();
    if (!ip) {
      return NextResponse.json(
        { error: "IP address is required." },
        { status: 400 }
      );
    }

    const record = await addBlockedIp(ip, body.reason || "");
    return NextResponse.json(
      { success: true, record },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to block IP:", error);
    return NextResponse.json(
      { error: "Unable to block IP address." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await getAuthenticatedAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { idOrIp?: string };
    if (!body.idOrIp) {
      return NextResponse.json(
        { error: "idOrIp is required." },
        { status: 400 }
      );
    }

    await removeBlockedIp(body.idOrIp);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Failed to unblock IP:", error);
    return NextResponse.json(
      { error: "Unable to unblock IP address." },
      { status: 500 }
    );
  }
}
