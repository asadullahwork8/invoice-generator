"use client";

import React, { useEffect, useState } from "react";
import { X, FileText, Loader2, ArrowUpRight } from "lucide-react";
import { HistoryInvoiceItem } from "@/types/invoice";
import { formatMoney } from "@/lib/calculations";
import { INVOICE_TEMPLATES } from "@/lib/templates";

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-history-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl border border-[#D1D5DB] bg-white shadow-xl rounded-md overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4 bg-[#F9FAFB]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center bg-[#1D4ED8] text-white rounded">
              <FileText className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="paid-history-title"
                className="text-base font-semibold text-[#111827]"
              >
                Saved Invoice History
              </h2>
              <p className="text-xs text-[#6B7280]">
                Invoices generated under your subscribed account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center border border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] rounded cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#4B5563]">
              <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8]" />
              <span>Loading your invoice history...</span>
            </div>
          ) : error ? (
            <div className="border border-[#FECACA] bg-[#FEF2F2] p-4 rounded text-xs text-[#991B1B]">
              {error}
            </div>
          ) : items.length === 0 ? (
            <div className="border border-[#E5E7EB] bg-[#F9FAFB] p-8 rounded text-center">
              <p className="text-sm font-semibold text-[#111827]">
                No invoices generated yet
              </p>
              <p className="text-xs text-[#6B7280] mt-1">
                Every invoice you generate while signed in will automatically appear here.
              </p>
            </div>
          ) : (
            <div className="border border-[#E5E7EB] rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[#4B5563]">
                    <th className="py-2.5 px-3 font-semibold">Invoice #</th>
                    <th className="py-2.5 px-3 font-semibold">Client</th>
                    <th className="py-2.5 px-3 font-semibold">Template</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {items.map((item) => {
                    const tplName =
                      INVOICE_TEMPLATES.find((t) => t.id === item.templateId)
                        ?.name ?? item.templateId;
                    return (
                      <tr key={item.id} className="hover:bg-[#F9FAFB]">
                        <td className="py-2.5 px-3 font-semibold text-[#111827]">
                          <div>{item.invoiceNumber}</div>
                          <div className="text-[10.5px] font-normal text-[#6B7280]">
                            {new Date(item.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#374151]">
                          {item.clientName}
                        </td>
                        <td className="py-2.5 px-3 text-[#6B7280]">{tplName}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#111827] tabular-nums">
                          {formatMoney(item.total, item.currency)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              onLoadInvoice(item);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] hover:border-[#1D4ED8] rounded cursor-pointer"
                          >
                            <span>Load</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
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
