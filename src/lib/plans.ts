export type PlanId = "free" | "basic" | "pro" | "premium";

export const BRAND_NAME = "InvoiceDesk";
export const BRAND_TAGLINE = "INVOICE GENERATOR";

export interface PlanDefinition {
  id: Exclude<PlanId, "free">;
  name: string;
  pricePkr: number;
  billingCycle: string;
  dailyLimit: number | null; // null = unlimited
  dailyLimitLabel: string;
  highlight?: boolean;
  summary: string;
  features: string[];
}

export const SUBSCRIPTION_PLANS: PlanDefinition[] = [
  {
    id: "basic",
    name: "Basic",
    pricePkr: 200,
    billingCycle: "month",
    dailyLimit: 15,
    dailyLimitLabel: "15 invoices / day",
    summary: "For freelancers and solo operators billing clients regularly.",
    features: [
      "15 invoices per day from one IP address",
      "Remove InvoiceDesk watermark on all PDFs & prints",
      "Full Invoice History access & re-editing",
      "Full access to CSV Cleaner Studio",
      "All 12 customizable built-in templates",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    pricePkr: 399,
    billingCycle: "month",
    dailyLimit: 25,
    dailyLimitLabel: "25 invoices / day",
    highlight: true,
    summary: "For growing studios, consultants, and active small businesses.",
    features: [
      "25 invoices per day from one IP address",
      "Remove InvoiceDesk watermark on all PDFs & prints",
      "Full Invoice History access & re-editing",
      "Full access to CSV Cleaner Studio",
      "All 12 customizable built-in templates",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    pricePkr: 999,
    billingCycle: "month",
    dailyLimit: null,
    dailyLimitLabel: "Unlimited invoices / day",
    summary: "For high-volume agencies, accounting teams, and enterprises.",
    features: [
      "Unlimited invoices per day (no daily cap)",
      "Remove InvoiceDesk watermark on all PDFs & prints",
      "Full Invoice History access & re-editing",
      "Full access to CSV Cleaner Studio",
      "All 12 templates + priority support",
    ],
  },
];

export function getDailyLimitForPlan(plan: PlanId): number | null {
  switch (plan) {
    case "basic":
      return 15;
    case "pro":
      return 25;
    case "premium":
      return null;
    default:
      return 7;
  }
}

export function isPaidPlan(plan: PlanId): boolean {
  return plan === "basic" || plan === "pro" || plan === "premium";
}

export function getPlanDisplayName(plan: PlanId): string {
  switch (plan) {
    case "basic":
      return "Basic";
    case "pro":
      return "Pro";
    case "premium":
      return "Premium";
    default:
      return "Free";
  }
}
