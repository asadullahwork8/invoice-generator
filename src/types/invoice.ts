import type { PlanId } from "@/lib/plans";

export type CurrencyCode =
  | "USD"
  | "EUR"
  | "GBP"
  | "PKR"
  | "INR"
  | "CAD"
  | "AUD"
  | "AED"
  | "SAR"
  | "JPY";

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
}

export const CURRENCIES: CurrencyConfig[] = [
  { code: "USD", symbol: "$", name: "US Dollar", locale: "en-US" },
  { code: "EUR", symbol: "€", name: "Euro", locale: "de-DE" },
  { code: "GBP", symbol: "£", name: "British Pound", locale: "en-GB" },
  { code: "PKR", symbol: "Rs", name: "Pakistani Rupee", locale: "en-PK" },
  { code: "INR", symbol: "₹", name: "Indian Rupee", locale: "en-IN" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar", locale: "en-CA" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", locale: "en-AU" },
  { code: "AED", symbol: "AED", name: "UAE Dirham", locale: "en-AE" },
  { code: "SAR", symbol: "SAR", name: "Saudi Riyal", locale: "en-SA" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", locale: "ja-JP" },
];

export type TemplateId =
  | "classic-ledger"
  | "executive-band"
  | "swiss-grid"
  | "sidebar-stripe"
  | "minimal-monochrome"
  | "corporate-split"
  | "editorial-serif"
  | "technical-spec"
  | "top-accent-bar"
  | "dark-header"
  | "boxed-statement"
  | "modern-studio";

export type FontChoice = "sans" | "serif" | "mono";
export type DensityChoice = "compact" | "standard" | "spacious";

export interface PartyInfo {
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  cityStateZip: string;
  country: string;
  taxId: string;
  website?: string;
  logoDataUrl?: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  details: string;
  quantity: number;
  unit: string;
  unitPrice: number;
}

export type DocumentMode = "invoice" | "quotation" | "receipt";

export interface InvoiceData {
  documentMode?: DocumentMode;
  documentTitle: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  paidDate?: string;
  poNumber: string;
  paymentTerms: string;
  currency: CurrencyCode;
  sender: PartyInfo;
  client: PartyInfo;
  items: InvoiceLineItem[];
  taxLabel: string;
  taxRate: number;
  discountType: "percent" | "fixed";
  discountValue: number;
  shipping: number;
  amountPaid: number;
  notes: string;
  terms: string;
  paymentDetails: string;
  signatureName: string;
  signatureTitle: string;
  qrValue?: string;
}

export interface InvoiceCustomization {
  templateId: TemplateId;
  accentColor: string;
  fontFamily: FontChoice;
  density: DensityChoice;
  showLogo: boolean;
  showPoNumber: boolean;
  showItemDetails: boolean;
  showTax: boolean;
  showDiscount: boolean;
  showShipping: boolean;
  showAmountPaid: boolean;
  showPaymentDetails: boolean;
  showNotes: boolean;
  showTerms: boolean;
  showSignature: boolean;
  showQrCode?: boolean;
  removeWatermark: boolean;
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  shippingAmount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
}

export interface QuotaStatus {
  used: number;
  limit: number | null;
  remaining: number | null;
  isUnlimited: boolean;
  isLimitReached: boolean;
  resetAt: string | null;
  plan: PlanId;
  storageMode?: "mongodb" | "local-dev";
  isBlocked?: boolean;
  blockedReason?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  pendingPlan?: Exclude<PlanId, "free"> | null;
  isBlocked?: boolean;
  blockedReason?: string;
  createdAt: string;
}

export interface ClientPaymentNotice {
  payerName: string;
  transactionRef: string;
  note: string;
  submittedAt: string;
}

export interface HistoryInvoiceItem {
  id: string;
  shareId?: string;
  invoiceNumber: string;
  templateId: TemplateId;
  total: number;
  currency: CurrencyCode;
  clientName: string;
  viewCount?: number;
  lastViewedAt?: string | null;
  clientPaymentNotice?: ClientPaymentNotice | null;
  createdAt: string;
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
}

export interface StoredInvoiceRecord {
  _id?: string;
  invoiceNumber: string;
  templateId: TemplateId;
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  clientIp: string;
  userAgent: string;
  createdAt: Date;
}
