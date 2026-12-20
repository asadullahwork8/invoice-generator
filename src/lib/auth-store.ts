import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { cookies } from "next/headers";
import { ObjectId } from "mongodb";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";
import { PlanId } from "@/lib/plans";
import { UserProfile } from "@/types/invoice";

export const SESSION_COOKIE_NAME = "invoicedesk_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

interface StoredUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  plan: PlanId;
  pendingPlan: Exclude<PlanId, "free"> | null;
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
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const LOCAL_USERS_FILE = path.join(LOCAL_DATA_DIR, "users.json");
const LOCAL_SESSIONS_FILE = path.join(LOCAL_DATA_DIR, "sessions.json");
const LOCAL_SUBS_FILE = path.join(LOCAL_DATA_DIR, "subscription_requests.json");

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
  createdAt: Date | string;
}): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    plan: user.plan || "free",
    pendingPlan: user.pendingPlan ?? null,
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
      createdAt: now,
    });

    user = toUserProfile({
      id: insertRes.insertedId.toString(),
      name,
      email,
      plan: "free",
      pendingPlan: null,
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
    user = toUserProfile({
      id: doc._id.toString(),
      name: String(doc.name || ""),
      email: String(doc.email || ""),
      plan: (doc.plan as PlanId) || "free",
      pendingPlan: (doc.pendingPlan as Exclude<PlanId, "free"> | null) ?? null,
      createdAt: doc.createdAt ?? new Date(),
    });
  } else {
    const users = await readJsonFile<StoredUser>(LOCAL_USERS_FILE);
    const found = users.find((u) => u.email === email);
    if (!found || !verifyPassword(input.password, found.passwordHash)) {
      throw new Error("Invalid email or password.");
    }
    user = toUserProfile({
      id: found._id,
      name: found.name,
      email: found.email,
      plan: found.plan,
      pendingPlan: found.pendingPlan,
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
}): Promise<{ requestId: string; user: UserProfile }> {
  const now = new Date();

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
      status: "pending",
      createdAt: now,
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
    status: "pending",
    createdAt: now.toISOString(),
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
        { $set: { status: "approved" } }
      );

    return toUserProfile({
      id: doc._id.toString(),
      name: String(doc.name || ""),
      email: String(doc.email || ""),
      plan,
      pendingPlan: null,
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
    createdAt: finalUser.createdAt,
  });
}
