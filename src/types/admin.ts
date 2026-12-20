import { PlanId } from "@/lib/plans";
import { CurrencyCode, TemplateId } from "@/types/invoice";
import { DeviceCategory } from "@/lib/device";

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

export interface DailyCountPoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g. Dec 20
  count: number;
}

export interface DeviceBreakdown {
  mobile: number;
  desktop: number;
  tablet: number;
  unknown: number;
  primaryDevice: DeviceCategory;
  lastDeviceSummary: string;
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
  invoicesLast24h: number;
  invoicesLast7d: number;
  avgPerDay: number;
  daysOld: number;
  accountAgeLabel: string;
  primaryDevice: DeviceCategory;
  lastDeviceSummary: string;
  lastOs: string;
  lastBrowser: string;
  lastIp: string;
  lastActiveAt: string;
  lastActiveLabel: string;
  signupIp: string;
  loginCount: number;
  favoriteTemplate: string | null;
  createdAt: string;
}

export interface AdminUserDetail {
  user: AdminUserRecord;
  deviceBreakdown: DeviceBreakdown;
  dailySeries14d: DailyCountPoint[];
  knownIps: string[];
  templateUsage: { templateId: string; count: number }[];
  recentInvoices: {
    id: string;
    invoiceNumber: string;
    templateId: string;
    clientCompany: string;
    total: number;
    currency: CurrencyCode;
    clientIp: string;
    deviceType: DeviceCategory;
    browser: string;
    os: string;
    createdAt: string;
  }[];
  subscriptionRequests: AdminSubscriptionRequestRecord[];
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
  invoicesLast7d: number;
  totalUsers: number;
  newUsers7d: number;
  activeUsers7d: number;
  paidSubscribers: number;
  pendingRequests: number;
  blockedUsers: number;
  blockedIps: number;
  enabledTemplatesCount: number;
  totalTemplatesCount: number;
  mobileInvoicesCount: number;
  desktopInvoicesCount: number;
  tabletInvoicesCount: number;
  dailySeries14d: DailyCountPoint[];
}
