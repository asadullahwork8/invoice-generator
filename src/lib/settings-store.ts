import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { ObjectId } from "mongodb";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";
import { PlanId } from "@/lib/plans";
import { INVOICE_TEMPLATES } from "@/lib/templates";
import {
  BlockedIpRecord,
  PaymentAccountConfig,
  SystemSettings,
} from "@/types/admin";
import { TemplateId } from "@/types/invoice";

const SETTINGS_DOC_ID = "global";
const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const LOCAL_SETTINGS_FILE = path.join(LOCAL_DATA_DIR, "system_settings.json");
const LOCAL_BLOCKED_IPS_FILE = path.join(LOCAL_DATA_DIR, "blocked_ips.json");

function shouldUseMongo(): boolean {
  if (isMongoConfigured()) return true;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MONGODB_URI is required in production. Please add MONGODB_URI in your Vercel environment variables."
    );
  }
  return false;
}

export function getDefaultPaymentAccounts(): PaymentAccountConfig[] {
  return [
    {
      id: "easypaisa",
      label: "EasyPaisa",
      enabled: true,
      accountTitle: "InvoiceDesk Billing (Update in Admin)",
      accountNumber: "03XX-XXXXXXX",
      secondaryDetail: "EasyPaisa Mobile Account",
      instructions:
        "Send the exact plan amount via EasyPaisa app or USSD, then enter your Transaction ID (TID) below.",
    },
    {
      id: "jazzcash",
      label: "JazzCash",
      enabled: true,
      accountTitle: "InvoiceDesk Billing (Update in Admin)",
      accountNumber: "03XX-XXXXXXX",
      secondaryDetail: "JazzCash Mobile Account",
      instructions:
        "Transfer the exact amount to our JazzCash number and submit the Transaction ID (TID) below.",
    },
    {
      id: "bank_transfer",
      label: "Bank Transfer",
      enabled: true,
      accountTitle: "InvoiceDesk Billing (Update in Admin)",
      accountNumber: "PK00 XXXX 0000 0000 0000 0000",
      secondaryDetail: "Bank Name · IBFT / RAAST",
      instructions:
        "Transfer via RAAST or IBFT and submit your bank transfer reference number below.",
    },
    {
      id: "credit_card",
      label: "Credit / Debit Card",
      enabled: true,
      accountTitle: "InvoiceDesk Card Payment (Update in Admin)",
      accountNumber: "XXXX-XXXX-XXXX-XXXX",
      secondaryDetail: "Visa / Mastercard / Payment Link",
      instructions:
        "Complete card transfer using the details or payment link above, then submit your confirmation reference ID.",
    },
  ];
}

export function getDefaultSystemSettings(): SystemSettings {
  return {
    freeDailyLimit: 7,
    plans: {
      basic: { pricePkr: 200, dailyLimit: 15 },
      pro: { pricePkr: 399, dailyLimit: 25 },
      premium: { pricePkr: 999, dailyLimit: null },
    },
    disabledTemplates: [],
    paymentAccounts: getDefaultPaymentAccounts(),
    updatedAt: new Date(0).toISOString(),
  };
}

function normalizeSettings(raw: Partial<SystemSettings> | null | undefined): SystemSettings {
  const defaults = getDefaultSystemSettings();
  if (!raw) return defaults;

  const validTemplateIds = new Set(INVOICE_TEMPLATES.map((t) => t.id));
  const disabledRaw = Array.isArray(raw.disabledTemplates)
    ? (raw.disabledTemplates.filter((id) =>
        validTemplateIds.has(id as TemplateId)
      ) as TemplateId[])
    : [];

  // Always keep at least 1 template enabled
  const disabledTemplates =
    disabledRaw.length >= INVOICE_TEMPLATES.length
      ? disabledRaw.slice(0, INVOICE_TEMPLATES.length - 1)
      : disabledRaw;

  const freeDailyLimit =
    typeof raw.freeDailyLimit === "number" &&
    Number.isFinite(raw.freeDailyLimit) &&
    raw.freeDailyLimit >= 1
      ? Math.floor(raw.freeDailyLimit)
      : defaults.freeDailyLimit;

  const mergePlan = (
    incoming: { pricePkr?: number; dailyLimit?: number | null } | undefined,
    fallback: { pricePkr: number; dailyLimit: number | null }
  ) => ({
    pricePkr:
      typeof incoming?.pricePkr === "number" &&
      Number.isFinite(incoming.pricePkr) &&
      incoming.pricePkr >= 0
        ? Math.round(incoming.pricePkr)
        : fallback.pricePkr,
    dailyLimit:
      incoming?.dailyLimit === null
        ? null
        : typeof incoming?.dailyLimit === "number" &&
          Number.isFinite(incoming.dailyLimit) &&
          incoming.dailyLimit >= 1
        ? Math.floor(incoming.dailyLimit)
        : fallback.dailyLimit,
  });

  const incomingAccounts = Array.isArray(raw.paymentAccounts)
    ? raw.paymentAccounts
    : [];
  const paymentAccounts: PaymentAccountConfig[] = defaults.paymentAccounts.map(
    (def) => {
      const found = incomingAccounts.find((a) => a.id === def.id);
      if (!found) return def;
      return {
        id: def.id,
        label: found.label?.trim() || def.label,
        enabled: typeof found.enabled === "boolean" ? found.enabled : def.enabled,
        accountTitle: found.accountTitle ?? def.accountTitle,
        accountNumber: found.accountNumber ?? def.accountNumber,
        secondaryDetail: found.secondaryDetail ?? def.secondaryDetail,
        instructions: found.instructions ?? def.instructions,
      };
    }
  );

  return {
    freeDailyLimit,
    plans: {
      basic: mergePlan(raw.plans?.basic, defaults.plans.basic),
      pro: mergePlan(raw.plans?.pro, defaults.plans.pro),
      premium: mergePlan(raw.plans?.premium, defaults.plans.premium),
    },
    disabledTemplates,
    paymentAccounts,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : defaults.updatedAt,
  };
}

export async function getSystemSettings(): Promise<SystemSettings> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const doc = await db
      .collection("system_settings")
      .findOne({ key: SETTINGS_DOC_ID });
    if (!doc) return getDefaultSystemSettings();
    return normalizeSettings(doc as unknown as Partial<SystemSettings>);
  }

  try {
    const raw = await fs.readFile(LOCAL_SETTINGS_FILE, "utf8");
    return normalizeSettings(JSON.parse(raw) as Partial<SystemSettings>);
  } catch {
    return getDefaultSystemSettings();
  }
}

export async function updateSystemSettings(
  patch: Partial<SystemSettings>
): Promise<SystemSettings> {
  const current = await getSystemSettings();
  const merged = normalizeSettings({
    ...current,
    ...patch,
    plans: {
      basic: patch.plans?.basic ?? current.plans.basic,
      pro: patch.plans?.pro ?? current.plans.pro,
      premium: patch.plans?.premium ?? current.plans.premium,
    },
    paymentAccounts: patch.paymentAccounts ?? current.paymentAccounts,
    disabledTemplates: patch.disabledTemplates ?? current.disabledTemplates,
    updatedAt: new Date().toISOString(),
  });

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    await db
      .collection("system_settings")
      .updateOne(
        { key: SETTINGS_DOC_ID },
        { $set: { key: SETTINGS_DOC_ID, ...merged } },
        { upsert: true }
      );
    return merged;
  }

  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  await fs.writeFile(LOCAL_SETTINGS_FILE, JSON.stringify(merged, null, 2), "utf8");
  return merged;
}

export function getDynamicDailyLimit(
  plan: PlanId,
  settings: SystemSettings
): number | null {
  switch (plan) {
    case "basic":
      return settings.plans.basic.dailyLimit;
    case "pro":
      return settings.plans.pro.dailyLimit;
    case "premium":
      return settings.plans.premium.dailyLimit;
    default:
      return settings.freeDailyLimit;
  }
}

export async function listBlockedIps(): Promise<BlockedIpRecord[]> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const col = db.collection("blocked_ips");
    const docs = await col.find({}).sort({ createdAt: -1 }).toArray();
    return docs.map((d) => ({
      id: d._id.toString(),
      ip: String(d.ip || ""),
      reason: String(d.reason || ""),
      createdAt:
        d.createdAt instanceof Date
          ? d.createdAt.toISOString()
          : String(d.createdAt),
    }));
  }

  try {
    const raw = await fs.readFile(LOCAL_BLOCKED_IPS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function getBlockedIpRecord(
  ip: string
): Promise<BlockedIpRecord | null> {
  const cleaned = ip.trim();
  if (!cleaned) return null;

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const doc = await db.collection("blocked_ips").findOne({ ip: cleaned });
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      ip: String(doc.ip),
      reason: String(doc.reason || ""),
      createdAt:
        doc.createdAt instanceof Date
          ? doc.createdAt.toISOString()
          : String(doc.createdAt),
    };
  }

  const all = await listBlockedIps();
  return all.find((r) => r.ip === cleaned) ?? null;
}

export async function addBlockedIp(
  ipInput: string,
  reasonInput: string
): Promise<BlockedIpRecord> {
  const ip = ipInput.trim();
  const reason = reasonInput.trim() || "Blocked by administrator";
  const now = new Date();

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const col = db.collection("blocked_ips");
    await col.createIndex({ ip: 1 }, { unique: true });

    const existing = await col.findOne({ ip });
    if (existing) {
      await col.updateOne({ _id: existing._id }, { $set: { reason } });
      return {
        id: existing._id.toString(),
        ip,
        reason,
        createdAt:
          existing.createdAt instanceof Date
            ? existing.createdAt.toISOString()
            : String(existing.createdAt),
      };
    }

    const res = await col.insertOne({ ip, reason, createdAt: now });
    return {
      id: res.insertedId.toString(),
      ip,
      reason,
      createdAt: now.toISOString(),
    };
  }

  const all = await listBlockedIps();
  const existing = all.find((r) => r.ip === ip);
  if (existing) {
    existing.reason = reason;
    await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
    await fs.writeFile(LOCAL_BLOCKED_IPS_FILE, JSON.stringify(all, null, 2), "utf8");
    return existing;
  }

  const created: BlockedIpRecord = {
    id: crypto.randomUUID(),
    ip,
    reason,
    createdAt: now.toISOString(),
  };
  all.unshift(created);
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  await fs.writeFile(LOCAL_BLOCKED_IPS_FILE, JSON.stringify(all, null, 2), "utf8");
  return created;
}

export async function removeBlockedIp(idOrIp: string): Promise<void> {
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const col = db.collection("blocked_ips");
    if (ObjectId.isValid(idOrIp)) {
      await col.deleteOne({ _id: new ObjectId(idOrIp) });
    } else {
      await col.deleteOne({ ip: idOrIp.trim() });
    }
    return;
  }

  const all = await listBlockedIps();
  const filtered = all.filter((r) => r.id !== idOrIp && r.ip !== idOrIp.trim());
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  await fs.writeFile(
    LOCAL_BLOCKED_IPS_FILE,
    JSON.stringify(filtered, null, 2),
    "utf8"
  );
}
