import { PlanId } from "@/lib/plans";
import { TemplateId } from "@/types/invoice";

export type PaymentMethodKey =
  | "easypaisa"
  | "jazzcash"
  | "bank_transfer"
  | "credit_card";

export interface PaymentAccountConfig {
  id: PaymentMethodKey;
  label: string;
  enabled: boolean;
  accountTitle: string;
  accountNumber: string;
  secondaryDetail: string; // e.g., Bank Name / IBAN / Network
  instructions: string;
}

export interface PlanPricingConfig {
  pricePkr: number;
  dailyLimit: number | null; // null = unlimited
}

export interface SystemSettings {
  freeDailyLimit: number;
  plans: {
    basic: PlanPricingConfig;
    pro: PlanPricingConfig;
    premium: PlanPricingConfig;
  };
  disabledTemplates: TemplateId[];
  paymentAccounts: PaymentAccountConfig[];
  updatedAt: string;
}

export interface BlockedIpRecord {
  id: string;
  ip: string;
  reason: string;
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  plan: PlanId;
  pendingPlan: Exclude<PlanId, "free"> | null;
  isBlocked: boolean;
  blockedReason: string;
  invoiceCount: number;
  createdAt: string;
}

export interface AdminSubscriptionRequestRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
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

export interface AdminOverviewStats {
  totalInvoices: number;
  invoicesLast24h: number;
  totalUsers: number;
  paidSubscribers: number;
  pendingRequests: number;
  blockedUsers: number;
  blockedIps: number;
  enabledTemplatesCount: number;
  totalTemplatesCount: number;
}
