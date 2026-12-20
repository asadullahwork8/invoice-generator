"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  History,
  LayoutGrid,
  Lock,
  Printer,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Eraser,
  CheckSquare,
  AlertCircle,
  Loader2,
  Eye,
  PenLine,
  CreditCard,
  User,
  LogOut,
} from "lucide-react";
import {
  createBlankInvoiceData,
  createDefaultCustomization,
  createDefaultInvoiceData,
  getDueIso,
  getTodayIso,
  INVOICE_TEMPLATES,
  TemplateMeta,
} from "@/lib/templates";
import {
  HistoryInvoiceItem,
  InvoiceCustomization,
  InvoiceData,
  QuotaStatus,
  TemplateId,
  UserProfile,
} from "@/types/invoice";
import { getPlanDisplayName, isPaidPlan } from "@/lib/plans";
import { SystemSettings } from "@/types/admin";
import { InvoiceEditorForm } from "@/components/InvoiceEditorForm";
import { InvoiceTemplateRenderer } from "@/components/templates/InvoiceTemplateRenderer";
import { TemplateGallery } from "@/components/TemplateGallery";
import { HistoryLockedModal } from "@/components/HistoryLockedModal";
import { PaidHistoryModal } from "@/components/PaidHistoryModal";
import { QuotaReachedModal } from "@/components/QuotaReachedModal";
import {
  PlansAndAuthModal,
  PlansModalReason,
} from "@/components/PlansAndAuthModal";
import { exportElementToPdf } from "@/lib/pdf-export";
import {
  calculateInvoiceTotals,
  formatMoney,
  formatTimeRemaining,
} from "@/lib/calculations";

type MainTab = "editor" | "templates";

const DEFAULT_PUBLIC_SETTINGS: SystemSettings = {
  freeDailyLimit: 7,
  plans: {
    basic: { pricePkr: 200, dailyLimit: 15 },
    pro: { pricePkr: 399, dailyLimit: 25 },
    premium: { pricePkr: 999, dailyLimit: null },
  },
  disabledTemplates: [],
  paymentAccounts: [
    {
      id: "easypaisa",
      label: "EasyPaisa",
      enabled: true,
      accountTitle: "InvoiceDesk Billing",
      accountNumber: "03XX-XXXXXXX",
      secondaryDetail: "EasyPaisa Mobile Account",
      instructions:
        "Send the exact plan amount via EasyPaisa and submit your Transaction ID below.",
    },
    {
      id: "jazzcash",
      label: "JazzCash",
      enabled: true,
      accountTitle: "InvoiceDesk Billing",
      accountNumber: "03XX-XXXXXXX",
      secondaryDetail: "JazzCash Mobile Account",
      instructions:
        "Transfer via JazzCash and enter your Transaction ID below.",
    },
    {
      id: "bank_transfer",
      label: "Bank Transfer",
      enabled: true,
      accountTitle: "InvoiceDesk Billing",
      accountNumber: "PK00 XXXX 0000 0000 0000 0000",
      secondaryDetail: "IBFT / RAAST",
      instructions:
        "Transfer via RAAST or IBFT and submit your bank transfer reference below.",
    },
    {
      id: "credit_card",
      label: "Credit / Debit Card",
      enabled: true,
      accountTitle: "InvoiceDesk Card Payment",
      accountNumber: "XXXX-XXXX-XXXX-XXXX",
      secondaryDetail: "Visa / Mastercard",
      instructions:
        "Complete card payment and submit your reference ID below.",
    },
  ],
  updatedAt: "",
};

const INITIAL_QUOTA: QuotaStatus = {
  used: 0,
  limit: 7,
  remaining: 7,
  isUnlimited: false,
  isLimitReached: false,
  resetAt: null,
  plan: "free",
};

export const InvoiceWorkspace: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MainTab>("editor");
  const [mobilePane, setMobilePane] = useState<"edit" | "preview">("edit");
  const [invoiceData, setInvoiceData] = useState<InvoiceData>(() =>
    createDefaultInvoiceData()
  );
  const [customization, setCustomization] = useState<InvoiceCustomization>(() =>
    createDefaultCustomization()
  );
  const [user, setUser] = useState<UserProfile | null>(null);
  const [publicSettings, setPublicSettings] = useState<SystemSettings>(
    DEFAULT_PUBLIC_SETTINGS
  );
  const [quota, setQuota] = useState<QuotaStatus>(INITIAL_QUOTA);
  const [quotaLoaded, setQuotaLoaded] = useState(false);

  const [historyLockedOpen, setHistoryLockedOpen] = useState(false);
  const [paidHistoryOpen, setPaidHistoryOpen] = useState(false);
  const [quotaModalOpen, setQuotaModalOpen] = useState(false);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [plansModalReason, setPlansModalReason] =
    useState<PlansModalReason>("plans");

  const [isGenerating, setIsGenerating] = useState(false);
  const [zoomMode, setZoomMode] = useState<"fit" | "75" | "100">("fit");
  const [fitScale, setFitScale] = useState(0.76);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const exportSheetRef = useRef<HTMLDivElement | null>(null);

  const isPaidSubscriber = Boolean(user && isPaidPlan(user.plan));

  const openPlansModal = (reason: PlansModalReason) => {
    setPlansModalReason(reason);
    setPlansModalOpen(true);
  };

  const refreshQuotaOnly = async () => {
    try {
      const res = await fetch("/api/quota", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as QuotaStatus;
        setQuota(data);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [meRes, quotaRes, settingsRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/quota", { cache: "no-store" }),
          fetch("/api/settings/public", { cache: "no-store" }),
        ]);

        if (!cancelled && meRes.ok) {
          const meData = (await meRes.json()) as { user: UserProfile | null };
          setUser(meData.user ?? null);
        }
        if (!cancelled && quotaRes.ok) {
          const qData = (await quotaRes.json()) as QuotaStatus;
          setQuota(qData);
        }
        if (!cancelled && settingsRes.ok) {
          const sData = (await settingsRes.json()) as SystemSettings;
          setPublicSettings((prev) => ({
            ...prev,
            ...sData,
            paymentAccounts:
              Array.isArray(sData.paymentAccounts) && sData.paymentAccounts.length > 0
                ? sData.paymentAccounts
                : prev.paymentAccounts,
          }));
          if (Array.isArray(sData.disabledTemplates) && sData.disabledTemplates.length > 0) {
            const firstEnabled = INVOICE_TEMPLATES.find(
              (t) => !sData.disabledTemplates.includes(t.id)
            );
            if (firstEnabled) {
              setCustomization((prev) =>
                sData.disabledTemplates.includes(prev.templateId)
                  ? { ...prev, templateId: firstEnabled.id }
                  : prev
              );
            }
          }
        }
      } catch {
        // Keep defaults if offline
      } finally {
        if (!cancelled) {
          setQuotaLoaded(true);
          setInvoiceData((prev) => ({
            ...prev,
            issueDate: getTodayIso(),
            dueDate: getDueIso(14),
          }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    const updateScale = () => {
      const availableWidth = Math.max(280, container.clientWidth - 48);
      const nextScale = Math.min(1, availableWidth / 794);
      setFitScale(Number(nextScale.toFixed(3)));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeTab, mobilePane]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleAuthChange = (nextUser: UserProfile | null) => {
    setUser(nextUser);
    if (!nextUser || !isPaidPlan(nextUser.plan)) {
      setCustomization((prev) => ({ ...prev, removeWatermark: false }));
    }
    void refreshQuotaOnly();
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      handleAuthChange(null);
      setNotice({ type: "success", text: "You have been signed out." });
    }
  };

  const handleOpenHistory = () => {
    if (isPaidSubscriber) {
      setPaidHistoryOpen(true);
    } else {
      setHistoryLockedOpen(true);
    }
  };

  const handleLoadFromHistory = (item: HistoryInvoiceItem) => {
    setInvoiceData(item.invoiceData);
    setCustomization({
      ...createDefaultCustomization(),
      ...item.customization,
    });
    setActiveTab("editor");
    setNotice({
      type: "success",
      text: `Loaded invoice ${item.invoiceNumber} into the editor.`,
    });
  };

  const availableTemplates = useMemo(() => {
    const disabled = new Set(publicSettings.disabledTemplates);
    const list = INVOICE_TEMPLATES.filter((t) => !disabled.has(t.id));
    return list.length > 0 ? list : [INVOICE_TEMPLATES[0]];
  }, [publicSettings.disabledTemplates]);

  const currentTemplateIndex = useMemo(() => {
    const idx = availableTemplates.findIndex(
      (t) => t.id === customization.templateId
    );
    return idx >= 0 ? idx : 0;
  }, [availableTemplates, customization.templateId]);

  const currentTemplate =
    availableTemplates[currentTemplateIndex] ?? availableTemplates[0];

  const totals = useMemo(
    () => calculateInvoiceTotals(invoiceData, customization),
    [invoiceData, customization]
  );

  const effectiveScale =
    zoomMode === "fit" ? fitScale : zoomMode === "75" ? 0.75 : 1;

  const stepTemplate = (delta: number) => {
    const nextIdx =
      (currentTemplateIndex + delta + availableTemplates.length) %
      availableTemplates.length;
    const nextTpl = availableTemplates[nextIdx];
    setCustomization((prev) => ({ ...prev, templateId: nextTpl.id }));
  };

  const handleSelectFromGallery = (
    tpl: TemplateMeta,
    applyRecommendedStyle: boolean
  ) => {
    setCustomization((prev) => ({
      ...prev,
      templateId: tpl.id,
      accentColor: applyRecommendedStyle ? tpl.recommendedAccent : prev.accentColor,
      fontFamily: applyRecommendedStyle ? tpl.recommendedFont : prev.fontFamily,
    }));
    setActiveTab("editor");
  };

  const handleGenerateAction = async (mode: "pdf" | "print") => {
    if (quota.isLimitReached) {
      setQuotaModalOpen(true);
      return;
    }

    setIsGenerating(true);
    setNotice(null);

    try {
      const res = await fetch("/api/invoices/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceData,
          customization: {
            ...customization,
            removeWatermark: isPaidSubscriber
              ? customization.removeWatermark
              : false,
          },
        }),
      });

      const payload = await res.json();

      if (res.status === 429) {
        if (payload.quota) setQuota(payload.quota);
        setQuotaModalOpen(true);
        return;
      }

      if (!res.ok) {
        setNotice({
          type: "error",
          text: payload.error || "Could not generate invoice. Please try again.",
        });
        return;
      }

      const nextQuota = payload.quota as QuotaStatus | undefined;
      if (nextQuota) {
        setQuota(nextQuota);
      }

      const quotaSummaryText = nextQuota?.isUnlimited
        ? "Unlimited plan active."
        : `${nextQuota?.remaining ?? 0} of ${nextQuota?.limit ?? 7} daily generations remaining.`;

      if (mode === "pdf") {
        const exportTarget =
          exportSheetRef.current?.firstElementChild as HTMLElement | null;
        if (!exportTarget) {
          throw new Error("Invoice render sheet is not ready.");
        }
        await exportElementToPdf(
          exportTarget,
          invoiceData.invoiceNumber || "invoice"
        );
        setNotice({
          type: "success",
          text: `Invoice ${invoiceData.invoiceNumber || ""} downloaded. ${quotaSummaryText}`,
        });
      } else {
        setNotice({
          type: "success",
          text: `Invoice recorded (${quotaSummaryText}) Opening print dialog...`,
        });
        setTimeout(() => window.print(), 150);
      }
    } catch (err) {
      setNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "An unexpected error occurred while generating the invoice.",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const usagePercent =
    quota.isUnlimited || !quota.limit
      ? 100
      : Math.min(100, Math.round((quota.used / quota.limit) * 100));

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#111827]">
      {/* Top Application Header */}
      <header className="sticky top-0 z-30 border-b border-[#D1D5DB] bg-white no-print">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Brand + Main Tabs */}
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab("editor")}
              className="flex items-center gap-2.5 shrink-0 cursor-pointer"
            >
              <div className="flex h-8 w-8 items-center justify-center bg-[#1D4ED8] text-white rounded">
                <FileSpreadsheet className="h-4 w-4" />
              </div>
              <div className="text-left hidden sm:block">
                <div className="text-sm font-bold tracking-tight text-[#111827] leading-none">
                  InvoiceDesk
                </div>
                <div className="text-[11px] text-[#6B7280] mt-0.5 leading-none">
                  Invoice Generator
                </div>
              </div>
            </button>

            <nav className="flex items-center h-14 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab("editor")}
                className={`h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === "editor"
                    ? "border-[#1D4ED8] text-[#1D4ED8]"
                    : "border-transparent text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                <span>Editor</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("templates")}
                className={`h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === "templates"
                    ? "border-[#1D4ED8] text-[#1D4ED8]"
                    : "border-transparent text-[#4B5563] hover:text-[#111827]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Templates ({availableTemplates.length})</span>
              </button>

              <button
                type="button"
                onClick={handleOpenHistory}
                className="h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-[#4B5563] hover:text-[#111827] transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">History Invoices</span>
                <span className="xl:hidden">History</span>
                {!isPaidSubscriber && (
                  <Lock className="h-3 w-3 text-[#6B7280]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => openPlansModal("plans")}
                className="h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-[#4B5563] hover:text-[#1D4ED8] transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Plans</span>
              </button>
            </nav>
          </div>

          {/* Right Controls: Quota + Account + Generate */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                quota.isLimitReached
                  ? setQuotaModalOpen(true)
                  : openPlansModal("plans")
              }
              className={`hidden lg:flex flex-col justify-center border px-2.5 py-1 rounded text-left cursor-pointer ${
                quota.isLimitReached
                  ? "border-[#FCA5A5] bg-[#FEF2F2]"
                  : "border-[#E5E7EB] bg-[#F9FAFB] hover:border-[#D1D5DB]"
              }`}
              title={
                quota.isUnlimited
                  ? "Premium plan — unlimited daily invoices"
                  : quota.isLimitReached
                  ? `Limit reached. Try again in ${formatTimeRemaining(quota.resetAt)}`
                  : `${quota.remaining} of ${quota.limit} daily invoices remaining on ${getPlanDisplayName(quota.plan)} plan`
              }
            >
              <div className="flex items-center justify-between gap-2.5 text-[11px] font-semibold">
                <span
                  className={
                    quota.isLimitReached ? "text-[#B91C1C]" : "text-[#374151]"
                  }
                >
                  {getPlanDisplayName(quota.plan)}
                </span>
                <span
                  className={`tabular-nums ${
                    quota.isLimitReached ? "text-[#B91C1C]" : "text-[#111827]"
                  }`}
                >
                  {!quotaLoaded
                    ? "..."
                    : quota.isUnlimited
                    ? "Unlimited"
                    : `${quota.remaining}/${quota.limit} left`}
                </span>
              </div>
              <div className="w-28 h-1 bg-[#E5E7EB] mt-1 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    quota.isLimitReached
                      ? "bg-[#B91C1C]"
                      : quota.isUnlimited
                      ? "bg-[#166534]"
                      : "bg-[#1D4ED8]"
                  }`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
            </button>

            {user ? (
              <div className="hidden md:flex items-center gap-1.5 border border-[#D1D5DB] bg-white px-2.5 py-1.5 rounded">
                <User className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span className="text-xs font-semibold text-[#111827] max-w-[110px] truncate">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="ml-1 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openPlansModal("login")}
                className="hidden md:inline-flex items-center gap-1.5 border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#374151] hover:bg-[#F3F4F6] rounded transition-colors cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => handleGenerateAction("print")}
              className="hidden sm:inline-flex items-center gap-1.5 border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-50 rounded transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => handleGenerateAction("pdf")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors cursor-pointer disabled:opacity-60 ${
                quota.isLimitReached
                  ? "bg-[#374151] text-white hover:bg-[#1F2937]"
                  : "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
              }`}
            >
              {isGenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>
                {isGenerating
                  ? "Generating..."
                  : quota.isLimitReached
                  ? "Quota Reached"
                  : "Generate PDF"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Inline Feedback Bar */}
      {notice && (
        <div
          className={`border-b px-4 sm:px-6 py-2.5 text-xs font-medium flex items-center justify-between no-print ${
            notice.type === "success"
              ? "bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]"
              : "bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === "success" ? (
              <CheckSquare className="h-4 w-4 text-[#1D4ED8] shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-[#B91C1C] shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="underline text-xs ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Blocked Account / IP Notice */}
      {quota.isBlocked && (
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 sm:px-6 py-2.5 text-xs text-[#991B1B] no-print">
          <strong>Access Restricted:</strong> Your account or IP address has been
          blocked from generating invoices.
          {quota.blockedReason ? ` Reason: ${quota.blockedReason}` : ""}
        </div>
      )}

      {/* Quota Banner When Limit Reached */}
      {quota.isLimitReached && (
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 sm:px-6 py-2.5 text-xs text-[#991B1B] flex flex-wrap items-center justify-between gap-2 no-print">
          <span>
            <strong>
              Daily limit reached ({quota.used}/{quota.limit}):
            </strong>{" "}
            Try again in <strong>{formatTimeRemaining(quota.resetAt)}</strong> or
            upgrade to Basic (15/day), Pro (25/day), or Premium (Unlimited).
          </span>
          <button
            type="button"
            onClick={() => openPlansModal("quota")}
            className="border border-[#B91C1C] bg-[#B91C1C] px-2.5 py-1 text-[11px] font-semibold text-white rounded cursor-pointer"
          >
            Upgrade Plan
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col no-print">
        {activeTab === "templates" ? (
          <TemplateGallery
            data={invoiceData}
            customization={customization}
            availableTemplates={availableTemplates}
            canRemoveWatermark={isPaidSubscriber}
            onSelectTemplate={handleSelectFromGallery}
          />
        ) : (
          <div className="flex-1 flex flex-col lg:grid lg:grid-cols-[460px_1fr] xl:grid-cols-[510px_1fr] max-w-[1600px] w-full mx-auto">
            {/* Mobile Edit/Preview Switcher */}
            <div className="flex lg:hidden border-b border-[#D1D5DB] bg-white p-2 gap-2">
              <button
                type="button"
                onClick={() => setMobilePane("edit")}
                className={`flex-1 py-2 text-xs font-semibold rounded border flex items-center justify-center gap-1.5 cursor-pointer ${
                  mobilePane === "edit"
                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                    : "bg-white text-[#374151] border-[#D1D5DB]"
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                Edit Invoice
              </button>
              <button
                type="button"
                onClick={() => setMobilePane("preview")}
                className={`flex-1 py-2 text-xs font-semibold rounded border flex items-center justify-center gap-1.5 cursor-pointer ${
                  mobilePane === "preview"
                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                    : "bg-white text-[#374151] border-[#D1D5DB]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Live Preview
              </button>
            </div>

            {/* Left Column: Editor Panel */}
            <aside
              className={`${
                mobilePane === "edit" ? "flex" : "hidden"
              } lg:flex flex-col border-r border-[#D1D5DB] bg-white lg:h-[calc(100vh-57px)] lg:sticky lg:top-14`}
            >
              {/* Quick Utility Bar */}
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E5E7EB] bg-[#F9FAFB]">
                <div className="flex items-center gap-2 min-w-0">
                  <label className="text-[11px] font-semibold text-[#6B7280] shrink-0">
                    Template:
                  </label>
                  <select
                    value={customization.templateId}
                    onChange={(e) =>
                      setCustomization((prev) => ({
                        ...prev,
                        templateId: e.target.value as TemplateId,
                      }))
                    }
                    className="border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-semibold text-[#111827] rounded focus:border-[#1D4ED8] focus:outline-none truncate max-w-[175px]"
                  >
                    {availableTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setInvoiceData(
                        createDefaultInvoiceData(getTodayIso(), getDueIso(14))
                      )
                    }
                    title="Load sample invoice"
                    className="inline-flex items-center gap-1 border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-medium text-[#374151] hover:bg-[#F3F4F6] rounded cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoiceData(createBlankInvoiceData())}
                    title="Clear all fields"
                    className="inline-flex items-center gap-1 border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-medium text-[#374151] hover:bg-[#F3F4F6] rounded cursor-pointer"
                  >
                    <Eraser className="h-3 w-3" />
                    Clear
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0">
                <InvoiceEditorForm
                  data={invoiceData}
                  customization={customization}
                  availableTemplates={availableTemplates}
                  isPaidSubscriber={isPaidSubscriber}
                  onRequestWatermarkRemoval={() => openPlansModal("watermark")}
                  onChangeData={setInvoiceData}
                  onChangeCustomization={setCustomization}
                />
              </div>
            </aside>

            {/* Right Column: Live A4 Preview Stage */}
            <section
              className={`${
                mobilePane === "preview" ? "flex" : "hidden"
              } lg:flex flex-col bg-[#E8EAEE] min-h-[calc(100vh-57px)]`}
            >
              {/* Preview Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 border-b border-[#D1D5DB] bg-[#F4F5F7]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => stepTemplate(-1)}
                    title="Previous template"
                    className="p-1.5 border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB] rounded cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <div className="text-xs">
                    <span className="font-semibold text-[#111827]">
                      {currentTemplate.name}
                    </span>
                    <span className="text-[#6B7280] ml-1.5">
                      ({currentTemplateIndex + 1} / {availableTemplates.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => stepTemplate(1)}
                    title="Next template"
                    className="p-1.5 border border-[#D1D5DB] bg-white text-[#374151] hover:bg-[#F9FAFB] rounded cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <div className="hidden sm:block text-xs text-[#4B5563]">
                    {customization.showAmountPaid ? "Balance Due:" : "Total:"}{" "}
                    <strong className="text-[#111827] tabular-nums">
                      {formatMoney(
                        customization.showAmountPaid
                          ? totals.balanceDue
                          : totals.total,
                        invoiceData.currency
                      )}
                    </strong>
                  </div>

                  <div className="flex border border-[#D1D5DB] rounded overflow-hidden bg-white">
                    {(["fit", "75", "100"] as const).map((mode, idx) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setZoomMode(mode)}
                        className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          idx > 0 ? "border-l border-[#D1D5DB]" : ""
                        } ${
                          zoomMode === mode
                            ? "bg-[#111827] text-white"
                            : "bg-white text-[#4B5563] hover:bg-[#F3F4F6]"
                        }`}
                      >
                        {mode === "fit" ? "Fit" : `${mode}%`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Scaled A4 Sheet Container */}
              <div
                ref={previewContainerRef}
                className="flex-1 overflow-auto p-6 flex justify-center items-start"
              >
                <div
                  style={{
                    width: `${Math.round(794 * effectiveScale)}px`,
                    minHeight: `${Math.round(1123 * effectiveScale)}px`,
                  }}
                >
                  <div
                    className="shadow-lg border border-[#D1D5DB] bg-white origin-top-left"
                    style={{
                      width: "794px",
                      transform: `scale(${effectiveScale})`,
                      transformOrigin: "top left",
                    }}
                  >
                    <InvoiceTemplateRenderer
                      data={invoiceData}
                      customization={customization}
                      canRemoveWatermark={isPaidSubscriber}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Off-screen Full-Scale Render Target for PDF Export & Clean Print */}
      <div
        ref={exportSheetRef}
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
          id="invoice-export-sheet"
          data={invoiceData}
          customization={customization}
          canRemoveWatermark={isPaidSubscriber}
        />
      </div>

      {/* Modals */}
      <HistoryLockedModal
        open={historyLockedOpen}
        onClose={() => setHistoryLockedOpen(false)}
        onOpenPlans={() => openPlansModal("history")}
      />
      <PaidHistoryModal
        open={paidHistoryOpen}
        onClose={() => setPaidHistoryOpen(false)}
        onLoadInvoice={handleLoadFromHistory}
      />
      <QuotaReachedModal
        open={quotaModalOpen}
        quota={quota}
        onClose={() => setQuotaModalOpen(false)}
        onOpenPlans={() => openPlansModal("quota")}
      />
      <PlansAndAuthModal
        open={plansModalOpen}
        initialReason={plansModalReason}
        user={user}
        publicSettings={publicSettings}
        onClose={() => setPlansModalOpen(false)}
        onAuthChange={handleAuthChange}
      />
    </div>
  );
};
