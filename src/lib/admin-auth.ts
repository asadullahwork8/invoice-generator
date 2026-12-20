import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "invoicedesk_admin_session";
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getAdminConfig() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const secret =
    process.env.ADMIN_SESSION_SECRET ||
    crypto
      .createHash("sha256")
      .update(`invoicedesk-admin:${email}:${password}`)
      .digest("hex");

  return { email, password, secret };
}

export function isAdminConfigured(): boolean {
  const { email, password } = getAdminConfig();
  return Boolean(email && password);
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminCredentials(emailInput: string, passwordInput: string): boolean {
  const { email, password } = getAdminConfig();
  if (!email || !password) return false;
  return (
    safeEqual(emailInput.trim().toLowerCase(), email) &&
    safeEqual(passwordInput, password)
  );
}

export function createAdminSessionToken(): string {
  const { email, secret } = getAdminConfig();
  const exp = Date.now() + ADMIN_SESSION_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ email, exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string | undefined): { email: string } | null {
  if (!token) return null;
  const { email, secret } = getAdminConfig();
  if (!email) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { email?: string; exp?: number };
    if (!parsed.email || !parsed.exp || parsed.exp < Date.now()) return null;
    if (!safeEqual(parsed.email.toLowerCase(), email)) return null;
    return { email };
  } catch {
    return null;
  }
}

export async function getAuthenticatedAdmin(
  request?: NextRequest
): Promise<{ email: string } | null> {
  // Optional header fallback for programmatic API calls
  const apiKey = process.env.ADMIN_API_KEY?.trim();
  const headerKey = request?.headers.get("x-admin-key")?.trim();
  if (apiKey && headerKey && safeEqual(headerKey, apiKey)) {
    const { email } = getAdminConfig();
    return { email: email || "admin" };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}
