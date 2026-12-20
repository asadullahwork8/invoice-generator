import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { cookies } from "next/headers";
import { Document, ObjectId, WithId } from "mongodb";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";
import { PlanId } from "@/lib/plans";
import { CurrencyCode, UserProfile } from "@/types/invoice";
import {
  AdminOverviewStats,
  AdminSubscriptionRequestRecord,
  AdminUserDetail,
  AdminUserRecord,
  DailyCountPoint,
  DeviceBreakdown,
} from "@/types/admin";
import { getSystemSettings, listBlockedIps } from "@/lib/settings-store";
import { INVOICE_TEMPLATES } from "@/lib/templates";
import {
  DeviceCategory,
  formatAccountAge,
  formatRelativeTime,
  parseUserAgent,
} from "@/lib/device";

export const SESSION_COOKIE_NAME = "invoicedesk_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
// Reporting day boundaries follow Pakistan Standard Time (UTC+5)
const REPORT_TZ_OFFSET_MS = 5 * 60 * 60 * 1000;

type PaidPlan = Exclude<PlanId, "free">;

interface StoredUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  plan: PlanId;
  pendingPlan: PaidPlan | null;
  isBlocked?: boolean;
  blockedReason?: string;
  signupIp?: string;
  signupUserAgent?: string;
  lastLoginAt?: string | null;
  lastLoginIp?: string;
  lastUserAgent?: string;
  loginCount?: number;
  createdAt: string;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

interface StoredSubscriptionRequest {
  _id: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: PaidPlan;
  pricePkr: number;
  paymentMethod: string;
  transactionRef: string;
  phone: string;
  receiptImageDataUrl: string | null;
  status: "pending" | "approved" | "rejected";
  adminNote: string;
  createdAt: string;
  reviewedAt: string | null;
}

interface LocalInvoiceDoc {
  _id: string;
  userId?: string | null;
  createdAt: string;
  userAgent?: string;
  clientIp?: string;
  templateId?: string;
  invoiceNumber?: string;
  totals?: { total?: number };
  invoiceData?: {
    currency?: CurrencyCode;
    client?: { company?: string; name?: string };
  };
}

interface RawUser {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  pendingPlan: PaidPlan | null;
  isBlocked: boolean;
  blockedReason: string;
  createdAt: string;
  lastLoginAt: string | null;
  lastLoginIp: string;
  lastUserAgent: string;
  loginCount: number;
  signupIp: string;
}

interface InvoiceLite {
  id: string;
  userId: string | null;
  createdAt: string;
  userAgent: string;
  clientIp: string;
  templateId: string;
  invoiceNumber: string;
  total: number;
  currency: CurrencyCode;
  clientCompany: string;
}

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const LOCAL_USERS_FILE = path.join(LOCAL_DATA_DIR, "users.json");
const LOCAL_SESSIONS_FILE = path.join(LOCAL_DATA_DIR, "sessions.json");
const LOCAL_SUBS_FILE = path.join(LOCAL_DATA_DIR, "subscription_requests.json");
const LOCAL_INVOICES_FILE = path.join(LOCAL_DATA_DIR, "invoices.json");

function shouldUseMongo(): boolean {
  if (isMongoConfigured()) return true;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MONGODB_URI is required in production. Please add MONGODB_URI in your Vercel environment variables."
    );
  }
  return false;
}

async function readJsonFile<T>(filePath: string): Promise<T[]> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeJsonFile<T>(filePath: string, data: T[]): Promise<void> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const d = new Date(String(value));
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

function isoMs(iso: string | null | undefined): number {
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function userFilterById(userId: string): Document {
  return ObjectId.isValid(userId) ? { _id: new ObjectId(userId) } : { _id: userId };
}

function mongoDocToRawUser(doc: WithId<Document>): RawUser {
  return {
    id: doc._id.toString(),
    name: String(doc.name || ""),
    email: String(doc.email || ""),
    plan: (doc.plan as PlanId) || "free",
    pendingPlan: (doc.pendingPlan as PaidPlan | null) ?? null,
    isBlocked: Boolean(doc.isBlocked),
    blockedReason: String(doc.blockedReason || ""),
    createdAt: toIso(doc.createdAt) ?? new Date(0).toISOString(),
    lastLoginAt: toIso(doc.lastLoginAt),
    lastLoginIp: String(doc.lastLoginIp || ""),
    lastUserAgent: String(doc.lastUserAgent || ""),
    loginCount: Number(doc.loginCount ?? 0) || 0,
    signupIp: String(doc.signupIp || ""),
  };
}

function storedUserToRaw(u: StoredUser): RawUser {
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    plan: u.plan || "free",
    pendingPlan: u.pendingPlan ?? null,
    isBlocked: Boolean(u.isBlocked),
    blockedReason: u.blockedReason || "",
    createdAt: u.createdAt,
    lastLoginAt: u.lastLoginAt ?? null,
    lastLoginIp: u.lastLoginIp || "",
    lastUserAgent: u.lastUserAgent || "",
    loginCount: u.loginCount ?? 0,
    signupIp: u.signupIp || "",
  };
}

function rawToProfile(u: RawUser): UserProfile {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    plan: u.plan,
    pendingPlan: u.pendingPlan,
    isBlocked: u.isBlocked,
    blockedReason: u.blockedReason,
    createdAt: u.createdAt,
  };
}

function mongoDocToSubRequest(d: WithId<Document>): AdminSubscriptionRequestRecord {
  return {
    id: d._id.toString(),
    userId: String(d.userId || ""),
    userName: String(d.userName || ""),
    userEmail: String(d.userEmail || ""),
    planId: d.planId as PaidPlan,
    pricePkr: Number(d.pricePkr ?? 0),
    paymentMethod: String(d.paymentMethod || ""),
    transactionRef: String(d.transactionRef || ""),
    phone: String(d.phone || ""),
    receiptImageDataUrl: d.receiptImageDataUrl ? String(d.receiptImageDataUrl) : null,
    status: (d.status as "pending" | "approved" | "rejected") || "pending",
    adminNote: String(d.adminNote || ""),
    createdAt: toIso(d.createdAt) ?? new Date(0).toISOString(),
    reviewedAt: toIso(d.reviewedAt),
  };
}

function localSubToRecord(d: StoredSubscriptionRequest): AdminSubscriptionRequestRecord {
  return {
    id: d._id,
    userId: d.userId,
    userName: d.userName,
    userEmail: d.userEmail,
    planId: d.planId,
    pricePkr: d.pricePkr,
    paymentMethod: d.paymentMethod,
    transactionRef: d.transactionRef,
    phone: d.phone,
    receiptImageDataUrl: d.receiptImageDataUrl ?? null,
    status: d.status || "pending",
    adminNote: d.adminNote || "",
    createdAt: d.createdAt,
    reviewedAt: d.reviewedAt ?? null,
  };
}

/* ----------------------------- ACCOUNT & SESSION ----------------------------- */

export async function createUserAccount(input: {
  name: string;
  email: string;
  password: string;
  clientIp?: string;
  userAgent?: string;
}): Promise<{ user: UserProfile; token: string }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const passwordHash = hashPassword(input.password);
  const now = new Date();
  const clientIp = input.clientIp || "";
  const userAgent = input.userAgent || "";

  let raw: RawUser;

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const usersCol = db.collection("users");
    await usersCol.createIndex({ email: 1 }, { unique: true });

    if (await usersCol.findOne({ email })) {
      throw new Error("An account with this email already exists.");
    }

    const insertRes = await usersCol.insertOne({
      name,
      email,
      passwordHash,
      plan: "free",
      pendingPlan: null,
      isBlocked: false,
      blockedReason: "",
      signupIp: clientIp,
      signupUserAgent: userAgent,
      lastLoginAt: now,
      lastLoginIp: clientIp,
      lastUserAgent: userAgent,
      loginCount: 1,
      createdAt: now,
    });

    raw = {
      id: insertRes.insertedId.toString(),
      name,
      email,
      plan: "free",
      pendingPlan: null,
      isBlocked: false,
      blockedReason: "",
      createdAt: now.toISOString(),
      lastLoginAt: now.toISOString(),
      lastLoginIp: clientIp,
      lastUserAgent: userAgent,
      loginCount: 1,
      signupIp: clientIp,
    };
  } else {
    const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
    if (users.some((u) => u.email === email)) {
      throw new Error("An account with this email already exists.");
    }
    const record: StoredUser = {
      _id: crypto.randomUUID(),
      name,
      email,
      passwordHash,
      plan: "free",
      pendingPlan: null,
      isBlocked: false,
      blockedReason: "",
      signupIp: clientIp,
      signupUserAgent: userAgent,
      lastLoginAt: now.toISOString(),
      lastLoginIp: clientIp,
      lastUserAgent: userAgent,
      loginCount: 1,
      createdAt: now.toISOString(),
    };
    users.push(record);
    await writeJsonFile(LOCAL_USERS_FILE, users);
    raw = storedUserToRaw(record);
  }

  const token = await createSessionForUser(raw.id);
  return { user: rawToProfile(raw), token };
}

export async function authenticateUser(input: {
  email: string;
  password: string;
  clientIp?: string;
  userAgent?: string;
}): Promise<{ user: UserProfile; token: string }> {
  const email = input.email.trim().toLowerCase();
  const now = new Date();
  const clientIp = input.clientIp || "";
  const userAgent = input.userAgent || "";
  let raw: RawUser;

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const usersCol = db.collection("users");
    const doc = await usersCol.findOne({ email });
    if (!doc || !verifyPassword(input.password, String(doc.passwordHash || ""))) {
      throw new Error("Invalid email or password.");
    }
    if (doc.isBlocked) {
      throw new Error(
        `ACCOUNT_BLOCKED: Your account has been suspended.${
          doc.blockedReason ? ` Reason: ${doc.blockedReason}` : ""
        }`
      );
    }
    await usersCol.updateOne(
      { _id: doc._id },
      {
        $set: { lastLoginAt: now, lastLoginIp: clientIp, lastUserAgent: userAgent },
        $inc: { loginCount: 1 },
      }
    );
    raw = {
      ...mongoDocToRawUser(doc),
      lastLoginAt: now.toISOString(),
      lastLoginIp: clientIp,
      lastUserAgent: userAgent,
    };
  } else {
    const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
    const found = users.find((u) => u.email === email);
    if (!found || !verifyPassword(input.password, found.passwordHash)) {
      throw new Error("Invalid email or password.");
    }
    if (found.isBlocked) {
      throw new Error(
        `ACCOUNT_BLOCKED: Your account has been suspended.${
          found.blockedReason ? ` Reason: ${found.blockedReason}` : ""
        }`
      );
    }
    found.lastLoginAt = now.toISOString();
    found.lastLoginIp = clientIp;
    found.lastUserAgent = userAgent;
    found.loginCount = (found.loginCount ?? 0) + 1;
    await writeJsonFile(LOCAL_USERS_FILE, users);
    raw = storedUserToRaw(found);
  }

  const token = await createSessionForUser(raw.id);
  return { user: rawToProfile(raw), token };
}

async function createSessionForUser(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const sessionsCol = db.collection("sessions");
    await sessionsCol.createIndex({ tokenHash: 1 }, { unique: true });
    await sessionsCol.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await sessionsCol.insertOne({ tokenHash, userId, expiresAt, createdAt: now });
  } else {
    const sessions = await readJsonFile<StoredSession>(LOCAL_SESSIONS_FILE);
    sessions.push({
      tokenHash,
      userId,
      expiresAt: expiresAt.toISOString(),
      createdAt: now.toISOString(),
    });
    await writeJsonFile(LOCAL_SESSIONS_FILE, sessions);
  }

  return rawToken;
}

export async function getCurrentUserFromCookies(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const now = new Date();

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const session = await db
      .collection("sessions")
      .findOne({ tokenHash, expiresAt: { $gt: now } });
    if (!session?.userId) return null;
    const doc = await db.collection("users").findOne(userFilterById(String(session.userId)));
    return doc ? rawToProfile(mongoDocToRawUser(doc)) : null;
  }

  const sessions = await readJsonFile<StoredSession>(LOCAL_SESSIONS_FILE);
  const session = sessions.find(
    (s) => s.tokenHash === tokenHash && isoMs(s.expiresAt) > now.getTime()
  );
  if (!session) return null;
  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  const found = users.find((u) => u._id === session.userId);
  return found ? rawToProfile(storedUserToRaw(found)) : null;
}

export async function deleteCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    await db.collection("sessions").deleteOne({ tokenHash });
  } else {
    const sessions = await readJsonFile<StoredSession>(LOCAL_SESSIONS_FILE);
    await writeJsonFile(
      LOCAL_SESSIONS_FILE,
      sessions.filter((s) => s.tokenHash !== tokenHash)
    );
  }
}

/* ------------------------------ SUBSCRIPTIONS ------------------------------ */

export async function createSubscriptionRequest(input: {
  user: UserProfile;
  planId: PaidPlan;
  pricePkr: number;
  paymentMethod: string;
  transactionRef: string;
  phone: string;
  receiptImageDataUrl?: string | null;
}): Promise<{ requestId: string; user: UserProfile }> {
  const now = new Date();
  const safeReceipt =
    input.receiptImageDataUrl &&
    input.receiptImageDataUrl.startsWith("data:image/") &&
    input.receiptImageDataUrl.length <= 2_200_000
      ? input.receiptImageDataUrl
      : null;

  const base = {
    userId: input.user.id,
    userEmail: input.user.email,
    userName: input.user.name,
    planId: input.planId,
    pricePkr: input.pricePkr,
    paymentMethod: input.paymentMethod.trim(),
    transactionRef: input.transactionRef.trim(),
    phone: input.phone.trim(),
    receiptImageDataUrl: safeReceipt,
    status: "pending" as const,
    adminNote: "",
  };

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const res = await db
      .collection("subscription_requests")
      .insertOne({ ...base, createdAt: now, reviewedAt: null });
    await db
      .collection("users")
      .updateOne(userFilterById(input.user.id), { $set: { pendingPlan: input.planId } });
    return {
      requestId: res.insertedId.toString(),
      user: { ...input.user, pendingPlan: input.planId },
    };
  }

  const reqs = await readJsonFile<StoredSubscriptionRequest>(LOCAL_SUBS_FILE);
  const requestId = crypto.randomUUID();
  reqs.push({ ...base, _id: requestId, createdAt: now.toISOString(), reviewedAt: null });
  await writeJsonFile(LOCAL_SUBS_FILE, reqs);

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  await writeJsonFile(
    LOCAL_USERS_FILE,
    users.map((u) => (u._id === input.user.id ? { ...u, pendingPlan: input.planId } : u))
  );

  return { requestId, user: { ...input.user, pendingPlan: input.planId } };
}

export async function activateUserPlanByEmail(
  emailInput: string,
  plan: PlanId
): Promise<UserProfile | null> {
  const email = emailInput.trim().toLowerCase();

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const usersCol = db.collection("users");
    const doc = await usersCol.findOne({ email });
    if (!doc) return null;
    await usersCol.updateOne({ _id: doc._id }, { $set: { plan, pendingPlan: null } });
    await db
      .collection("subscription_requests")
      .updateMany(
        { userEmail: email, status: "pending" },
        { $set: { status: "approved", reviewedAt: new Date() } }
      );
    return rawToProfile({ ...mongoDocToRawUser(doc), plan, pendingPlan: null });
  }

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  const target = users.find((u) => u.email === email);
  if (!target) return null;
  target.plan = plan;
  target.pendingPlan = null;
  await writeJsonFile(LOCAL_USERS_FILE, users);
  return rawToProfile(storedUserToRaw(target));
}

export async function listSubscriptionRequestsForAdmin(opts?: {
  userId?: string;
}): Promise<AdminSubscriptionRequestRecord[]> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const filter: Document = opts?.userId ? { userId: opts.userId } : {};
    const docs = await db
      .collection("subscription_requests")
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();
    return docs.map(mongoDocToSubRequest);
  }

  const reqs = await readJsonFile<StoredSubscriptionRequest>(LOCAL_SUBS_FILE);
  return reqs
    .filter((r) => (opts?.userId ? r.userId === opts.userId : true))
    .sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt))
    .map(localSubToRecord);
}

export async function reviewSubscriptionRequestByAdmin(input: {
  requestId: string;
  action: "approve" | "reject";
  adminNote?: string;
}): Promise<AdminSubscriptionRequestRecord | null> {
  const now = new Date();
  const status = input.action === "approve" ? "approved" : "rejected";
  const note = (input.adminNote || "").trim();

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const updatedDoc = await db
      .collection("subscription_requests")
      .findOneAndUpdate(
        userFilterById(input.requestId),
        { $set: { status, adminNote: note, reviewedAt: now } },
        { returnDocument: "after" }
      );
    if (!updatedDoc) return null;

    const userFilter = ObjectId.isValid(String(updatedDoc.userId))
      ? { _id: new ObjectId(String(updatedDoc.userId)) }
      : { email: String(updatedDoc.userEmail || "").toLowerCase() };

    await db.collection("users").updateOne(userFilter, {
      $set:
        input.action === "approve"
          ? { plan: updatedDoc.planId, pendingPlan: null }
          : { pendingPlan: null },
    });

    return mongoDocToSubRequest(updatedDoc);
  }

  const reqs = await readJsonFile<StoredSubscriptionRequest>(LOCAL_SUBS_FILE);
  const target = reqs.find((r) => r._id === input.requestId);
  if (!target) return null;
  target.status = status;
  target.adminNote = note;
  target.reviewedAt = now.toISOString();
  await writeJsonFile(LOCAL_SUBS_FILE, reqs);

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  await writeJsonFile(
    LOCAL_USERS_FILE,
    users.map((u) =>
      u._id === target.userId || u.email === target.userEmail
        ? {
            ...u,
            plan: input.action === "approve" ? target.planId : u.plan,
            pendingPlan: null,
          }
        : u
    )
  );

  return localSubToRecord(target);
}

/* ------------------------------- ANALYTICS ------------------------------- */

async function loadRawUsers(opts?: { userId?: string }): Promise<RawUser[]> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const filter = opts?.userId ? userFilterById(opts.userId) : {};
    const docs = await db
      .collection("users")
      .find(filter, { projection: { passwordHash: 0 } })
      .sort({ createdAt: -1 })
      .limit(500)
      .toArray();
    return docs.map(mongoDocToRawUser);
  }

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  return users
    .filter((u) => (opts?.userId ? u._id === opts.userId : true))
    .sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt))
    .map(storedUserToRaw);
}

async function loadInvoiceLites(opts?: {
  userId?: string;
  limit?: number;
}): Promise<InvoiceLite[]> {
  const limit = opts?.limit ?? 10000;

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const filter: Document = opts?.userId ? { userId: opts.userId } : {};
    const docs = await db
      .collection("invoices")
      .find(filter, {
        projection: {
          userId: 1,
          createdAt: 1,
          userAgent: 1,
          clientIp: 1,
          templateId: 1,
          invoiceNumber: 1,
          "totals.total": 1,
          "invoiceData.currency": 1,
          "invoiceData.client.company": 1,
          "invoiceData.client.name": 1,
        },
      })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();

    return docs.map((d) => ({
      id: d._id.toString(),
      userId: d.userId ? String(d.userId) : null,
      createdAt: toIso(d.createdAt) ?? new Date(0).toISOString(),
      userAgent: String(d.userAgent || ""),
      clientIp: String(d.clientIp || ""),
      templateId: String(d.templateId || ""),
      invoiceNumber: String(d.invoiceNumber || "UNNUMBERED"),
      total: Number(d.totals?.total ?? 0),
      currency: (d.invoiceData?.currency as CurrencyCode) || "USD",
      clientCompany: String(
        d.invoiceData?.client?.company || d.invoiceData?.client?.name || ""
      ),
    }));
  }

  const docs = await readJsonFile<LocalInvoiceDoc>(LOCAL_INVOICES_FILE);
  return docs
    .filter((d) => (opts?.userId ? d.userId === opts.userId : true))
    .sort((a, b) => isoMs(b.createdAt) - isoMs(a.createdAt))
    .slice(0, limit)
    .map((d) => ({
      id: d._id,
      userId: d.userId ?? null,
      createdAt: d.createdAt,
      userAgent: d.userAgent || "",
      clientIp: d.clientIp || "",
      templateId: d.templateId || "",
      invoiceNumber: d.invoiceNumber || "UNNUMBERED",
      total: d.totals?.total ?? 0,
      currency: d.invoiceData?.currency || "USD",
      clientCompany: d.invoiceData?.client?.company || d.invoiceData?.client?.name || "",
    }));
}

function reportDayKey(ms: number): string {
  return new Date(ms + REPORT_TZ_OFFSET_MS).toISOString().slice(0, 10);
}

function buildDailySeries(isoDates: string[], days = 14): DailyCountPoint[] {
  const counts = new Map<string, number>();
  for (const iso of isoDates) {
    const key = reportDayKey(isoMs(iso));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const shiftedNow = new Date(Date.now() + REPORT_TZ_OFFSET_MS);
  const points: DailyCountPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(
      Date.UTC(
        shiftedNow.getUTCFullYear(),
        shiftedNow.getUTCMonth(),
        shiftedNow.getUTCDate() - i
      )
    );
    const key = d.toISOString().slice(0, 10);
    points.push({
      date: key,
      label: d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      count: counts.get(key) ?? 0,
    });
  }
  return points;
}

function buildDeviceBreakdown(
  userAgents: string[],
  fallbackUa: string,
  lastSummary: string
): DeviceBreakdown {
  const tally: Record<DeviceCategory, number> = {
    Mobile: 0,
    Desktop: 0,
    Tablet: 0,
    Unknown: 0,
  };
  const source = userAgents.length > 0 ? userAgents : fallbackUa ? [fallbackUa] : [];
  for (const ua of source) {
    tally[parseUserAgent(ua).deviceType] += 1;
  }

  let primaryDevice: DeviceCategory = "Unknown";
  let best = 0;
  (["Desktop", "Mobile", "Tablet"] as DeviceCategory[]).forEach((key) => {
    if (tally[key] > best) {
      best = tally[key];
      primaryDevice = key;
    }
  });

  return {
    mobile: tally.Mobile,
    desktop: tally.Desktop,
    tablet: tally.Tablet,
    unknown: tally.Unknown,
    primaryDevice,
    lastDeviceSummary: lastSummary,
  };
}

function templateName(templateId: string): string {
  return INVOICE_TEMPLATES.find((t) => t.id === templateId)?.name ?? templateId;
}

function buildUserRecord(
  u: RawUser,
  invoices: InvoiceLite[]
): { record: AdminUserRecord; devices: DeviceBreakdown } {
  const now = Date.now();
  const age = formatAccountAge(u.createdAt);
  const latestInvoice = invoices[0];

  const lastInvoiceMs = latestInvoice ? isoMs(latestInvoice.createdAt) : 0;
  const lastLoginMs = isoMs(u.lastLoginAt);
  const useInvoiceAsLatest = lastInvoiceMs >= lastLoginMs && Boolean(latestInvoice);

  const lastUa =
    (useInvoiceAsLatest ? latestInvoice?.userAgent : u.lastUserAgent) ||
    u.lastUserAgent ||
    latestInvoice?.userAgent ||
    "";
  const lastIp =
    (useInvoiceAsLatest ? latestInvoice?.clientIp : u.lastLoginIp) ||
    u.lastLoginIp ||
    latestInvoice?.clientIp ||
    u.signupIp ||
    "";
  const parsed = parseUserAgent(lastUa);

  const lastActiveMs = Math.max(isoMs(u.createdAt), lastLoginMs, lastInvoiceMs);
  const lastActiveAt = new Date(lastActiveMs || isoMs(u.createdAt)).toISOString();

  const templateCounts = new Map<string, number>();
  for (const inv of invoices) {
    if (!inv.templateId) continue;
    templateCounts.set(inv.templateId, (templateCounts.get(inv.templateId) ?? 0) + 1);
  }
  let favoriteTemplate: string | null = null;
  let favCount = 0;
  templateCounts.forEach((count, id) => {
    if (count > favCount) {
      favCount = count;
      favoriteTemplate = templateName(id);
    }
  });

  const devices = buildDeviceBreakdown(
    invoices.map((i) => i.userAgent).filter(Boolean),
    u.lastUserAgent,
    parsed.summary
  );

  const record: AdminUserRecord = {
    id: u.id,
    name: u.name,
    email: u.email,
    plan: u.plan,
    pendingPlan: u.pendingPlan,
    isBlocked: u.isBlocked,
    blockedReason: u.blockedReason,
    invoiceCount: invoices.length,
    invoicesLast24h: invoices.filter((i) => now - isoMs(i.createdAt) <= DAY_MS).length,
    invoicesLast7d: invoices.filter((i) => now - isoMs(i.createdAt) <= 7 * DAY_MS).length,
    avgPerDay: Math.round((invoices.length / Math.max(1, age.daysOld + 1)) * 10) / 10,
    daysOld: age.daysOld,
    accountAgeLabel: age.label,
    primaryDevice:
      devices.primaryDevice === "Unknown" ? parsed.deviceType : devices.primaryDevice,
    lastDeviceSummary: parsed.summary,
    lastOs: parsed.os,
    lastBrowser: parsed.browser,
    lastIp,
    lastActiveAt,
    lastActiveLabel: formatRelativeTime(lastActiveAt),
    signupIp: u.signupIp,
    loginCount: u.loginCount,
    favoriteTemplate,
    createdAt: u.createdAt,
  };

  return { record, devices };
}

function groupInvoicesByUser(invoices: InvoiceLite[]): Map<string, InvoiceLite[]> {
  const map = new Map<string, InvoiceLite[]>();
  for (const inv of invoices) {
    if (!inv.userId) continue;
    const list = map.get(inv.userId) ?? [];
    list.push(inv);
    map.set(inv.userId, list);
  }
  return map;
}

export async function listAllUsersForAdmin(): Promise<AdminUserRecord[]> {
  const [users, invoices] = await Promise.all([loadRawUsers(), loadInvoiceLites()]);
  const byUser = groupInvoicesByUser(invoices);
  return users.map((u) => buildUserRecord(u, byUser.get(u.id) ?? []).record);
}

export async function getAdminUserDetail(userId: string): Promise<AdminUserDetail | null> {
  const [users, invoices, subscriptionRequests] = await Promise.all([
    loadRawUsers({ userId }),
    loadInvoiceLites({ userId, limit: 3000 }),
    listSubscriptionRequestsForAdmin({ userId }),
  ]);
  const raw = users[0];
  if (!raw) return null;

  const { record, devices } = buildUserRecord(raw, invoices);

  const ipSet = new Set<string>();
  [raw.lastLoginIp, raw.signupIp, ...invoices.map((i) => i.clientIp)]
    .filter(Boolean)
    .forEach((ip) => ipSet.add(ip));

  const templateCounts = new Map<string, number>();
  invoices.forEach((inv) => {
    if (inv.templateId) {
      templateCounts.set(inv.templateId, (templateCounts.get(inv.templateId) ?? 0) + 1);
    }
  });

  return {
    user: record,
    deviceBreakdown: devices,
    dailySeries14d: buildDailySeries(invoices.map((i) => i.createdAt), 14),
    knownIps: Array.from(ipSet).slice(0, 20),
    templateUsage: Array.from(templateCounts.entries())
      .map(([templateId, count]) => ({ templateId: templateName(templateId), count }))
      .sort((a, b) => b.count - a.count),
    recentInvoices: invoices.slice(0, 12).map((inv) => {
      const p = parseUserAgent(inv.userAgent);
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        templateId: templateName(inv.templateId),
        clientCompany: inv.clientCompany,
        total: inv.total,
        currency: inv.currency,
        clientIp: inv.clientIp,
        deviceType: p.deviceType,
        browser: p.browser,
        os: p.os,
        createdAt: inv.createdAt,
      };
    }),
    subscriptionRequests,
  };
}

export async function updateUserByAdmin(
  userId: string,
  updates: { plan?: PlanId; isBlocked?: boolean; blockedReason?: string }
): Promise<AdminUserRecord | null> {
  const setFields: Record<string, unknown> = {};
  if (updates.plan) {
    setFields.plan = updates.plan;
    setFields.pendingPlan = null;
  }
  if (typeof updates.isBlocked === "boolean") {
    setFields.isBlocked = updates.isBlocked;
    setFields.blockedReason = updates.isBlocked
      ? (updates.blockedReason || "Blocked by administrator").trim()
      : "";
  }

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const res = await db
      .collection("users")
      .updateOne(userFilterById(userId), { $set: setFields });
    if (res.matchedCount === 0) return null;
    if (updates.isBlocked) {
      await db.collection("sessions").deleteMany({ userId });
    }
  } else {
    const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
    const target = users.find((u) => u._id === userId);
    if (!target) return null;
    Object.assign(target, setFields);
    await writeJsonFile(LOCAL_USERS_FILE, users);
  }

  const [rawUsers, invoices] = await Promise.all([
    loadRawUsers({ userId }),
    loadInvoiceLites({ userId, limit: 3000 }),
  ]);
  return rawUsers[0] ? buildUserRecord(rawUsers[0], invoices).record : null;
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const now = Date.now();
  const [settings, blockedIps, users, invoices, pendingRequests] = await Promise.all([
    getSystemSettings(),
    listBlockedIps(),
    loadRawUsers(),
    loadInvoiceLites(),
    listSubscriptionRequestsForAdmin().then(
      (r) => r.filter((x) => x.status === "pending").length
    ),
  ]);

  let totalInvoices = invoices.length;
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    totalInvoices = await db.collection("invoices").countDocuments({});
  }

  const byUser = groupInvoicesByUser(invoices);
  const activeUsers7d = users.filter((u) => {
    const latest = byUser.get(u.id)?.[0];
    const lastMs = Math.max(isoMs(u.lastLoginAt), latest ? isoMs(latest.createdAt) : 0);
    return now - lastMs <= 7 * DAY_MS;
  }).length;

  let mobile = 0;
  let desktop = 0;
  let tablet = 0;
  for (const inv of invoices) {
    const t = parseUserAgent(inv.userAgent).deviceType;
    if (t === "Mobile") mobile += 1;
    else if (t === "Tablet") tablet += 1;
    else if (t === "Desktop") desktop += 1;
  }

  const totalTemplatesCount = INVOICE_TEMPLATES.length;

  return {
    totalInvoices,
    invoicesLast24h: invoices.filter((i) => now - isoMs(i.createdAt) <= DAY_MS).length,
    invoicesLast7d: invoices.filter((i) => now - isoMs(i.createdAt) <= 7 * DAY_MS).length,
    totalUsers: users.length,
    newUsers7d: users.filter((u) => now - isoMs(u.createdAt) <= 7 * DAY_MS).length,
    activeUsers7d,
    paidSubscribers: users.filter((u) => u.plan !== "free").length,
    pendingRequests,
    blockedUsers: users.filter((u) => u.isBlocked).length,
    blockedIps: blockedIps.length,
    enabledTemplatesCount: Math.max(1, totalTemplatesCount - settings.disabledTemplates.length),
    totalTemplatesCount,
    mobileInvoicesCount: mobile,
    desktopInvoicesCount: desktop,
    tabletInvoicesCount: tablet,
    dailySeries14d: buildDailySeries(
      invoices.filter((i) => now - isoMs(i.createdAt) <= 15 * DAY_MS).map((i) => i.createdAt),
      14
    ),
  };
}
