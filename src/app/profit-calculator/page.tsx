import type { Metadata } from "next";
import { ProfitCalculatorWorkspace } from "@/components/ProfitCalculatorWorkspace";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title:
    "Free Profit Margin & Pricing Calculator — E-Commerce, COD & Freelance | InvoiceDesk",
  description:
    "Calculate exact net profit, gross margin, ROI, break-even price, COD return loss, and target-margin pricing in PKR, USD, EUR, or GBP. Compare scenarios and export to CSV or Excel — 100% free.",
  alternates: {
    canonical: `${SITE_URL}/profit-calculator`,
  },
  openGraph: {
    title: "Free Profit Margin & Pricing Calculator | InvoiceDesk",
    description:
      "Instant profit, margin, ROI, COD return loss, and target-margin pricing calculator for e-commerce sellers, agencies, and freelancers. Free, no sign-up required.",
    url: `${SITE_URL}/profit-calculator`,
  },
};

const profitCalcJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "InvoiceDesk Profit Calculator Studio",
  url: `${SITE_URL}/profit-calculator`,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "PKR",
  },
  description:
    "Free online profit margin, ROI, COD return loss, freelance hourly rate, and target-margin pricing calculator with scenario comparison and Excel/CSV export.",
};

export default function ProfitCalculatorPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profitCalcJsonLd) }}
      />
      <ProfitCalculatorWorkspace />
    </>
  );
}
