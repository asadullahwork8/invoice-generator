import type { Metadata } from "next";
import { CsvCleanerWorkspace } from "@/components/CsvCleanerWorkspace";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "CSV Cleaner Studio — Deduplicate, Format & Validate CSVs",
  description:
    "Subscriber-exclusive online CSV Cleaner inside InvoiceDesk. Remove duplicate rows, trim whitespace, strip BOM characters, standardize dates and numbers, validate emails, and export clean CSV, Excel (.xlsx), or JSON privately in your browser.",
  alternates: {
    canonical: `${SITE_URL}/csv-cleaner`,
  },
  openGraph: {
    title: "CSV Cleaner Studio | InvoiceDesk",
    description:
      "Clean messy CSV and spreadsheet exports in seconds right in your browser. Deduplicate, standardize, validate, and export to CSV, Excel, or JSON.",
    url: `${SITE_URL}/csv-cleaner`,
  },
};

export default function CsvCleanerPage() {
  return <CsvCleanerWorkspace />;
}
