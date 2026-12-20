"use client";

import React, { useEffect } from "react";
import { Lock, X, FileText, ShieldAlert } from "lucide-react";

interface HistoryLockedModalProps {
  open: boolean;
  onClose: () => void;
  onOpenPlans: () => void;
}

const PREVIEW_ROWS = [
  { num: "INV-2026-014", client: "Acme Manufacturing Ltd.", date: "Dec 18, 2026", total: "$4,250.00" },
  { num: "INV-2026-013", client: "Harbor Freight & Co.", date: "Dec 14, 2026", total: "$1,890.00" },
  { num: "INV-2026-012", client: "Summit Consulting Group", date: "Dec 10, 2026", total: "$6,400.00" },
];

export const HistoryLockedModal: React.FC<HistoryLockedModalProps> = ({
  open,
  onClose,
  onOpenPlans,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-locked-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border border-[#D1D5DB] bg-white shadow-xl rounded-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4 bg-[#F9FAFB]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center bg-[#1D4ED8] text-white rounded">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="history-locked-title"
                className="text-base font-semibold text-[#111827]"
              >
                Invoice History Locked
              </h2>
              <p className="text-xs text-[#6B7280]">Paid Plan Required</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center border border-[#D1D5DB] bg-white text-[#4B5563] hover:bg-[#F3F4F6] hover:text-[#111827] rounded transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="border border-[#BFDBFE] bg-[#EFF6FF] p-4 rounded mb-5 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-[#1D4ED8] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#111827]">
                You are a free user. You cannot use Invoice History before purchasing a plan.
              </p>
              <p className="text-xs text-[#374151] mt-1 leading-relaxed">
                Your generated invoices are not accessible in the history tab on the free tier.
                Upgrade to Basic (200 PKR), Pro (399 PKR), or Premium (999 PKR) to unlock Invoice History, higher daily quotas, and watermark removal.
              </p>
            </div>
          </div>

          <div className="border border-[#E5E7EB] rounded overflow-hidden mb-5">
            <div className="bg-[#F9FAFB] border-b border-[#E5E7EB] px-3.5 py-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                Invoice History Preview
              </span>
              <span className="text-[11px] font-medium text-[#6B7280]">
                Upgrade to unlock
              </span>
            </div>
            <div className="relative">
              <div className="divide-y divide-[#E5E7EB] select-none blur-[3px] opacity-65 pointer-events-none">
                {PREVIEW_ROWS.map((row) => (
                  <div
                    key={row.num}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-3.5 w-3.5 text-[#6B7280]" />
                      <span className="font-semibold text-[#111827]">{row.num}</span>
                      <span className="text-[#4B5563]">{row.client}</span>
                    </div>
                    <div className="flex items-center gap-4 tabular-nums">
                      <span className="text-[#6B7280]">{row.date}</span>
                      <span className="font-semibold text-[#111827]">{row.total}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="absolute inset-0 flex items-center justify-center bg-white/35">
                <div className="flex items-center gap-2 border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] rounded shadow-sm">
                  <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>Available on Paid Plans</span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-[#E5E7EB] pt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#6B7280]">
              Plans start at 200 PKR / month.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6] rounded transition-colors cursor-pointer"
              >
                Back to Editor
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPlans();
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] rounded transition-colors cursor-pointer"
              >
                View Plans
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
