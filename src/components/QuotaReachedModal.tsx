"use client";

import React, { useEffect } from "react";
import { Clock, X, AlertTriangle } from "lucide-react";
import { QuotaStatus } from "@/types/invoice";
import { formatTimeRemaining } from "@/lib/calculations";

interface QuotaReachedModalProps {
  open: boolean;
  quota: QuotaStatus;
  onClose: () => void;
}

export const QuotaReachedModal: React.FC<QuotaReachedModalProps> = ({
  open,
  quota,
  onClose,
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
                {quota.used} of {quota.limit} free invoices used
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
            You have reached the free daily limit of{" "}
            <span className="font-semibold">{quota.limit} invoices per 24 hours</span>{" "}
            from your current IP address.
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

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium bg-[#111827] text-white hover:bg-[#1F2937] rounded transition-colors cursor-pointer"
            >
              Understood
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
