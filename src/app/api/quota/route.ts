import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/lib/ip";
import { getQuotaForIp } from "@/lib/invoice-store";
import { getCurrentUserFromCookies } from "@/lib/auth-store";

export async function GET(request: NextRequest) {
  const clientIp = getClientIp(request);

  try {
    const user = await getCurrentUserFromCookies();
    const plan = user?.plan ?? "free";
    const quota = await getQuotaForIp(clientIp, plan);

    return NextResponse.json(quota, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Failed to fetch quota:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to check daily invoice quota.",
      },
      { status: 500 }
    );
  }
}
