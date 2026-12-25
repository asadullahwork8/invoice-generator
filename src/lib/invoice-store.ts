import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { getMongoDb, isMongoConfigured } from "@/lib/mongodb";
import { PlanId } from "@/lib/plans";
import { getDynamicDailyLimit, getSystemSettings } from "@/lib/settings-store";
import {
  ClientPaymentNotice,
  HistoryInvoiceItem,
  InvoiceCustomization,
  InvoiceData,
  InvoiceTotals,
  QuotaStatus,
  TemplateId,
} from "@/types/invoice";

export const QUOTA_WINDOW_MS = 24 * 60 * 60 * 1000;

interface StoredDocument {
  _id: string;
  shareId?: string;
  contentHash?: string;
  userId: string | null;
  planAtGeneration: PlanId;
  invoiceNumber: string;
  templateId: TemplateId;
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  clientIp: string;
  userAgent: string;
  viewCount?: number;
  lastViewedAt?: string | null;
  clientPaymentNotice?: ClientPaymentNotice | null;
  createdAt: string;
}

export function computeInvoiceContentHash(invoiceData: InvoiceData): string {
  const canonical = {
    documentMode: invoiceData.documentMode || "invoice",
    documentTitle: (invoiceData.documentTitle || "").trim(),
    invoiceNumber: (invoiceData.invoiceNumber || "").trim(),
    poNumber: (invoiceData.poNumber || "").trim(),
    paymentTerms: (invoiceData.paymentTerms || "").trim(),
    issueDate: (invoiceData.issueDate || "").trim(),
    dueDate: (invoiceData.dueDate || "").trim(),
    paidDate: (invoiceData.paidDate || "").trim(),
    currency: invoiceData.currency,
    sender: {
      company: (invoiceData.sender?.company || "").trim(),
      name: (invoiceData.sender?.name || "").trim(),
      email: (invoiceData.sender?.email || "").trim(),
      phone: (invoiceData.sender?.phone || "").trim(),
      address: (invoiceData.sender?.address || "").trim(),
      cityStateZip: (invoiceData.sender?.cityStateZip || "").trim(),
      country: (invoiceData.sender?.country || "").trim(),
      taxId: (invoiceData.sender?.taxId || "").trim(),
      website: (invoiceData.sender?.website || "").trim(),
      logoDataUrl: invoiceData.sender?.logoDataUrl || "",
    },
    client: {
      company: (invoiceData.client?.company || "").trim(),
      name: (invoiceData.client?.name || "").trim(),
      email: (invoiceData.client?.email || "").trim(),
      phone: (invoiceData.client?.phone || "").trim(),
      address: (invoiceData.client?.address || "").trim(),
      cityStateZip: (invoiceData.client?.cityStateZip || "").trim(),
      country: (invoiceData.client?.country || "").trim(),
      taxId: (invoiceData.client?.taxId || "").trim(),
      website: (invoiceData.client?.website || "").trim(),
    },
    items: (invoiceData.items || []).map((item) => ({
      description: (item.description || "").trim(),
      details: (item.details || "").trim(),
      quantity: Number(item.quantity) || 0,
      unit: (item.unit || "").trim(),
      unitPrice: Number(item.unitPrice) || 0,
    })),
    taxLabel: (invoiceData.taxLabel || "").trim(),
    taxRate: Number(invoiceData.taxRate) || 0,
    discountType: invoiceData.discountType,
    discountValue: Number(invoiceData.discountValue) || 0,
    shipping: Number(invoiceData.shipping) || 0,
    amountPaid: Number(invoiceData.amountPaid) || 0,
    notes: (invoiceData.notes || "").trim(),
    terms: (invoiceData.terms || "").trim(),
    paymentDetails: (invoiceData.paymentDetails || "").trim(),
    signatureName: (invoiceData.signatureName || "").trim(),
    signatureTitle: (invoiceData.signatureTitle || "").trim(),
    qrValue: (invoiceData.qrValue || "").trim(),
  };

  return crypto
    .createHash("sha256")
    .update(JSON.stringify(canonical))
    .digest("hex");
}

function generateShareId(invoiceNumber: string): string {
  const slug = (invoiceNumber || "inv")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 20);
  const rand = crypto.randomBytes(5).toString("hex");
  return `${slug || "inv"}-${rand}`;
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
  plan: PlanId,
  limit: number | null,
  storageMode: "mongodb" | "local-dev"
): QuotaStatus {
  const used = timestampsInWindow.length;
  const isUnlimited = limit === null;
  const remaining = isUnlimited ? null : Math.max(0, limit - used);
  const isLimitReached = isUnlimited ? false : used >= limit;

  let resetAt: string | null = null;
  if (!isUnlimited && timestampsInWindow.length > 0) {
    const oldestMs = Math.min(...timestampsInWindow.map((d) => d.getTime()));
    resetAt = new Date(oldestMs + QUOTA_WINDOW_MS).toISOString();
  }

  return {
    used,
    limit,
    remaining,
    isUnlimited,
    isLimitReached,
    resetAt,
    plan,
    storageMode,
  };
}

export async function getQuotaForIp(
  clientIp: string,
  plan: PlanId = "free"
): Promise<QuotaStatus> {
  const cutoff = new Date(Date.now() - QUOTA_WINDOW_MS);
  const settings = await getSystemSettings();
  const limit = getDynamicDailyLimit(plan, settings);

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
    return buildQuotaStatus(timestamps, plan, limit, "mongodb");
  }

  const localRecords = await readLocalRecords();
  const timestamps = localRecords
    .filter(
      (r) =>
        r.clientIp === clientIp &&
        new Date(r.createdAt).getTime() >= cutoff.getTime()
    )
    .map((r) => new Date(r.createdAt))
    .sort((a, b) => a.getTime() - b.getTime());

  return buildQuotaStatus(timestamps, plan, limit, "local-dev");
}

export interface SaveInvoiceInput {
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  clientIp: string;
  userAgent: string;
  userId: string | null;
  plan: PlanId;
}

export type SaveInvoiceResult =
  | {
      allowed: true;
      reused: boolean;
      invoiceId: string;
      shareId: string;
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
  const contentHash = computeInvoiceContentHash(input.invoiceData);
  const cutoff = new Date(Date.now() - QUOTA_WINDOW_MS);

  // Deduplicate unchanged invoices within the active 24h quota window so
  // repeated downloads, prints, live-link copies, or WhatsApp shares do not
  // deduct additional quota until the invoice content itself is modified.
  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const col = db.collection("invoices");
    const existing = await col.findOne(
      {
        clientIp: input.clientIp,
        contentHash,
        createdAt: { $gte: cutoff },
      },
      { sort: { createdAt: -1 } }
    );

    if (existing) {
      const existingShareId =
        typeof existing.shareId === "string" && existing.shareId
          ? existing.shareId
          : generateShareId(input.invoiceData.invoiceNumber || "inv");

      if (!existing.shareId) {
        await col.updateOne(
          { _id: existing._id },
          { $set: { shareId: existingShareId } }
        );
      }

      const currentQuota = await getQuotaForIp(input.clientIp, input.plan);
      return {
        allowed: true,
        reused: true,
        invoiceId: existing._id.toString(),
        shareId: existingShareId,
        createdAt:
          existing.createdAt instanceof Date
            ? existing.createdAt.toISOString()
            : String(existing.createdAt),
        quota: currentQuota,
      };
    }
  } else {
    const localRecords = await readLocalRecords();
    const existing = [...localRecords]
      .reverse()
      .find(
        (r) =>
          r.clientIp === input.clientIp &&
          r.contentHash === contentHash &&
          new Date(r.createdAt).getTime() >= cutoff.getTime()
      );

    if (existing) {
      const currentQuota = await getQuotaForIp(input.clientIp, input.plan);
      return {
        allowed: true,
        reused: true,
        invoiceId: existing._id,
        shareId:
          existing.shareId ||
          generateShareId(input.invoiceData.invoiceNumber || "inv"),
        createdAt: existing.createdAt,
        quota: currentQuota,
      };
    }
  }

  const currentQuota = await getQuotaForIp(input.clientIp, input.plan);

  if (currentQuota.isLimitReached) {
    return {
      allowed: false,
      quota: currentQuota,
    };
  }

  const now = new Date();
  const shareId = generateShareId(input.invoiceData.invoiceNumber || "inv");
  const docBase = {
    shareId,
    contentHash,
    userId: input.userId,
    planAtGeneration: input.plan,
    invoiceNumber: input.invoiceData.invoiceNumber || "UNNUMBERED",
    templateId: input.customization.templateId,
    invoiceData: input.invoiceData,
    customization: input.customization,
    totals: input.totals,
    clientIp: input.clientIp,
    userAgent: input.userAgent,
    viewCount: 0,
    lastViewedAt: null as Date | null,
    clientPaymentNotice: null as ClientPaymentNotice | null,
    createdAt: now,
  };

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const col = db.collection("invoices");
    await col.createIndex({ shareId: 1 }, { sparse: true });
    await col.createIndex({ clientIp: 1, contentHash: 1, createdAt: -1 });
    const result = await col.insertOne(docBase);
    const updatedQuota = await getQuotaForIp(input.clientIp, input.plan);
    return {
      allowed: true,
      reused: false,
      invoiceId: result.insertedId.toString(),
      shareId,
      createdAt: now.toISOString(),
      quota: updatedQuota,
    };
  }

  const localRecords = await readLocalRecords();
  const id = crypto.randomUUID();
  localRecords.push({
    ...docBase,
    _id: id,
    lastViewedAt: null,
    createdAt: now.toISOString(),
  });
  await writeLocalRecords(localRecords);
  const updatedQuota = await getQuotaForIp(input.clientIp, input.plan);

  return {
    allowed: true,
    reused: false,
    invoiceId: id,
    shareId,
    createdAt: now.toISOString(),
    quota: updatedQuota,
  };
}

export interface PublicSharedInvoice {
  shareId: string;
  invoiceNumber: string;
  templateId: TemplateId;
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  canRemoveWatermark: boolean;
  viewCount: number;
  lastViewedAt: string | null;
  clientPaymentNotice: ClientPaymentNotice | null;
  createdAt: string;
}

export async function getSharedInvoiceByShareId(
  shareId: string,
  recordView = true
): Promise<PublicSharedInvoice | null> {
  const cleaned = shareId.trim();
  if (!cleaned) return null;

  const now = new Date();

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const col = db.collection("invoices");
    const doc = recordView
      ? await col.findOneAndUpdate(
          { shareId: cleaned },
          { $inc: { viewCount: 1 }, $set: { lastViewedAt: now } },
          { returnDocument: "after" }
        )
      : await col.findOne({ shareId: cleaned });

    if (!doc) return null;
    const plan = (doc.planAtGeneration as PlanId) || "free";
    return {
      shareId: String(doc.shareId),
      invoiceNumber: String(doc.invoiceNumber || "UNNUMBERED"),
      templateId: doc.templateId as TemplateId,
      invoiceData: doc.invoiceData as InvoiceData,
      customization: doc.customization as InvoiceCustomization,
      totals: doc.totals as InvoiceTotals,
      canRemoveWatermark: plan === "basic" || plan === "pro" || plan === "premium",
      viewCount: Number(doc.viewCount ?? 0),
      lastViewedAt: doc.lastViewedAt
        ? doc.lastViewedAt instanceof Date
          ? doc.lastViewedAt.toISOString()
          : String(doc.lastViewedAt)
        : null,
      clientPaymentNotice:
        (doc.clientPaymentNotice as ClientPaymentNotice | null) ?? null,
      createdAt:
        doc.createdAt instanceof Date
          ? doc.createdAt.toISOString()
          : String(doc.createdAt),
    };
  }

  const localRecords = await readLocalRecords();
  const target = localRecords.find((r) => r.shareId === cleaned);
  if (!target) return null;

  if (recordView) {
    target.viewCount = (target.viewCount ?? 0) + 1;
    target.lastViewedAt = now.toISOString();
    await writeLocalRecords(localRecords);
  }

  const plan = target.planAtGeneration || "free";
  return {
    shareId: target.shareId || cleaned,
    invoiceNumber: target.invoiceNumber,
    templateId: target.templateId,
    invoiceData: target.invoiceData,
    customization: target.customization,
    totals: target.totals,
    canRemoveWatermark: plan === "basic" || plan === "pro" || plan === "premium",
    viewCount: target.viewCount ?? 0,
    lastViewedAt: target.lastViewedAt ?? null,
    clientPaymentNotice: target.clientPaymentNotice ?? null,
    createdAt: target.createdAt,
  };
}

export async function submitClientPaymentNotice(
  shareId: string,
  input: { payerName: string; transactionRef: string; note: string }
): Promise<ClientPaymentNotice | null> {
  const cleaned = shareId.trim();
  if (!cleaned) return null;

  const notice: ClientPaymentNotice = {
    payerName: input.payerName.trim(),
    transactionRef: input.transactionRef.trim(),
    note: input.note.trim(),
    submittedAt: new Date().toISOString(),
  };

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const res = await db
      .collection("invoices")
      .updateOne({ shareId: cleaned }, { $set: { clientPaymentNotice: notice } });
    return res.matchedCount > 0 ? notice : null;
  }

  const localRecords = await readLocalRecords();
  const target = localRecords.find((r) => r.shareId === cleaned);
  if (!target) return null;
  target.clientPaymentNotice = notice;
  await writeLocalRecords(localRecords);
  return notice;
}

export async function listUserHistoryInvoices(
  userId: string,
  limit = 50
): Promise<HistoryInvoiceItem[]> {
  const safeLimit = Math.min(100, Math.max(1, limit));

  if (shouldUseMongo()) {
    const db = await getMongoDb();
    const docs = await db
      .collection("invoices")
      .find({ userId })
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .toArray();

    return docs.map((d) => ({
      id: d._id.toString(),
      shareId: d.shareId ? String(d.shareId) : undefined,
      invoiceNumber: String(d.invoiceNumber || "UNNUMBERED"),
      templateId: d.templateId as TemplateId,
      total: Number(d.totals?.total ?? 0),
      currency: d.invoiceData?.currency ?? "USD",
      clientName:
        d.invoiceData?.client?.company || d.invoiceData?.client?.name || "Unnamed Client",
      viewCount: Number(d.viewCount ?? 0),
      lastViewedAt: d.lastViewedAt
        ? d.lastViewedAt instanceof Date
          ? d.lastViewedAt.toISOString()
          : String(d.lastViewedAt)
        : null,
      clientPaymentNotice:
        (d.clientPaymentNotice as ClientPaymentNotice | null) ?? null,
      createdAt:
        d.createdAt instanceof Date
          ? d.createdAt.toISOString()
          : String(d.createdAt),
      invoiceData: d.invoiceData as InvoiceData,
      customization: d.customization as InvoiceCustomization,
    }));
  }

  const localRecords = await readLocalRecords();
  return localRecords
    .filter((r) => r.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, safeLimit)
    .map((d) => ({
      id: d._id,
      shareId: d.shareId,
      invoiceNumber: d.invoiceNumber,
      templateId: d.templateId,
      total: d.totals?.total ?? 0,
      currency: d.invoiceData?.currency ?? "USD",
      clientName:
        d.invoiceData?.client?.company || d.invoiceData?.client?.name || "Unnamed Client",
      viewCount: d.viewCount ?? 0,
      lastViewedAt: d.lastViewedAt ?? null,
      clientPaymentNotice: d.clientPaymentNotice ?? null,
      createdAt: d.createdAt,
      invoiceData: d.invoiceData,
      customization: d.customization,
    }));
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
      userId: d.userId ?? null,
      planAtGeneration: d.planAtGeneration ?? "free",
      invoiceNumber: d.invoiceNumber,
      templateId: d.templateId,
      clientIp: d.clientIp,
      userAgent: d.userAgent ?? "",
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
      userId: d.userId ?? null,
      planAtGeneration: d.planAtGeneration ?? "free",
      invoiceNumber: d.invoiceNumber,
      templateId: d.templateId,
      clientIp: d.clientIp,
      userAgent: d.userAgent ?? "",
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
