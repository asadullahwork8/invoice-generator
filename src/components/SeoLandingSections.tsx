"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  FileText,
  Layers,
  MessageCircle,
  QrCode,
  Repeat,
  ShieldCheck,
  Stamp,
  Zap,
  ArrowUp,
} from "lucide-react";
import { SEO_FAQS } from "@/lib/seo";

const FEATURES = [
  {
    icon: Layers,
    title: "12 Live-Editable A4 Templates",
    description:
      "Switch between Classic Ledger, Executive Band, Swiss Grid, Sidebar Stripe, Editorial Serif, Dark Header Prestige, and 6 more layouts. Click directly on any field on the live A4 canvas to edit text, logo, tax, shipping, or payment details.",
  },
  {
    icon: FileText,
    title: "Export PDF, Word (.docx) & Excel (.xlsx)",
    description:
      "Download print-ready A4 PDFs, editable Microsoft Word documents, or structured Excel spreadsheets. Re-downloading or re-sharing an unchanged invoice never deducts extra daily quota.",
  },
  {
    icon: MessageCircle,
    title: "1-Click WhatsApp & Live Shareable Links",
    description:
      "Generate a clean web link (/i/...) and send a pre-formatted WhatsApp message in one click. Clients can view, verify, download PDF, copy payment info, or submit their payment transaction reference.",
  },
  {
    icon: Zap,
    title: "Quick-Fill Smart Sentence Parser",
    description:
      "Type a single line like \"Bill Ali Traders 45,000 PKR for website + 15,000 PKR SEO, 8% GST, due in 7 days\" and watch InvoiceDesk auto-fill client, items, currency, tax, and due date instantly.",
  },
  {
    icon: Stamp,
    title: "Quotation, Invoice & Paid Receipt Modes",
    description:
      "Convert any document between Quotation (QUO-), Invoice (INV-), and Paid Receipt (REC-) in one click. Receipt mode automatically applies a crisp rotated green PAID ink stamp with the paid date.",
  },
  {
    icon: QrCode,
    title: "Embedded QR Codes & Saved Presets",
    description:
      "Embed a scannable QR code for your payment URL (RAAST, PayPal, Stripe, or live verification link), save your Business Profile and Client Book locally, and increment numbers with Next #.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Pick a Template or Use Quick Fill",
    description:
      "Select from 12 built-in business templates or type a short billing sentence into the Quick Fill bar to populate your invoice automatically.",
  },
  {
    step: "02",
    title: "Edit Live on the A4 Canvas",
    description:
      "Hover and click directly on the invoice to upload your logo, adjust line items, tax (GST/VAT), discounts, shipping, payment details, and QR code.",
  },
  {
    step: "03",
    title: "Download or Share via WhatsApp",
    description:
      "Export as PDF, Word (.docx), Excel (.xlsx), or Print—or click WhatsApp / Live Link to send a trackable web invoice to your client.",
  },
];

const USE_CASES = [
  {
    title: "Freelancers & Consultants",
    description:
      "Send clean PKR, USD, GBP, or EUR invoices to local and international clients in under 30 seconds—no accounting software bloat required.",
  },
  {
    title: "Agencies & Design Studios",
    description:
      "Start with a Quotation, flip it to an Invoice upon approval, and issue a stamped Paid Receipt once payment clears—all from one document.",
  },
  {
    title: "Small Businesses & Shops",
    description:
      "Save your business profile, logo, EasyPaisa, JazzCash, or bank IBAN once, store repeat clients, and share bills straight to WhatsApp.",
  },
  {
    title: "Contractors & Service Providers",
    description:
      "Itemize labor, materials, GST, shipping, and partial deposits with automatic balance-due calculations and scannable verification QR codes.",
  },
];

const PLANS_OVERVIEW = [
  {
    name: "Free",
    price: "0 PKR",
    period: "Forever free",
    quota: "7 unique invoices / day",
    highlights: [
      "All 12 customizable templates",
      "PDF, Word (.docx) & Excel (.xlsx)",
      "Live links & 1-click WhatsApp share",
      "Free re-downloads of unchanged invoices",
      "Free Profit Calculator & CSV Cleaner",
      "Includes subtle InvoiceDesk watermark",
    ],
  },
  {
    name: "Basic",
    price: "200 PKR",
    period: "per month",
    quota: "15 unique invoices / day",
    highlights: [
      "Remove InvoiceDesk watermark",
      "Cloud Invoice History access",
      "CSV Cleaner Studio included",
      "Client view & payment proof tracking",
      "All 12 templates & all export formats",
    ],
  },
  {
    name: "Pro",
    price: "399 PKR",
    period: "per month",
    quota: "25 unique invoices / day",
    featured: true,
    highlights: [
      "Remove InvoiceDesk watermark",
      "Cloud Invoice History & quick reload",
      "CSV Cleaner Studio included",
      "Client view & payment proof tracking",
      "Built for growing teams & freelancers",
    ],
  },
  {
    name: "Premium",
    price: "999 PKR",
    period: "per month",
    quota: "Unlimited invoices / day",
    highlights: [
      "No daily generation limits",
      "Remove InvoiceDesk watermark",
      "Full Cloud Invoice History & tracking",
      "CSV Cleaner Studio included",
      "Ideal for high-volume billing desks",
    ],
  },
];

export function SeoLandingSections() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const scrollToEditor = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="print:hidden bg-white border-t border-[#E2E8F0] text-[#0F172A]">
      {/* SEO Hero / Overview Banner */}
      <section
        id="about-invoicedesk"
        aria-labelledby="seo-hero-heading"
        className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-[#E2E8F0]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] mb-2">
              Free Online Invoice Generator · PDF, Word, Excel &amp; WhatsApp
            </p>
            <h1
              id="seo-hero-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] leading-tight"
            >
              Create Professional Invoices, Quotations &amp; Paid Receipts Online
              in Seconds
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#475569] leading-relaxed max-w-3xl">
              <strong>InvoiceDesk</strong> is a fast, practical online invoice
              maker built for freelancers, agencies, and businesses worldwide.
              Edit every detail directly on a live A4 invoice sheet, pick from 12
              clean templates, export in PDF, Microsoft Word, or Excel, and send
              a trackable live invoice link over WhatsApp—without mandatory
              sign-up or cluttered forms.
            </p>
          </div>
          <div className="lg:col-span-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-3">
              Included Free Today
            </div>
            <ul className="space-y-2 text-sm text-[#334155]">
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>7 unique invoices per day — no account needed</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>Unlimited re-downloads &amp; WhatsApp shares of the same invoice</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>PDF, Word (.docx), Excel (.xlsx) &amp; Live Web Link</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <span>PKR, USD, EUR, GBP, AED, SAR &amp; custom GST/VAT</span>
              </li>
            </ul>
            <button
              type="button"
              onClick={scrollToEditor}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold px-4 py-2.5 rounded-md transition-colors cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
              Start Creating Your Invoice
            </button>
          </div>
        </div>
      </section>

      {/* Key Features Grid */}
      <section
        id="features"
        aria-labelledby="seo-features-heading"
        className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-[#E2E8F0]"
      >
        <div className="max-w-2xl mb-8">
          <h2
            id="seo-features-heading"
            className="text-xl sm:text-2xl font-bold text-[#0F172A]"
          >
            Everything You Need to Bill Clients Faster
          </h2>
          <p className="mt-2 text-sm text-[#475569]">
            Designed to eliminate repetitive typing while giving your clients a
            polished, verifiable billing experience.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="border border-[#E2E8F0] bg-[#FFFFFF] rounded-md p-5 hover:border-[#CBD5E1] transition-colors"
              >
                <div className="w-9 h-9 rounded-md bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mb-3.5">
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <h3 className="text-base font-semibold text-[#0F172A]">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* How It Works + Use Cases */}
      <section
        id="how-it-works"
        aria-labelledby="seo-how-heading"
        className="bg-[#F8FAFC] border-b border-[#E2E8F0]"
      >
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="max-w-2xl mb-8">
            <h2
              id="seo-how-heading"
              className="text-xl sm:text-2xl font-bold text-[#0F172A]"
            >
              How to Generate a Custom Invoice in 3 Simple Steps
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              Go from blank sheet to client-ready PDF or WhatsApp link in under
              a minute.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-12">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="bg-white border border-[#E2E8F0] rounded-md p-5"
              >
                <div className="text-xs font-mono font-bold text-[#1D4ED8] mb-2">
                  STEP {item.step}
                </div>
                <h3 className="text-base font-semibold text-[#0F172A]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-[#475569] leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-8 border-t border-[#E2E8F0]">
            <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] mb-5">
              Built for Freelancers, Studios &amp; Growing Businesses
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {USE_CASES.map((uc) => (
                <div
                  key={uc.title}
                  className="bg-white border border-[#E2E8F0] rounded-md p-4"
                >
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {uc.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#475569] leading-relaxed">
                    {uc.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Plans Overview */}
      <section
        id="pricing"
        aria-labelledby="seo-pricing-heading"
        className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-[#E2E8F0]"
      >
        <div className="max-w-2xl mb-8">
          <h2
            id="seo-pricing-heading"
            className="text-xl sm:text-2xl font-bold text-[#0F172A]"
          >
            Simple, Transparent Plans in PKR
          </h2>
          <p className="mt-2 text-sm text-[#475569]">
            Start free with 7 unique invoices per day. Upgrade anytime via
            EasyPaisa, JazzCash, Bank Transfer, or Card to remove watermarks and
            unlock cloud invoice history.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PLANS_OVERVIEW.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-md border p-5 flex flex-col justify-between ${
                plan.featured
                  ? "border-[#1D4ED8] bg-[#F8FAFF]"
                  : "border-[#E2E8F0] bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#0F172A]">
                    {plan.name}
                  </h3>
                  {plan.featured && (
                    <span className="text-[11px] font-semibold uppercase tracking-wider bg-[#1D4ED8] text-white px-2 py-0.5 rounded">
                      Popular
                    </span>
                  )}
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold text-[#0F172A]">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#64748B]">{plan.period}</span>
                </div>
                <div className="mt-2 text-xs font-semibold text-[#1D4ED8]">
                  {plan.quota}
                </div>
                <ul className="mt-4 space-y-2 text-xs sm:text-sm text-[#334155]">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={scrollToEditor}
                className={`mt-5 w-full text-xs sm:text-sm font-semibold px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                  plan.featured
                    ? "bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border-[#1D4ED8]"
                    : "bg-white hover:bg-[#F8FAFC] text-[#0F172A] border-[#CBD5E1]"
                }`}
              >
                {plan.name === "Free" ? "Use Free Now" : `Get ${plan.name}`}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive SEO FAQ Accordion */}
      <section
        id="faq"
        aria-labelledby="seo-faq-heading"
        className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4">
            <h2
              id="seo-faq-heading"
              className="text-xl sm:text-2xl font-bold text-[#0F172A]"
            >
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Answers to common questions about free daily limits, deduplicated
              downloads, WhatsApp invoice links, file formats, and watermark
              removal.
            </p>
            <div className="mt-5 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md space-y-2 text-xs text-[#475569]">
              <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
                Fair Quota Guarantee
              </div>
              <p>
                Re-downloading PDF, Word, or Excel or re-sending the exact same
                invoice on WhatsApp never consumes extra quota. Only edited or
                new invoices count toward your daily allowance.
              </p>
            </div>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-md bg-white">
            {SEO_FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.question} className="p-4 sm:p-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <h3 className="text-sm sm:text-base font-semibold text-[#0F172A]">
                      {faq.question}
                    </h3>
                    <ChevronDown
                      className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform ${
                        isOpen ? "rotate-180 text-[#1D4ED8]" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-[#475569] leading-relaxed pr-6">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="bg-[#0F172A] text-[#CBD5E1] border-t border-[#1E293B]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded bg-[#1D4ED8] text-xs font-bold">
                ID
              </span>
              InvoiceDesk
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Free online invoice, quotation, and paid receipt generator with 12
              customizable templates.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-5 text-xs text-[#94A3B8]"
          >
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a
              href="#how-it-works"
              className="hover:text-white transition-colors"
            >
              How It Works
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-white transition-colors">
              FAQ
            </a>
            <Link
              href="/csv-cleaner"
              className="hover:text-white transition-colors"
            >
              CSV Cleaner
            </Link>
            <Link
              href="/profit-calculator"
              className="hover:text-white transition-colors"
            >
              Profit Calculator
            </Link>
            <button
              type="button"
              onClick={scrollToEditor}
              className="text-white font-semibold hover:text-[#93C5FD] transition-colors cursor-pointer inline-flex items-center gap-1"
            >
              <Repeat className="w-3.5 h-3.5" />
              Back to Invoice Editor
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
}
