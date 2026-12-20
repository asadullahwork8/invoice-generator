import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";
import { PlanId } from "@/lib/plans";
import { UserProfile } from "@/types/invoice";
import {
  AdminOverviewStats,
  AdminSubscriptionRequestRecord,
  AdminUserRecord,
} from "@/types/admin";
import { getSystemSettings, listBlockedIps } from "@/lib/settings-store";
import { INVOICE_TEMPLATES } from "@/lib/templates";

export const SESSION_COOKIE_NAME = "invoicedesk_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

interface StoredUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  plan: PlanId;
  pendingPlan: Exclude<PlanId, "free"> | null;
  isBlocked?: boolean;
  blockedReason?: string;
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
  planId: Exclude<PlanId, "free">;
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

function toUserProfile(user: {
  id: string;
  name: string;
  email: string;
  plan?: PlanId;
  pendingPlan?: Exclude<PlanId, "free"> | null;
  isBlocked?: boolean;
  blockedReason?: string;
  createdAt: Date | string;
}): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    plan: user.plan || "free",
    pendingPlan: user.pendingPlan ?? null,
    isBlocked: Boolean(user.isBlocked),
    blockedReason: user.blockedReason || "",
    createdAt:
      user.createdAt instanceof Date
        ? user.createdAt.toISOString()
        : String(user.createdAt),
  };
}

export async function createUserAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: UserProfile; token: string }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const passwordHash = hashPassword(input.password);
  const now = new Date();

  let user: UserProfile;

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const usersCol = db.collection("users");
    await usersCol.createIndex({ email: 1 }, { unique: true });

    const existing = await usersCol.findOne({ email });
    if (existing) {
      throw new Error("An account with this email already exists.");
    }

    const insertRes = await usersCol.insertOne({
      name,
      email,
      passwordHash,
      plan: "free" as PlanId,
      pendingPlan: null,
      isBlocked: false,
      blockedReason: "",
      createdAt: now,
    });

    user = toUserProfile({
      id: insertRes.insertedId.toString(),
      name,
      email,
      plan: "free",
      pendingPlan: null,
      isBlocked: false,
      blockedReason: "",
      createdAt: now,
    });
  } else {
    const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
    if (users.some((u) => u.email === email)) {
      throw new Error("An account with this email already exists.");
    }
    const id = crypto.randomUUID();
    const record: StoredUser = {
      _id: id,
      name,
      email,
      passwordHash,
      plan: "free",
      pendingPlan: null,
      isBlocked: false,
      blockedReason: "",
      createdAt: now.toISOString(),
    };
    users.push(record);
    await writeJsonFile(LOCAL_USERS_FILE, users);
    user = toUserProfile({
      id,
      name,
      email,
      plan: "free",
      pendingPlan: null,
      isBlocked: false,
      blockedReason: "",
      createdAt: now,
    });
  }

  const token = await createSessionForUser(user.id);
  return { user, token };
}

export async function authenticateUser(input: {
  email: string;
  password: string;
}): Promise<{ user: UserProfile; token: string }> {
  const email = input.email.trim().toLowerCase();
  let user: UserProfile | null = null;

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const doc = await db.collection("users").findOne({ email });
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
    user = toUserProfile({
      id: doc._id.toString(),
      name: String(doc.name || ""),
      email: String(doc.email || ""),
      plan: (doc.plan as PlanId) || "free",
      pendingPlan: (doc.pendingPlan as Exclude<PlanId, "free"> | null) ?? null,
      isBlocked: Boolean(doc.isBlocked),
      blockedReason: String(doc.blockedReason || ""),
      createdAt: doc.createdAt ?? new Date(),
    });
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
    user = toUserProfile({
      id: found._id,
      name: found.name,
      email: found.email,
      plan: found.plan,
      pendingPlan: found.pendingPlan,
      isBlocked: Boolean(found.isBlocked),
      blockedReason: found.blockedReason || "",
      createdAt: found.createdAt,
    });
  }

  const token = await createSessionForUser(user.id);
  return { user, token };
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
    await sessionsCol.insertOne({
      tokenHash,
      userId,
      expiresAt,
      createdAt: now,
    });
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
    const session = await db.collection("sessions").findOne({
      tokenHash,
      expiresAt: { $gt: now },
    });
    if (!session?.userId) return null;

    let filter: Record<string, unknown> = { _id: session.userId };
    if (ObjectId.isValid(String(session.userId))) {
      filter = { _id: new ObjectId(String(session.userId)) };
    }
    const doc = await db.collection("users").findOne(filter);
    if (!doc) return null;

    return toUserProfile({
      id: doc._id.toString(),
      name: String(doc.name || ""),
      email: String(doc.email || ""),
      plan: (doc.plan as PlanId) || "free",
      pendingPlan: (doc.pendingPlan as Exclude<PlanId, "free"> | null) ?? null,
      isBlocked: Boolean(doc.isBlocked),
      blockedReason: String(doc.blockedReason || ""),
      createdAt: doc.createdAt ?? new Date(),
    });
  }

  const sessions = await readJsonFile<StoredSession>(LOCAL_SESSIONS_FILE);
  const session = sessions.find(
    (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > now.getTime()
  );
  if (!session) return null;

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  const found = users.find((u) => u._id === session.userId);
  if (!found) return null;

  return toUserProfile({
    id: found._id,
    name: found.name,
    email: found.email,
    plan: found.plan,
    pendingPlan: found.pendingPlan,
    isBlocked: Boolean(found.isBlocked),
    blockedReason: found.blockedReason || "",
    createdAt: found.createdAt,
  });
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
    const remaining = sessions.filter((s) => s.tokenHash !== tokenHash);
    await writeJsonFile(LOCAL_SESSIONS_FILE, remaining);
  }
}

export async function createSubscriptionRequest(input: {
  user: UserProfile;
  planId: Exclude<PlanId, "free">;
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

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const res = await db.collection("subscription_requests").insertOne({
      userId: input.user.id,
      userEmail: input.user.email,
      userName: input.user.name,
      planId: input.planId,
      pricePkr: input.pricePkr,
      paymentMethod: input.paymentMethod.trim(),
      transactionRef: input.transactionRef.trim(),
      phone: input.phone.trim(),
      receiptImageDataUrl: safeReceipt,
      status: "pending",
      adminNote: "",
      createdAt: now,
      reviewedAt: null,
    });

    const filter = ObjectId.isValid(input.user.id)
      ? { _id: new ObjectId(input.user.id) }
      : { email: input.user.email };

    await db
      .collection("users")
      .updateOne(filter, { $set: { pendingPlan: input.planId } });

    return {
      requestId: res.insertedId.toString(),
      user: { ...input.user, pendingPlan: input.planId },
    };
  }

  const reqs = await readJsonFile<StoredSubscriptionRequest>(LOCAL_SUBS_FILE);
  const requestId = crypto.randomUUID();
  reqs.push({
    _id: requestId,
    userId: input.user.id,
    userEmail: input.user.email,
    userName: input.user.name,
    planId: input.planId,
    pricePkr: input.pricePkr,
    paymentMethod: input.paymentMethod.trim(),
    transactionRef: input.transactionRef.trim(),
    phone: input.phone.trim(),
    receiptImageDataUrl: safeReceipt,
    status: "pending",
    adminNote: "",
    createdAt: now.toISOString(),
    reviewedAt: null,
  });
  await writeJsonFile(LOCAL_SUBS_FILE, reqs);

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  const updated = users.map((u) =>
    u._id === input.user.id ? { ...u, pendingPlan: input.planId } : u
  );
  await writeJsonFile(LOCAL_USERS_FILE, updated);

  return {
    requestId,
    user: { ...input.user, pendingPlan: input.planId },
  };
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

    await usersCol.updateOne(
      { _id: doc._id },
      { $set: { plan, pendingPlan: null } }
    );
    await db
      .collection("subscription_requests")
      .updateMany(
        { userEmail: email, status: "pending" },
        { $set: { status: "approved", reviewedAt: new Date() } }
      );

    return toUserProfile({
      id: doc._id.toString(),
      name: String(doc.name || ""),
      email: String(doc.email || ""),
      plan,
      pendingPlan: null,
      isBlocked: Boolean(doc.isBlocked),
      blockedReason: String(doc.blockedReason || ""),
      createdAt: doc.createdAt ?? new Date(),
    });
  }

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  let target: StoredUser | null = null;
  const updated = users.map((u) => {
    if (u.email === email) {
      target = { ...u, plan, pendingPlan: null };
      return target;
    }
    return u;
  });
  if (!target) return null;
  await writeJsonFile(LOCAL_USERS_FILE, updated);

  const finalUser = target as StoredUser;
  return toUserProfile({
    id: finalUser._id,
    name: finalUser.name,
    email: finalUser.email,
    plan: finalUser.plan,
    pendingPlan: finalUser.pendingPlan,
    isBlocked: Boolean(finalUser.isBlocked),
    blockedReason: finalUser.blockedReason || "",
    createdAt: finalUser.createdAt,
  });
}

export async function listAllUsersForAdmin(): Promise<AdminUserRecord[]> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const [users, invoiceCounts] = await Promise.all([
      db.collection("users").find({}).sort({ createdAt: -1 }).limit(300).toArray(),
      db
        .collection("invoices")
        .aggregate<{ _id: string; count: number }>([
          { $match: { userId: { $ne: null } } },
          { $group: { _id: "$userId", count: { $sum: 1 } } },
        ])
        .toArray(),
    ]);

    const countMap = new Map(invoiceCounts.map((c) => [String(c._id), c.count]));

    return users.map((u) => {
      const id = u._id.toString();
      return {
        id,
        name: String(u.name || ""),
        email: String(u.email || ""),
        plan: (u.plan as PlanId) || "free",
        pendingPlan: (u.pendingPlan as Exclude<PlanId, "free"> | null) ?? null,
        isBlocked: Boolean(u.isBlocked),
        blockedReason: String(u.blockedReason || ""),
        invoiceCount: countMap.get(id) ?? 0,
        createdAt:
          u.createdAt instanceof Date
            ? u.createdAt.toISOString()
            : String(u.createdAt),
      };
    });
  }

  const [users, invoices] = await Promise.all([
    readJsonFile<StoredUser>(LOCAL_USERS_FILE),
    readJsonFile<{ userId?: string | null }>(LOCAL_INVOICES_FILE),
  ]);

  const countMap = new Map<string, number>();
  for (const inv of invoices) {
    if (inv.userId) {
      countMap.set(inv.userId, (countMap.get(inv.userId) ?? 0) + 1);
    }
  }

  return [...users]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((u) => ({
      id: u._id,
      name: u.name,
      email: u.email,
      plan: u.plan || "free",
      pendingPlan: u.pendingPlan ?? null,
      isBlocked: Boolean(u.isBlocked),
      blockedReason: u.blockedReason || "",
      invoiceCount: countMap.get(u._id) ?? 0,
      createdAt: u.createdAt,
    }));
}

export async function updateUserByAdmin(
  userId: string,
  updates: {
    plan?: PlanId;
    isBlocked?: boolean;
    blockedReason?: string;
  }
): Promise<AdminUserRecord | null> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const filter = ObjectId.isValid(userId)
      ? { _id: new ObjectId(userId) }
      : { _id: userId as unknown as ObjectId };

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

    const res = await db
      .collection("users")
      .findOneAndUpdate(filter, { $set: setFields }, { returnDocument: "after" });
    if (!res) return null;

    if (updates.isBlocked) {
      await db.collection("sessions").deleteMany({ userId });
    }

    const count = await db.collection("invoices").countDocuments({ userId });

    return {
      id: res._id.toString(),
      name: String(res.name || ""),
      email: String(res.email || ""),
      plan: (res.plan as PlanId) || "free",
      pendingPlan: (res.pendingPlan as Exclude<PlanId, "free"> | null) ?? null,
      isBlocked: Boolean(res.isBlocked),
      blockedReason: String(res.blockedReason || ""),
      invoiceCount: count,
      createdAt:
        res.createdAt instanceof Date
          ? res.createdAt.toISOString()
          : String(res.createdAt),
    };
  }

  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  let found: StoredUser | null = null;
  const nextUsers = users.map((u) => {
    if (u._id !== userId) return u;
    found = {
      ...u,
      plan: updates.plan ?? u.plan,
      pendingPlan: updates.plan ? null : u.pendingPlan,
      isBlocked:
        typeof updates.isBlocked === "boolean" ? updates.isBlocked : u.isBlocked,
      blockedReason:
        typeof updates.isBlocked === "boolean"
          ? updates.isBlocked
            ? (updates.blockedReason || "Blocked by administrator").trim()
            : ""
          : u.blockedReason || "",
    };
    return found;
  });

  if (!found) return null;
  await writeJsonFile(LOCAL_USERS_FILE, nextUsers);

  const finalUser = found as StoredUser;
  return {
    id: finalUser._id,
    name: finalUser.name,
    email: finalUser.email,
    plan: finalUser.plan,
    pendingPlan: finalUser.pendingPlan,
    isBlocked: Boolean(finalUser.isBlocked),
    blockedReason: finalUser.blockedReason || "",
    invoiceCount: 0,
    createdAt: finalUser.createdAt,
  };
}

export async function listSubscriptionRequestsForAdmin(): Promise<
  AdminSubscriptionRequestRecord[]
> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const docs = await db
      .collection("subscription_requests")
      .find({})
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();

    return docs.map((d) => ({
      id: d._id.toString(),
      userId: String(d.userId || ""),
      userName: String(d.userName || ""),
      userEmail: String(d.userEmail || ""),
      planId: d.planId as Exclude<PlanId, "free">,
      pricePkr: Number(d.pricePkr ?? 0),
      paymentMethod: String(d.paymentMethod || ""),
      transactionRef: String(d.transactionRef || ""),
      phone: String(d.phone || ""),
      receiptImageDataUrl: d.receiptImageDataUrl
        ? String(d.receiptImageDataUrl)
        : null,
      status: (d.status as "pending" | "approved" | "rejected") || "pending",
      adminNote: String(d.adminNote || ""),
      createdAt:
        d.createdAt instanceof Date
          ? d.createdAt.toISOString()
          : String(d.createdAt),
      reviewedAt: d.reviewedAt
        ? d.reviewedAt instanceof Date
          ? d.reviewedAt.toISOString()
          : String(d.reviewedAt)
        : null,
    }));
  }

  const reqs = await readJsonFile<StoredSubscriptionRequest>(LOCAL_SUBS_FILE);
  return [...reqs]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((d) => ({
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
    }));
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
    const filter = ObjectId.isValid(input.requestId)
      ? { _id: new ObjectId(input.requestId) }
      : { _id: input.requestId as unknown as ObjectId };

    const updatedDoc = await db
      .collection("subscription_requests")
      .findOneAndUpdate(
        filter,
        { $set: { status, adminNote: note, reviewedAt: now } },
        { returnDocument: "after" }
      );
    if (!updatedDoc) return null;

    const userFilter = ObjectId.isValid(String(updatedDoc.userId))
      ? { _id: new ObjectId(String(updatedDoc.userId)) }
      : { email: String(updatedDoc.userEmail || "").toLowerCase() };

    if (input.action === "approve") {
      await db.collection("users").updateOne(userFilter, {
        $set: { plan: updatedDoc.planId, pendingPlan: null },
      });
    } else {
      await db.collection("users").updateOne(userFilter, {
        $set: { pendingPlan: null },
      });
    }

    return {
      id: updatedDoc._id.toString(),
      userId: String(updatedDoc.userId || ""),
      userName: String(updatedDoc.userName || ""),
      userEmail: String(updatedDoc.userEmail || ""),
      planId: updatedDoc.planId as Exclude<PlanId, "free">,
      pricePkr: Number(updatedDoc.pricePkr ?? 0),
      paymentMethod: String(updatedDoc.paymentMethod || ""),
      transactionRef: String(updatedDoc.transactionRef || ""),
      phone: String(updatedDoc.phone || ""),
      receiptImageDataUrl: updatedDoc.receiptImageDataUrl
        ? String(updatedDoc.receiptImageDataUrl)
        : null,
      status,
      adminNote: note,
      createdAt:
        updatedDoc.createdAt instanceof Date
          ? updatedDoc.createdAt.toISOString()
          : String(updatedDoc.createdAt),
      reviewedAt: now.toISOString(),
    };
  }

  const reqs = await readJsonFile<StoredSubscriptionRequest>(LOCAL_SUBS_FILE);
  let target: StoredSubscriptionRequest | null = null;
  const nextReqs = reqs.map((r) => {
    if (r._id !== input.requestId) return r;
    target = { ...r, status, adminNote: note, reviewedAt: now.toISOString() };
    return target;
  });
  if (!target) return null;
  await writeJsonFile(LOCAL_SUBS_FILE, nextReqs);

  const reqRecord = target as StoredSubscriptionRequest;
  const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
  const nextUsers = users.map((u) => {
    if (u._id !== reqRecord.userId && u.email !== reqRecord.userEmail) return u;
    return {
      ...u,
      plan: input.action === "approve" ? reqRecord.planId : u.plan,
      pendingPlan: null,
    };
  });
  await writeJsonFile(LOCAL_USERS_FILE, nextUsers);

  return {
    id: reqRecord._id,
    userId: reqRecord.userId,
    userName: reqRecord.userName,
    userEmail: reqRecord.userEmail,
    planId: reqRecord.planId,
    pricePkr: reqRecord.pricePkr,
    paymentMethod: reqRecord.paymentMethod,
    transactionRef: reqRecord.transactionRef,
    phone: reqRecord.phone,
    receiptImageDataUrl: reqRecord.receiptImageDataUrl ?? null,
    status,
    adminNote: note,
    createdAt: reqRecord.createdAt,
    reviewedAt: now.toISOString(),
  };
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
  const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [settings, blockedIps] = await Promise.all([
    getSystemSettings(),
    listBlockedIps(),
  ]);

  const totalTemplatesCount = INVOICE_TEMPLATES.length;
  const enabledTemplatesCount = Math.max(
    1,
    totalTemplatesCount - settings.disabledTemplates.length
  );

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const [
      totalInvoices,
      invoicesLast24h,
      totalUsers,
      paidSubscribers,
      blockedUsers,
      pendingRequests,
    ] = await Promise.all([
      db.collection("invoices").countDocuments({}),
      db.collection("invoices").countDocuments({ createdAt: { $gte: cutoff24h } }),
      db.collection("users").countDocuments({}),
      db
        .collection("users")
        .countDocuments({ plan: { $in: ["basic", "pro", "premium"] } }),
      db.collection("users").countDocuments({ isBlocked: true }),
      db.collection("subscription_requests").countDocuments({ status: "pending" }),
    ]);

    return {
      totalInvoices,
      invoicesLast24h,
      totalUsers,
      paidSubscribers,
      pendingRequests,
      blockedUsers,
      blockedIps: blockedIps.length,
      enabledTemplatesCount,
      totalTemplatesCount,
    };
  }

  const [invoices, users, reqs] = await Promise.all([
    readJsonFile<{ createdAt: string }>(LOCAL_INVOICES_FILE),
    readJsonFile<StoredUser>(LOCAL_USERS_FILE),
    readJsonFile<StoredSubscriptionRequest>(LOCAL_SUBS_FILE),
  ]);

  return {
    totalInvoices: invoices.length,
    invoicesLast24h: invoices.filter(
      (i) => new Date(i.createdAt).getTime() >= cutoff24h.getTime()
    ).length,
    totalUsers: users.length,
    paidSubscribers: users.filter((u) => u.plan !== "free").length,
    pendingRequests: reqs.filter((r) => r.status === "pending").length,
    blockedUsers: users.filter((u) => u.isBlocked).length,
    blockedIps: blockedIps.length,
    enabledTemplatesCount,
    totalTemplatesCount,
  };
}
