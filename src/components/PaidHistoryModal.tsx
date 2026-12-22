"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  FileText,
  Loader2,
  ArrowUpRight,
  Eye,
  Copy,
  Check,
  CheckCircle2,
} from "lucide-react";
import { HistoryInvoiceItem } from "@/types/invoice";
import { formatMoney } from "@/lib/calculations";
import { INVOICE_TEMPLATES } from "@/lib/templates";
import { formatRelativeTime } from "@/lib/device";

interface PaidHistoryModalProps {
  open: boolean;
  onClose: () => void;
  onLoadInvoice: (item: HistoryInvoiceItem) => void;
}

export const PaidHistoryModal: React.FC<PaidHistoryModalProps> = ({
  open,
  onClose,
  onLoadInvoice,
}) => {
  const [items, setItems] = useState<HistoryInvoiceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/history", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          if (!cancelled) setError(data.error || "Unable to load history.");
          return;
        }
        if (!cancelled) {
          setItems(Array.isArray(data.invoices) ? data.invoices : []);
        }
      } catch {
        if (!cancelled) setError("Network error while loading invoice history.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyShareLink = async (shareId: string, id: string) => {
    try {
      const url = `${window.location.origin}/i/${shareId}`;
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-history-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl border border-slate-300 bg-white shadow-xl rounded-md overflow-hidden flex flex-col max-h-[84vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center bg-[#1D4ED8] text-white rounded">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="paid-history-title"
                className="text-base font-bold text-slate-900"
              >
                Saved Invoice History &amp; Client Tracking
              </h2>
              <p className="text-xs text-slate-500">
                Track client link views, payment confirmations, and reload any past invoice
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 rounded cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
              <span>Loading your invoice history...</span>
            </div>
          ) : error ? (
            <div className="border border-red-200 bg-red-50 p-4 rounded text-xs text-red-800">
              {error}
            </div>
          ) : items.length === 0 ? (
            <div className="border border-slate-200 bg-slate-50 p-8 rounded text-center">
              <p className="text-sm font-semibold text-slate-900">
                No invoices generated yet
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Every invoice you export or share while signed in will appear here with live client view tracking.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="py-2.5 px-3 font-semibold">Invoice #</th>
                    <th className="py-2.5 px-3 font-semibold">Client</th>
                    <th className="py-2.5 px-3 font-semibold">Client Tracking</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {items.map((item) => {
                    const tplName =
                      INVOICE_TEMPLATES.find((t) => t.id === item.templateId)
                        ?.name ?? item.templateId;
                    const views = item.viewCount ?? 0;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          <div>{item.invoiceNumber}</div>
                          <div className="text-[10.5px] font-normal text-slate-500">
                            {new Date(item.createdAt).toLocaleDateString()} · {tplName}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">
                          {item.clientName}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                views > 0 ? "text-[#1D4ED8]" : "text-slate-400"
                              }`}
                            >
                              <Eye className="h-3 w-3" />
                              {views > 0
                                ? `Viewed ${views}x · ${formatRelativeTime(
                                    item.lastViewedAt
                                  )}`
                                : "Not viewed yet"}
                            </span>
                            {item.clientPaymentNotice && (
                              <span
                                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700"
                                title={`Ref: ${item.clientPaymentNotice.transactionRef}`}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Client Paid ({item.clientPaymentNotice.transactionRef})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-900 tabular-nums">
                          {formatMoney(item.total, item.currency)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {item.shareId && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyShareLink(item.shareId!, item.id)
                                }
                                title="Copy live share link"
                                className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded cursor-pointer"
                              >
                                {copiedId === item.id ? (
                                  <Check className="h-3 w-3 text-emerald-700" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                Link
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onLoadInvoice(item);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-blue-50 hover:border-[#1D4ED8] rounded cursor-pointer"
                            >
                              <span>Load</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
