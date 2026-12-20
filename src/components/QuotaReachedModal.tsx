"use client";

import React, { useEffect } from "react";
import { Clock, X, AlertTriangle } from "lucide-react";
import { QuotaStatus } from "@/types/invoice";
import { formatTimeRemaining } from "@/lib/calculations";
import { getPlanDisplayName } from "@/lib/plans";

interface QuotaReachedModalProps {
  open: boolean;
  quota: QuotaStatus;
  onClose: () => void;
  onOpenPlans: () => void;
}

export const QuotaReachedModal: React.FC<QuotaReachedModalProps> = ({
  open,
  quota,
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

  const waitText = formatTimeRemaining(quota.resetAt);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quota-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md border border-[#D1D5DB] bg-white shadow-xl rounded-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4 bg-[#FEF2F2]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center bg-[#B91C1C] text-white rounded">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="quota-modal-title"
                className="text-base font-semibold text-[#111827]"
              >
                Daily Quota Reached
              </h2>
              <p className="text-xs text-[#991B1B]">
                {quota.used} of {quota.limit ?? 7} {getPlanDisplayName(quota.plan)} plan invoices used
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center border border-[#FECACA] bg-white text-[#4B5563] hover:bg-[#FEF2F2] hover:text-[#111827] rounded transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm text-[#111827] leading-relaxed">
            You have reached your daily limit of{" "}
            <span className="font-semibold">
              {quota.limit ?? 7} invoices per 24 hours
            </span>{" "}
            from your current IP address on the{" "}
            <span className="font-semibold">{getPlanDisplayName(quota.plan)}</span>{" "}
            plan.
          </p>

          <div className="mt-4 border border-[#E5E7EB] bg-[#F9FAFB] p-4 rounded flex items-center gap-3">
            <Clock className="h-5 w-5 text-[#1D4ED8] shrink-0" />
            <div className="text-xs text-[#374151]">
              <div className="font-semibold text-[#111827]">
                Please try again after 24 hours
              </div>
              <div className="mt-0.5">
                Next generation slot opens in approximately{" "}
                <span className="font-semibold text-[#111827]">{waitText}</span>.
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F3F4F6] rounded transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPlans();
              }}
              className="px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white hover:bg-[#1E40AF] rounded transition-colors cursor-pointer"
            >
              Upgrade Plan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
