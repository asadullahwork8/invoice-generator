"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  Printer,
  Copy,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  AlertCircle,
  Send,
} from "lucide-react";
import { InvoiceTemplateRenderer } from "@/components/templates/InvoiceTemplateRenderer";
import { exportElementToPdf } from "@/lib/pdf-export";
import { formatMoney } from "@/lib/calculations";
import {
  ClientPaymentNotice,
  InvoiceCustomization,
  InvoiceData,
  InvoiceTotals,
  TemplateId,
} from "@/types/invoice";

interface SharedInvoicePayload {
  shareId: string;
  invoiceNumber: string;
  templateId: TemplateId;
  invoiceData: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  canRemoveWatermark: boolean;
  viewCount: number;
  lastViewedAt: string | null;
  clientPaymentNotice: ClientPaymentNotice | null;
  createdAt: string;
}

export const SharedInvoiceViewer: React.FC<{ shareId: string }> = ({
  shareId,
}) => {
  const [invoice, setInvoice] = useState<SharedInvoicePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copiedPayment, setCopiedPayment] = useState(false);

  const [payFormOpen, setPayFormOpen] = useState(false);
  const [payerName, setPayerName] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [note, setNote] = useState("");
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const [scale, setScale] = useState(1);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const exportRef = useRef<HTMLDivElement | null>(null);

  const shareUrl =
    typeof window !== "undefined" ? window.location.href : "";

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/share/${encodeURIComponent(shareId)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) setError(data.error || "Invoice link not found.");
          return;
        }
        if (!cancelled) {
          setInvoice(data.invoice);
          setPayerName(
            data.invoice?.invoiceData?.client?.name ||
              data.invoice?.invoiceData?.client?.company ||
              ""
          );
        }
      } catch {
        if (!cancelled) setError("Unable to load shared invoice.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const avail = Math.max(300, el.clientWidth - 24);
      setScale(Math.min(1, Number((avail / 794).toFixed(3))));
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [invoice]);

  const handleDownloadPdf = async () => {
    if (!invoice) return;
    setDownloading(true);
    try {
      const target = exportRef.current?.firstElementChild as HTMLElement | null;
      if (!target) throw new Error("Invoice sheet not ready.");
      await exportElementToPdf(target, invoice.invoiceNumber || "invoice");
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyPaymentDetails = async () => {
    if (!invoice?.invoiceData.paymentDetails) return;
    try {
      await navigator.clipboard.writeText(invoice.invoiceData.paymentDetails);
      setCopiedPayment(true);
      setTimeout(() => setCopiedPayment(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    setSubmittingPay(true);
    try {
      const res = await fetch(
        `/api/share/${encodeURIComponent(shareId)}/payment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ payerName, transactionRef, note }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setPayError(data.error || "Unable to submit confirmation.");
        return;
      }
      setInvoice((prev) =>
        prev ? { ...prev, clientPaymentNotice: data.notice } : prev
      );
      setPayFormOpen(false);
    } catch {
      setPayError("Network error submitting payment confirmation.");
    } finally {
      setSubmittingPay(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9] text-slate-600">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
          <span>Loading live invoice...</span>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9] p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-md p-6 text-center space-y-4">
          <AlertCircle className="h-8 w-8 text-red-600 mx-auto" />
          <h1 className="text-base font-bold text-slate-900">
            Invoice Not Found
          </h1>
          <p className="text-xs text-slate-600">
            {error || "This invoice link may be invalid or no longer available."}
          </p>
          <Link
            href="/"
            className="inline-block px-4 py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF]"
          >
            Create a Free Invoice on InvoiceDesk
          </Link>
        </div>
      </div>
    );
  }

  const hasPaymentText = Boolean(invoice.invoiceData.paymentDetails?.trim());

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F9] text-slate-900">
      {/* Top Action Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 no-print">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="h-8 w-8 bg-[#1D4ED8] text-white rounded flex items-center justify-center shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4" />
            </Link>
            <div>
              <div className="text-sm font-bold text-slate-900 leading-tight">
                {invoice.invoiceData.documentTitle || "INVOICE"} #
                {invoice.invoiceNumber}
              </div>
              <div className="text-[11px] text-slate-500">
                From{" "}
                <strong className="text-slate-700">
                  {invoice.invoiceData.sender.company ||
                    invoice.invoiceData.sender.name ||
                    "Sender"}
                </strong>{" "}
                · Total:{" "}
                <strong className="text-slate-900 tabular-nums">
                  {formatMoney(
                    invoice.totals.total,
                    invoice.invoiceData.currency
                  )}
                </strong>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasPaymentText && (
              <button
                type="button"
                onClick={handleCopyPaymentDetails}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded cursor-pointer"
              >
                {copiedPayment ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Payment Info Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Payment Info
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 rounded cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print
            </button>

            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded cursor-pointer disabled:opacity-60"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Download PDF
            </button>

            {!invoice.clientPaymentNotice &&
              invoice.invoiceData.documentMode !== "receipt" && (
                <button
                  type="button"
                  onClick={() => setPayFormOpen((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold rounded cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  I&apos;ve Paid
                </button>
              )}
          </div>
        </div>
      </header>

      {/* Main Viewer */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-4 no-print">
        {/* Client Payment Confirmation Status */}
        {invoice.clientPaymentNotice && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 flex items-start gap-3 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Payment Confirmation Sent</div>
              <div className="mt-0.5">
                Submitted by{" "}
                <strong>{invoice.clientPaymentNotice.payerName}</strong> · Ref:{" "}
                <code>{invoice.clientPaymentNotice.transactionRef}</code>
                {invoice.clientPaymentNotice.note
                  ? ` · ${invoice.clientPaymentNotice.note}`
                  : ""}
              </div>
            </div>
          </div>
        )}

        {/* Inline Client Payment Confirmation Form */}
        {payFormOpen && !invoice.clientPaymentNotice && (
          <form
            onSubmit={handleSubmitPayment}
            className="bg-white border border-slate-300 rounded-md p-5 space-y-3 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Notify Sender That You&apos;ve Paid
              </h2>
              <button
                type="button"
                onClick={() => setPayFormOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {payError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded">
                {payError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={payerName}
                onChange={(e) => setPayerName(e.target.value)}
                placeholder="Your Name"
                className="border border-slate-300 px-3 py-2 text-xs rounded focus:border-[#1D4ED8] focus:outline-none"
              />
              <input
                type="text"
                required
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="Transaction ID / Transfer Ref *"
                className="border border-slate-300 px-3 py-2 text-xs rounded focus:border-[#1D4ED8] focus:outline-none"
              />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note (e.g. EasyPaisa / IBFT)"
                className="border border-slate-300 px-3 py-2 text-xs rounded focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingPay}
                className="px-4 py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
              >
                {submittingPay ? "Sending..." : "Send Payment Confirmation"}
              </button>
            </div>
          </form>
        )}

        {/* Scaled A4 Invoice Sheet */}
        <div ref={stageRef} className="w-full flex justify-center overflow-x-auto">
          <div
            style={{
              width: `${Math.round(794 * scale)}px`,
              minHeight: `${Math.round(1123 * scale)}px`,
            }}
          >
            <div
              className="shadow-md border border-slate-300 bg-white origin-top-left"
              style={{
                width: "794px",
                transform: `scale(${scale})`,
                transformOrigin: "top left",
              }}
            >
              <InvoiceTemplateRenderer
                data={invoice.invoiceData}
                customization={invoice.customization}
                canRemoveWatermark={invoice.canRemoveWatermark}
                shareUrl={shareUrl}
              />
            </div>
          </div>
        </div>

        {/* Organic Viral Footer Strip */}
        {!(invoice.canRemoveWatermark && invoice.customization.removeWatermark) && (
          <div className="bg-white border border-slate-200 rounded-md px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-slate-600">
              Powered by <strong className="text-slate-900">InvoiceDesk</strong>{" "}
              — Create 7 free invoices daily with 12 templates &amp; PDF, Word, Excel export.
            </div>
            <Link
              href="/"
              className="px-3.5 py-1.5 bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded transition-colors"
            >
              Create Your Free Invoice
            </Link>
          </div>
        )}
      </main>

      {/* Off-screen Full-Scale Export Sheet */}
      <div
        ref={exportRef}
        className="print-only-sheet"
        aria-hidden="true"
        style={{
          position: "fixed",
          left: "-10000px",
          top: 0,
          width: "794px",
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <InvoiceTemplateRenderer
          data={invoice.invoiceData}
          customization={invoice.customization}
          canRemoveWatermark={invoice.canRemoveWatermark}
          shareUrl={shareUrl}
        />
      </div>
    </div>
  );
};
