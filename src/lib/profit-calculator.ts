import { CurrencyCode, CURRENCIES } from "@/types/invoice";

export type ProfitMode = "ecommerce" | "service" | "reverse";

export interface ProfitInputs {
  mode: ProfitMode;
  label: string;
  currency: CurrencyCode;
  // Shared / E-commerce
  sellingPrice: number;
  unitCost: number;
  quantity: number;
  shippingCost: number;
  packagingCost: number;
  marketingCost: number; // Ad spend / CPA per order
  platformFeePercent: number; // Marketplace / Daraz / Shopify / Upwork %
  paymentFeePercent: number; // Gateway / COD / Wise / Stripe %
  paymentFeeFixed: number; // Fixed fee per order/invoice
  taxPercent: number; // GST / VAT / Withholding %
  taxInclusive: boolean;
  returnRatePercent: number; // COD RTO / return rate %
  fixedOverhead: number; // Monthly / project fixed overhead
  // Service mode specific
  estimatedHours: number;
  hourlyCostRate: number;
  subcontractorCost: number;
  // Reverse mode specific
  targetMarginPercent: number;
}

export interface ProfitBreakdown {
  revenuePerUnit: number;
  totalRevenue: number;
  grossCostPerUnit: number;
  fulfillmentPerUnit: number;
  marketingPerUnit: number;
  platformFeePerUnit: number;
  paymentFeePerUnit: number;
  taxPerUnit: number;
  returnLossPerUnit: number;
  totalVariableCostPerUnit: number;
  grossProfitPerUnit: number;
  netProfitPerUnit: number;
  totalNetProfit: number;
  grossMarginPercent: number;
  netMarginPercent: number;
  markupPercent: number;
  roiPercent: number;
  breakEvenPrice: number;
  breakEvenUnits: number | null;
  effectiveHourlyRate: number | null;
  recommendedSellingPrice: number | null;
  feasibleTarget: boolean;
  shares: {
    cogsPct: number;
    opsAndAdsPct: number;
    feesAndTaxPct: number;
    profitPct: number;
  };
}

export interface SavedProfitScenario {
  id: string;
  savedAt: string;
  inputs: ProfitInputs;
  summary: {
    revenue: number;
    totalCost: number;
    netProfit: number;
    netMarginPercent: number;
    roiPercent: number;
  };
}

export const DEFAULT_PROFIT_INPUTS: ProfitInputs = {
  mode: "ecommerce",
  label: "Wireless Earbuds (COD Order)",
  currency: "PKR",
  sellingPrice: 4500,
  unitCost: 1850,
  quantity: 100,
  shippingCost: 250,
  packagingCost: 80,
  marketingCost: 420,
  platformFeePercent: 0,
  paymentFeePercent: 2.5,
  paymentFeeFixed: 0,
  taxPercent: 5,
  taxInclusive: true,
  returnRatePercent: 8,
  fixedOverhead: 15000,
  estimatedHours: 40,
  hourlyCostRate: 1500,
  subcontractorCost: 12000,
  targetMarginPercent: 30,
};

export const PROFIT_PRESETS: Record<string, ProfitInputs> = {
  codPkr: {
    ...DEFAULT_PROFIT_INPUTS,
    mode: "ecommerce",
    label: "PKR E-Commerce COD Order",
    currency: "PKR",
    sellingPrice: 4500,
    unitCost: 1850,
    quantity: 100,
    shippingCost: 250,
    packagingCost: 80,
    marketingCost: 420,
    platformFeePercent: 0,
    paymentFeePercent: 2.5,
    paymentFeeFixed: 0,
    taxPercent: 5,
    taxInclusive: true,
    returnRatePercent: 8,
    fixedOverhead: 15000,
  },
  freelanceWeb: {
    ...DEFAULT_PROFIT_INPUTS,
    mode: "service",
    label: "Freelance Website Project",
    currency: "PKR",
    sellingPrice: 120000,
    unitCost: 0,
    quantity: 1,
    shippingCost: 0,
    packagingCost: 0,
    marketingCost: 5000,
    platformFeePercent: 10,
    paymentFeePercent: 2,
    paymentFeeFixed: 0,
    taxPercent: 0,
    taxInclusive: false,
    returnRatePercent: 0,
    fixedOverhead: 8000,
    estimatedHours: 36,
    hourlyCostRate: 1200,
    subcontractorCost: 15000,
  },
  usdShopify: {
    ...DEFAULT_PROFIT_INPUTS,
    mode: "ecommerce",
    label: "USD Shopify Store SKU",
    currency: "USD",
    sellingPrice: 69,
    unitCost: 18,
    quantity: 250,
    shippingCost: 6.5,
    packagingCost: 1.5,
    marketingCost: 14,
    platformFeePercent: 2,
    paymentFeePercent: 2.9,
    paymentFeeFixed: 0.3,
    taxPercent: 0,
    taxInclusive: false,
    returnRatePercent: 4,
    fixedOverhead: 600,
  },
  reverseTarget: {
    ...DEFAULT_PROFIT_INPUTS,
    mode: "reverse",
    label: "Target 35% Margin Pricing",
    currency: "PKR",
    sellingPrice: 0,
    unitCost: 2200,
    quantity: 50,
    shippingCost: 250,
    packagingCost: 100,
    marketingCost: 350,
    platformFeePercent: 5,
    paymentFeePercent: 2.5,
    paymentFeeFixed: 0,
    taxPercent: 8,
    taxInclusive: true,
    returnRatePercent: 5,
    fixedOverhead: 0,
    targetMarginPercent: 35,
  },
};

const STORAGE_KEY = "invoicedesk_profit_scenarios_v1";

export function formatCurrencyAmount(
  amount: number,
  currency: CurrencyCode
): string {
  const cfg = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];
  const safe = Number.isFinite(amount) ? amount : 0;
  const absFormatted = new Intl.NumberFormat(cfg.locale, {
    minimumFractionDigits: currency === "PKR" || currency === "JPY" ? 0 : 2,
    maximumFractionDigits: currency === "PKR" || currency === "JPY" ? 0 : 2,
  }).format(Math.abs(safe));
  return `${safe < 0 ? "-" : ""}${cfg.symbol} ${absFormatted}`;
}

export function calculateProfit(inputs: ProfitInputs): ProfitBreakdown {
  const qty = Math.max(1, Number(inputs.quantity) || 1);
  const platformPct = Math.max(0, Number(inputs.platformFeePercent) || 0) / 100;
  const paymentPct = Math.max(0, Number(inputs.paymentFeePercent) || 0) / 100;
  const paymentFixed = Math.max(0, Number(inputs.paymentFeeFixed) || 0);
  const taxPct = Math.max(0, Number(inputs.taxPercent) || 0) / 100;
  const returnPct =
    inputs.mode === "service"
      ? 0
      : Math.min(95, Math.max(0, Number(inputs.returnRatePercent) || 0)) / 100;
  const fixedOverhead = Math.max(0, Number(inputs.fixedOverhead) || 0);

  const cogs =
    inputs.mode === "service"
      ? Math.max(0, Number(inputs.estimatedHours) || 0) *
          Math.max(0, Number(inputs.hourlyCostRate) || 0) +
        Math.max(0, Number(inputs.subcontractorCost) || 0)
      : Math.max(0, Number(inputs.unitCost) || 0);

  const fulfillment =
    inputs.mode === "service"
      ? 0
      : Math.max(0, Number(inputs.shippingCost) || 0) +
        Math.max(0, Number(inputs.packagingCost) || 0);

  const marketing = Math.max(0, Number(inputs.marketingCost) || 0);

  // Return-to-origin (RTO) loss per unit: shipping + packaging + ad spend wasted on returned orders
  const returnLossPerUnit =
    returnPct > 0
      ? (fulfillment + marketing) * (returnPct / Math.max(0.05, 1 - returnPct))
      : 0;

  const fixedPerUnit =
    cogs + fulfillment + marketing + paymentFixed + returnLossPerUnit;

  // Tax factor on selling price
  const effectiveTaxRateOnPrice =
    taxPct > 0 ? (inputs.taxInclusive ? taxPct / (1 + taxPct) : taxPct) : 0;

  const totalPctDeductions = platformPct + paymentPct + effectiveTaxRateOnPrice;

  // Compute recommended selling price in Reverse Mode
  let recommendedSellingPrice: number | null = null;
  let feasibleTarget = true;
  let sellingPrice = Math.max(0, Number(inputs.sellingPrice) || 0);

  if (inputs.mode === "reverse") {
    const targetMargin =
      Math.max(0, Number(inputs.targetMarginPercent) || 0) / 100;
    const denominator = 1 - totalPctDeductions - targetMargin;
    const overheadPerUnit = fixedOverhead / qty;
    if (denominator <= 0.01) {
      feasibleTarget = false;
      recommendedSellingPrice = null;
      sellingPrice = 0;
    } else {
      recommendedSellingPrice = (fixedPerUnit + overheadPerUnit) / denominator;
      sellingPrice = recommendedSellingPrice;
    }
  }

  const platformFeePerUnit = sellingPrice * platformPct;
  const paymentFeePerUnit = sellingPrice * paymentPct + paymentFixed;
  const taxPerUnit = sellingPrice * effectiveTaxRateOnPrice;

  const totalVariableCostPerUnit =
    cogs +
    fulfillment +
    marketing +
    platformFeePerUnit +
    paymentFeePerUnit +
    taxPerUnit +
    returnLossPerUnit;

  const grossProfitPerUnit = sellingPrice - cogs;
  const netProfitPerUnit = sellingPrice - totalVariableCostPerUnit;
  const totalRevenue = sellingPrice * qty;
  const totalNetProfit = netProfitPerUnit * qty - fixedOverhead;

  const grossMarginPercent =
    sellingPrice > 0 ? (grossProfitPerUnit / sellingPrice) * 100 : 0;
  const netMarginPercent =
    totalRevenue > 0 ? (totalNetProfit / totalRevenue) * 100 : 0;

  const totalInvested = totalVariableCostPerUnit * qty + fixedOverhead;
  const markupPercent = cogs > 0 ? ((sellingPrice - cogs) / cogs) * 100 : 0;
  const roiPercent =
    totalInvested > 0 ? (totalNetProfit / totalInvested) * 100 : 0;

  // Break-even selling price (where variable profit per unit = 0)
  const breakEvenPrice =
    1 - totalPctDeductions > 0.01
      ? fixedPerUnit / (1 - totalPctDeductions)
      : 0;

  // Break-even units to cover fixed overhead
  const breakEvenUnits =
    fixedOverhead > 0 && netProfitPerUnit > 0
      ? Math.ceil(fixedOverhead / netProfitPerUnit)
      : fixedOverhead === 0
      ? 0
      : null;

  const effectiveHourlyRate =
    inputs.mode === "service" && (Number(inputs.estimatedHours) || 0) > 0
      ? (totalNetProfit +
          Math.max(0, Number(inputs.estimatedHours) || 0) *
            Math.max(0, Number(inputs.hourlyCostRate) || 0)) /
        Number(inputs.estimatedHours)
      : null;

  // Normalized percentage breakdown for stacked horizontal bar
  const denom = Math.max(sellingPrice, totalVariableCostPerUnit, 1);
  const cogsPct = Math.max(0, (cogs / denom) * 100);
  const opsAndAdsPct = Math.max(
    0,
    ((fulfillment + marketing + returnLossPerUnit) / denom) * 100
  );
  const feesAndTaxPct = Math.max(
    0,
    ((platformFeePerUnit + paymentFeePerUnit + taxPerUnit) / denom) * 100
  );
  const profitPct = Math.max(0, (netProfitPerUnit / denom) * 100);

  return {
    revenuePerUnit: sellingPrice,
    totalRevenue,
    grossCostPerUnit: cogs,
    fulfillmentPerUnit: fulfillment,
    marketingPerUnit: marketing,
    platformFeePerUnit,
    paymentFeePerUnit,
    taxPerUnit,
    returnLossPerUnit,
    totalVariableCostPerUnit,
    grossProfitPerUnit,
    netProfitPerUnit,
    totalNetProfit,
    grossMarginPercent,
    netMarginPercent,
    markupPercent,
    roiPercent,
    breakEvenPrice,
    breakEvenUnits,
    effectiveHourlyRate,
    recommendedSellingPrice,
    feasibleTarget,
    shares: {
      cogsPct,
      opsAndAdsPct,
      feesAndTaxPct,
      profitPct,
    },
  };
}

export function loadSavedScenarios(): SavedProfitScenario[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScenarios(list: SavedProfitScenario[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function exportScenariosToCsv(scenarios: SavedProfitScenario[]): void {
  const headers = [
    "Scenario",
    "Mode",
    "Currency",
    "Selling Price",
    "Quantity",
    "Total Revenue",
    "Total Cost",
    "Net Profit",
    "Net Margin %",
    "ROI %",
  ];
  const lines = [
    headers.join(","),
    ...scenarios.map((s) =>
      [
        `"${(s.inputs.label || "Untitled").replace(/"/g, '""')}"`,
        s.inputs.mode,
        s.inputs.currency,
        s.inputs.sellingPrice.toFixed(2),
        s.inputs.quantity,
        s.summary.revenue.toFixed(2),
        s.summary.totalCost.toFixed(2),
        s.summary.netProfit.toFixed(2),
        s.summary.netMarginPercent.toFixed(1),
        s.summary.roiPercent.toFixed(1),
      ].join(",")
    ),
  ];

  const blob = new Blob([lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "invoicedesk-profit-scenarios.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportScenariosToExcel(
  scenarios: SavedProfitScenario[]
): Promise<void> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "InvoiceDesk Profit Calculator";
  wb.created = new Date();

  const sheet = wb.addWorksheet("Profit Scenarios", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const headers = [
    "Scenario",
    "Mode",
    "Currency",
    "Selling Price",
    "Qty",
    "Total Revenue",
    "Total Cost",
    "Net Profit",
    "Net Margin %",
    "ROI %",
  ];
  const headerRow = sheet.addRow(headers);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1D4ED8" },
  };
  headerRow.height = 24;

  for (const s of scenarios) {
    sheet.addRow([
      s.inputs.label || "Untitled",
      s.inputs.mode,
      s.inputs.currency,
      Number(s.inputs.sellingPrice.toFixed(2)),
      s.inputs.quantity,
      Number(s.summary.revenue.toFixed(2)),
      Number(s.summary.totalCost.toFixed(2)),
      Number(s.summary.netProfit.toFixed(2)),
      Number(s.summary.netMarginPercent.toFixed(1)),
      Number(s.summary.roiPercent.toFixed(1)),
    ]);
  }

  sheet.columns.forEach((col, i) => {
    col.width = i === 0 ? 28 : 15;
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "invoicedesk-profit-scenarios.xlsx";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
