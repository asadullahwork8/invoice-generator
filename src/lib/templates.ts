import {
  InvoiceCustomization,
  InvoiceData,
  TemplateId,
} from "@/types/invoice";

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  category: string;
  description: string;
  recommendedAccent: string;
  recommendedFont: "sans" | "serif" | "mono";
}

export const INVOICE_TEMPLATES: TemplateMeta[] = [
  {
    id: "classic-ledger",
    name: "Classic Ledger",
    category: "Business",
    description: "Traditional top header with strong accent rule and crisp bordered ledger table.",
    recommendedAccent: "#1D4ED8",
    recommendedFont: "sans",
  },
  {
    id: "executive-band",
    name: "Executive Band",
    category: "Corporate",
    description: "Full-width colored header banner with inverse typography and structured billing grid.",
    recommendedAccent: "#1E40AF",
    recommendedFont: "sans",
  },
  {
    id: "swiss-grid",
    name: "Swiss Grid",
    category: "Minimalist",
    description: "Architectural Swiss layout with bold display title, hairlines, and tabular precision.",
    recommendedAccent: "#111827",
    recommendedFont: "sans",
  },
  {
    id: "sidebar-stripe",
    name: "Sidebar Stripe",
    category: "Agency",
    description: "Left vertical accent column holding brand and metadata beside an open item canvas.",
    recommendedAccent: "#0F766E",
    recommendedFont: "sans",
  },
  {
    id: "minimal-monochrome",
    name: "Minimal Monochrome",
    category: "Clean",
    description: "Restrained black-and-white editorial layout using accent only for final balance.",
    recommendedAccent: "#1D4ED8",
    recommendedFont: "sans",
  },
  {
    id: "corporate-split",
    name: "Corporate Split",
    category: "Enterprise",
    description: "Side-by-side framed sender and client cards with a gray metadata bar and striped table.",
    recommendedAccent: "#1E3A8A",
    recommendedFont: "sans",
  },
  {
    id: "editorial-serif",
    name: "Editorial Serif",
    category: "Consulting",
    description: "Formal double-ruled publication style suited for legal, advisory, and consulting firms.",
    recommendedAccent: "#334155",
    recommendedFont: "serif",
  },
  {
    id: "technical-spec",
    name: "Technical Spec",
    category: "Engineering",
    description: "Precision cell-bordered grid with uppercase micro-headers for IT and software billing.",
    recommendedAccent: "#0F4C81",
    recommendedFont: "mono",
  },
  {
    id: "top-accent-bar",
    name: "Top Accent Bar",
    category: "Modern",
    description: "Bold top color stripe with asymmetric layout and clean borderless item rows.",
    recommendedAccent: "#B91C1C",
    recommendedFont: "sans",
  },
  {
    id: "dark-header",
    name: "Dark Header Prestige",
    category: "Executive",
    description: "Deep charcoal ink header paired with your prominent accent color for totals and rules.",
    recommendedAccent: "#1D4ED8",
    recommendedFont: "sans",
  },
  {
    id: "boxed-statement",
    name: "Boxed Statement",
    category: "Accounting",
    description: "Full outer document frame with compartmentalized billing blocks and summary ledger.",
    recommendedAccent: "#166534",
    recommendedFont: "sans",
  },
  {
    id: "modern-studio",
    name: "Modern Studio",
    category: "Freelance",
    description: "Accent-ruled client callout, prominent invoice number block, and tinted balance panel.",
    recommendedAccent: "#B45309",
    recommendedFont: "sans",
  },
];

export const ACCENT_PRESETS = [
  { name: "Cobalt Blue", hex: "#1D4ED8" },
  { name: "Ink Black", hex: "#111827" },
  { name: "Deep Teal", hex: "#0F766E" },
  { name: "Navy Slate", hex: "#1E3A8A" },
  { name: "Forest Green", hex: "#166534" },
  { name: "Crimson Red", hex: "#B91C1C" },
  { name: "Amber Ochre", hex: "#B45309" },
  { name: "Charcoal", hex: "#374151" },
];

export function getTodayIso(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

export function getDueIso(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export function createDefaultInvoiceData(
  issueDate = "2026-01-01",
  dueDate = "2026-01-15"
): InvoiceData {
  return {
    documentMode: "invoice",
    documentTitle: "INVOICE",
    invoiceNumber: "INV-2026-001",
    issueDate,
    dueDate,
    poNumber: "PO-8841",
    paymentTerms: "Net 14",
    currency: "USD",
    sender: {
      name: "Daniel Brooks",
      company: "Northstar Digital Studio",
      email: "billing@northstarstudio.co",
      phone: "+1 (415) 555-0194",
      address: "420 Market Street, Suite 600",
      cityStateZip: "San Francisco, CA 94105",
      country: "United States",
      taxId: "EIN 84-2910482",
      website: "northstarstudio.co",
      logoDataUrl: "",
    },
    client: {
      name: "Claire Bennett",
      company: "Meridian Logistics Group",
      email: "accounts@meridianlogistics.com",
      phone: "+1 (312) 555-0148",
      address: "155 N Wacker Drive, Floor 12",
      cityStateZip: "Chicago, IL 60606",
      country: "United States",
      taxId: "VAT US-991024",
    },
    items: [
      {
        id: "item-1",
        description: "Web Application Architecture & UI Implementation",
        details: "Next.js storefront setup, responsive checkout flow, and accessibility pass",
        quantity: 1,
        unit: "project",
        unitPrice: 2400,
      },
      {
        id: "item-2",
        description: "Database Schema & API Integration",
        details: "MongoDB Atlas modeling, rate limiting, and production deployment configuration",
        quantity: 12,
        unit: "hrs",
        unitPrice: 120,
      },
      {
        id: "item-3",
        description: "Performance Audit & QA Sign-Off",
        details: "Cross-browser testing and Core Web Vitals optimization",
        quantity: 4,
        unit: "hrs",
        unitPrice: 95,
      },
    ],
    taxLabel: "Tax",
    taxRate: 8,
    discountType: "percent",
    discountValue: 5,
    shipping: 0,
    amountPaid: 0,
    notes: "Thank you for your business. Please include the invoice number on your bank transfer reference.",
    terms: "Payment is due within 14 days of the issue date. Late balances may incur a 1.5% monthly service fee.",
    paymentDetails:
      "Bank: First Republic Commercial\nAccount Name: Northstar Digital Studio LLC\nAccount No: 4092817462\nRouting / ABA: 321081669",
    signatureName: "Daniel Brooks",
    signatureTitle: "Managing Director",
  };
}

export function createBlankInvoiceData(): InvoiceData {
  return {
    documentMode: "invoice",
    documentTitle: "INVOICE",
    invoiceNumber: `INV-${new Date().getFullYear()}-001`,
    issueDate: getTodayIso(),
    dueDate: getDueIso(14),
    poNumber: "",
    paymentTerms: "Net 14",
    currency: "USD",
    sender: {
      name: "",
      company: "",
      email: "",
      phone: "",
      address: "",
      cityStateZip: "",
      country: "",
      taxId: "",
      website: "",
      logoDataUrl: "",
    },
    client: {
      name: "",
      company: "",
      email: "",
      phone: "",
      address: "",
      cityStateZip: "",
      country: "",
      taxId: "",
    },
    items: [
      {
        id: "item-blank-1",
        description: "",
        details: "",
        quantity: 1,
        unit: "pcs",
        unitPrice: 0,
      },
    ],
    taxLabel: "Tax",
    taxRate: 0,
    discountType: "percent",
    discountValue: 0,
    shipping: 0,
    amountPaid: 0,
    notes: "",
    terms: "",
    paymentDetails: "",
    signatureName: "",
    signatureTitle: "",
  };
}

export function createDefaultCustomization(): InvoiceCustomization {
  return {
    templateId: "classic-ledger",
    accentColor: "#1D4ED8",
    fontFamily: "sans",
    density: "standard",
    showLogo: true,
    showPoNumber: true,
    showItemDetails: true,
    showTax: true,
    showDiscount: false,
    showShipping: false,
    showAmountPaid: false,
    showPaymentDetails: true,
    showNotes: true,
    showTerms: true,
    showSignature: false,
    showQrCode: true,
    removeWatermark: false,
  };
}
