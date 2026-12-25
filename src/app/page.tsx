import { InvoiceWorkspace } from "@/components/InvoiceWorkspace";
import { SeoLandingSections } from "@/components/SeoLandingSections";
import { SEO_CONFIG, SEO_FAQS, SITE_URL } from "@/lib/seo";

const softwareAppJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SEO_CONFIG.siteName,
  url: SITE_URL,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  description: SEO_CONFIG.description,
  offers: [
    {
      "@type": "Offer",
      name: "Free Plan",
      price: "0",
      priceCurrency: "PKR",
      description: "7 unique invoices per day with 12 templates and PDF, Word, Excel & WhatsApp sharing.",
    },
    {
      "@type": "Offer",
      name: "Basic Plan",
      price: "200",
      priceCurrency: "PKR",
      description: "15 unique invoices per day, watermark removal, and cloud invoice history.",
    },
    {
      "@type": "Offer",
      name: "Pro Plan",
      price: "399",
      priceCurrency: "PKR",
      description: "25 unique invoices per day, watermark removal, and cloud invoice history.",
    },
    {
      "@type": "Offer",
      name: "Premium Plan",
      price: "999",
      priceCurrency: "PKR",
      description: "Unlimited invoices per day, watermark removal, and cloud invoice history.",
    },
  ],
  featureList: [
    "12 customizable live-editable A4 invoice templates",
    "PDF, Microsoft Word (.docx), and Excel (.xlsx) export",
    "1-click WhatsApp invoice sharing and live web links (/i/...)",
    "Client view tracking and client payment proof submission",
    "Quick-Fill natural sentence parser",
    "1-click Quotation, Invoice, and Paid Receipt with PAID ink stamp",
    "Embedded scannable QR codes for payment links",
    "Deduplicated daily quota — free re-downloads of unchanged invoices",
  ],
};

const faqPageJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: SEO_FAQS.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: faq.answer,
    },
  })),
};

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareAppJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqPageJsonLd) }}
      />
      <InvoiceWorkspace />
      <SeoLandingSections />
    </>
  );
}
