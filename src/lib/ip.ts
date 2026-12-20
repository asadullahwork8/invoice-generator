import { NextRequest } from "next/server";

export function getClientIp(request: NextRequest): string {
  const candidates = [
    request.headers.get("x-vercel-forwarded-for"),
    request.headers.get("cf-connecting-ip"),
    request.headers.get("x-forwarded-for"),
    request.headers.get("x-real-ip"),
  ];

  for (const header of candidates) {
    if (!header) continue;
    const firstIp = header.split(",")[0]?.trim();
    if (firstIp) {
      return normalizeIp(firstIp);
    }
  }

  return "127.0.0.1";
}

function normalizeIp(ip: string): string {
  const cleaned = ip.trim();
  if (cleaned.startsWith("::ffff:")) {
    return cleaned.slice(7);
  }
  if (cleaned === "::1") {
    return "127.0.0.1";
  }
  return cleaned;
}
