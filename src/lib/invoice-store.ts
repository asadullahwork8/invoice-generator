import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";
import {
  InvoiceCustomization,
  InvoiceData,
  InvoiceTotals,
  QuotaStatus,
  TemplateId,
} from "@/types/invoice";

export const DAILY_INVOICE_LIMIT = 7;
export const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;

interface StoredDocument {
  _id: string;
  invoiceNumber: string;
  templateId: TemplateId;
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  clientIp: string;
  userAgent: string;
  createdAt: string;
}

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const LOCAL_DATA_FILE = path.join(LOCAL_DATA_DIR, "invoices.json");

function shouldUseMongo(): boolean {
  if (isMongoConfigured()) return true;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MONGODB_URI is required in production. Please add MONGODB_URI in your Vercel environment variables."
    );
  }
  return false;
}

async function readLocalRecords(): Promise<StoredDocument[]> {
  try {
    const raw = await fs.readFile(LOCAL_DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalRecords(records: StoredDocument[]): Promise<void> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  await fs.writeFile(LOCAL_DATA_FILE, JSON.stringify(records, null, 2), "utf8");
}

function buildQuotaStatus(
  timestampsInWindow: Date[],
  storageMode: "mongodb" | "local-dev"
): QuotaStatus {
  const used = timestampsInWindow.length;
  const remaining = Math.max(0, DAILY_INVOICE_LIMIT - used);
  const isLimitReached = used >= DAILY_INVOICE_LIMIT;

  let resetAt: string | null = null;
  if (timestampsInWindow.length > 0) {
    const oldestMs = Math.min(...timestampsInWindow.map((d) => d.getTime()));
    resetAt = new Date(oldestMs + QUOTA_WINDOW_MS).toISOString();
  }

  return {
    used,
    limit: DAILY_INVOICE_LIMIT,
    remaining,
    isLimitReached,
    resetAt,
    storageMode,
  };
}

export async function getQuotaForIp(clientIp: string): Promise<QuotaStatus> {
  const cutoff = new Date(Date.now() - QUOTA_WINDOW_MS);

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const docs = await db
      .collection("invoices")
      .find(
        { clientIp, createdAt: { $gte: cutoff } },
        { projection: { createdAt: 1 }, sort: { createdAt: 1 } }
      )
      .toArray();

    const timestamps = docs.map((d) =>
      d.createdAt instanceof Date ? d.createdAt : new Date(d.createdAt)
    );
    return buildQuotaStatus(timestamps, "mongodb");
  }

  const localRecords = await readLocalRecords();
  const timestamps = localRecords
    .filter(
      (r) =>
        r.clientIp === clientIp && new Date(r.createdAt).getTime() >= cutoff.getTime()
    )
    .map((r) => new Date(r.createdAt))
    .sort((a, b) => a.getTime() - b.getTime());

  return buildQuotaStatus(timestamps, "local-dev");
}

export interface SaveInvoiceInput {
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  clientIp: string;
  userAgent: string;
}

export type SaveInvoiceResult =
  | {
      allowed: true;
      invoiceId: string;
      createdAt: string;
      quota: QuotaStatus;
    }
  | {
      allowed: false;
      quota: QuotaStatus;
    };

export async function recordInvoiceGeneration(
  input: SaveInvoiceInput
): Promise<SaveInvoiceResult> {
  const currentQuota = await getQuotaForIp(input.clientIp);

  if (currentQuota.isLimitReached) {
    return {
      allowed: false,
      quota: currentQuota,
    };
  }

  const now = new Date();
  const docBase = {
    invoiceNumber: input.invoiceData.invoiceNumber || "UNNUMBERED",
    templateId: input.customization.templateId,
    invoiceData: input.invoiceData,
    customization: input.customization,
    totals: input.totals,
    clientIp: input.clientIp,
    userAgent: input.userAgent,
    createdAt: now,
  };

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const result = await db.collection("invoices").insertOne(docBase);
    const updatedQuota = await getQuotaForIp(input.clientIp);
    return {
      allowed: true,
      invoiceId: result.insertedId.toString(),
      createdAt: now.toISOString(),
      quota: updatedQuota,
    };
  }

  const localRecords = await readLocalRecords();
  const id = crypto.randomUUID();
  localRecords.push({
    ...docBase,
    _id: id,
    createdAt: now.toISOString(),
  });
  await writeLocalRecords(localRecords);
  const updatedQuota = await getQuotaForIp(input.clientIp);

  return {
    allowed: true,
    invoiceId: id,
    createdAt: now.toISOString(),
    quota: updatedQuota,
  };
}

export async function listStoredInvoicesForAdmin(limit = 50) {
  const safeLimit = Math.min(200, Math.max(1, limit));

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const docs = await db
      .collection("invoices")
      .find({})
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .toArray();

    return docs.map((d) => ({
      id: d._id.toString(),
      invoiceNumber: d.invoiceNumber,
      templateId: d.templateId,
      clientIp: d.clientIp,
      total: d.totals?.total ?? 0,
      currency: d.invoiceData?.currency ?? "USD",
      senderCompany: d.invoiceData?.sender?.company || d.invoiceData?.sender?.name || "",
      clientCompany: d.invoiceData?.client?.company || d.invoiceData?.client?.name || "",
      createdAt: d.createdAt,
      invoiceData: d.invoiceData,
      customization: d.customization,
      totals: d.totals,
    }));
  }

  const localRecords = await readLocalRecords();
  return [...localRecords]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, safeLimit)
    .map((d) => ({
      id: d._id,
      invoiceNumber: d.invoiceNumber,
      templateId: d.templateId,
      clientIp: d.clientIp,
      total: d.totals?.total ?? 0,
      currency: d.invoiceData?.currency ?? "USD",
      senderCompany: d.invoiceData?.sender?.company || d.invoiceData?.sender?.name || "",
      clientCompany: d.invoiceData?.client?.company || d.invoiceData?.client?.name || "",
      createdAt: d.createdAt,
      invoiceData: d.invoiceData,
      customization: d.customization,
      totals: d.totals,
    }));
}
