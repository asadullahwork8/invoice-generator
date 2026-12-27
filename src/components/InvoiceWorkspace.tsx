"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Download,
  FileSpreadsheet,
  FileText,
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
  PenLine,
  CreditCard,
  User,
  LogOut,
  Check,
  SlidersHorizontal,
  Share2,
  MessageCircle,
  Zap,
  QrCode,
  BookmarkPlus,
  CopyPlus,
  Users,
  Trash2,
  Copy,
  Table2,
  Calculator,
  HelpCircle,
} from "lucide-react";
import {
  ACCENT_PRESETS,
  createBlankInvoiceData,
  createDefaultCustomization,
  createDefaultInvoiceData,
  getDueIso,
  getTodayIso,
  INVOICE_TEMPLATES,
  TemplateMeta,
} from "@/lib/templates";
import {
  CURRENCIES,
  CurrencyCode,
  DensityChoice,
  DocumentMode,
  FontChoice,
  HistoryInvoiceItem,
  InvoiceCustomization,
  InvoiceData,
  QuotaStatus,
  TemplateId,
  UserProfile,
} from "@/types/invoice";
import { getPlanDisplayName, isPaidPlan } from "@/lib/plans";
import { SystemSettings } from "@/types/admin";
import { InvoiceTemplateRenderer } from "@/components/templates/InvoiceTemplateRenderer";
import {
  DownloadFormat,
  TemplateGallery,
} from "@/components/TemplateGallery";
import { HistoryLockedModal } from "@/components/HistoryLockedModal";
import { PaidHistoryModal } from "@/components/PaidHistoryModal";
import { QuotaReachedModal } from "@/components/QuotaReachedModal";
import {
  PlansAndAuthModal,
  PlansModalReason,
} from "@/components/PlansAndAuthModal";
import {
  OnboardingTour,
  TOUR_STORAGE_KEY,
} from "@/components/OnboardingTour";
import { exportElementToPdf } from "@/lib/pdf-export";
import {
  exportInvoiceToExcel,
  exportInvoiceToWord,
} from "@/lib/document-export";
import {
  calculateInvoiceTotals,
  formatMoney,
  formatTimeRemaining,
} from "@/lib/calculations";
import {
  incrementInvoiceNumber,
  parseQuickFillPrompt,
  swapDocumentPrefix,
} from "@/lib/quick-fill";
import {
  deleteSavedClient,
  loadSavedBusinessProfile,
  loadSavedClients,
  saveBusinessProfile,
  SavedClientEntry,
  upsertSavedClient,
} from "@/lib/local-presets";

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

const selectCls =
  "w-full border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 rounded focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15";

export const InvoiceWorkspace: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MainTab>("editor");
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

  // Quick-Fill sentence input
  const [quickPrompt, setQuickPrompt] = useState("");
  // Saved clients & last generated live link
  const [savedClients, setSavedClients] = useState<SavedClientEntry[]>([]);
  const [lastShareUrl, setLastShareUrl] = useState<string>("");
  const [copiedShareUrl, setCopiedShareUrl] = useState(false);

  const [historyLockedOpen, setHistoryLockedOpen] = useState(false);
  const [paidHistoryOpen, setPaidHistoryOpen] = useState(false);
  const [quotaModalOpen, setQuotaModalOpen] = useState(false);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [plansModalReason, setPlansModalReason] =
    useState<PlansModalReason>("plans");
  const [tourOpen, setTourOpen] = useState(false);

  const [activeExport, setActiveExport] = useState<string | null>(null);
  const [exportOverride, setExportOverride] =
    useState<InvoiceCustomization | null>(null);
  const [zoomMode, setZoomMode] = useState<"fit" | "75" | "100">("fit");
  const [fitScale, setFitScale] = useState(0.92);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const canvasStageRef = useRef<HTMLDivElement | null>(null);
  const exportSheetRef = useRef<HTMLDivElement | null>(null);

  const isPaidSubscriber = Boolean(user && isPaidPlan(user.plan));
  const currentMode: DocumentMode = invoiceData.documentMode || "invoice";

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
              Array.isArray(sData.paymentAccounts) &&
              sData.paymentAccounts.length > 0
                ? sData.paymentAccounts
                : prev.paymentAccounts,
          }));
          if (
            Array.isArray(sData.disabledTemplates) &&
            sData.disabledTemplates.length > 0
          ) {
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
          const savedProfile = loadSavedBusinessProfile();
          setSavedClients(loadSavedClients());
          setInvoiceData((prev) => ({
            ...prev,
            issueDate: getTodayIso(),
            dueDate: getDueIso(14),
            ...(savedProfile
              ? {
                  sender: savedProfile.sender,
                  paymentDetails: savedProfile.paymentDetails,
                  currency: savedProfile.currency,
                  signatureName: savedProfile.signatureName,
                  signatureTitle: savedProfile.signatureTitle,
                  qrValue: savedProfile.qrValue,
                }
              : {}),
          }));
          if (savedProfile?.accentColor) {
            setCustomization((prev) => ({
              ...prev,
              accentColor: savedProfile.accentColor,
            }));
          }
          try {
            if (window.localStorage.getItem(TOUR_STORAGE_KEY) !== "1") {
              window.setTimeout(() => {
                if (!cancelled) setTourOpen(true);
              }, 450);
            }
          } catch {
            // ignore storage errors
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const container = canvasStageRef.current;
    if (!container) return;

    const updateScale = () => {
      const availableWidth = Math.max(300, container.clientWidth - 40);
      const nextScale = Math.min(1, availableWidth / 794);
      setFitScale(Number(nextScale.toFixed(3)));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeTab]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5500);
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
    if (item.shareId && typeof window !== "undefined") {
      setLastShareUrl(`${window.location.origin}/i/${item.shareId}`);
    }
    setActiveTab("editor");
    setNotice({
      type: "success",
      text: `Loaded invoice ${item.invoiceNumber} into the live sheet.`,
    });
  };

  const handleSwitchDocumentMode = (mode: DocumentMode) => {
    const titleMap: Record<DocumentMode, string> = {
      quotation: "QUOTATION",
      invoice: "INVOICE",
      receipt: "PAYMENT RECEIPT",
    };
    setInvoiceData((prev) => ({
      ...prev,
      documentMode: mode,
      documentTitle: titleMap[mode],
      invoiceNumber: swapDocumentPrefix(prev.invoiceNumber, mode),
      paidDate: mode === "receipt" ? prev.paidDate || getTodayIso() : prev.paidDate,
    }));
  };

  const handleQuickFill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    const { patchData, patchCustomization, summary } = parseQuickFillPrompt(
      quickPrompt,
      invoiceData
    );

    if (summary.length === 0) {
      setNotice({
        type: "error",
        text: 'Try a format like: "Bill Ali Traders 45,000 PKR for web design + 15,000 PKR SEO, 8% GST, due in 7 days"',
      });
      return;
    }

    setInvoiceData((prev) => ({ ...prev, ...patchData }));
    if (Object.keys(patchCustomization).length > 0) {
      setCustomization((prev) => ({ ...prev, ...patchCustomization }));
    }
    setQuickPrompt("");
    setNotice({
      type: "success",
      text: `Auto-filled invoice: ${summary.join(" · ")}`,
    });
  };

  const handleSaveBusinessProfile = () => {
    saveBusinessProfile({
      sender: invoiceData.sender,
      paymentDetails: invoiceData.paymentDetails,
      currency: invoiceData.currency,
      accentColor: customization.accentColor,
      signatureName: invoiceData.signatureName,
      signatureTitle: invoiceData.signatureTitle,
      qrValue: invoiceData.qrValue || "",
    });
    setNotice({
      type: "success",
      text: "Your business profile, logo, and payment details are saved for future invoices.",
    });
  };

  const handleSaveCurrentClient = () => {
    const label = (
      invoiceData.client.company ||
      invoiceData.client.name ||
      ""
    ).trim();
    if (!label) {
      setNotice({
        type: "error",
        text: "Enter a client company or contact name on the invoice first.",
      });
      return;
    }
    const updated = upsertSavedClient(invoiceData.client);
    setSavedClients(updated);
    setNotice({
      type: "success",
      text: `Saved "${label}" to your Client Book.`,
    });
  };

  const handleSmartRepeat = () => {
    const nextNumber = incrementInvoiceNumber(invoiceData.invoiceNumber);
    setInvoiceData((prev) => ({
      ...prev,
      documentMode: "invoice",
      documentTitle: "INVOICE",
      invoiceNumber: swapDocumentPrefix(nextNumber, "invoice"),
      issueDate: getTodayIso(),
      dueDate: getDueIso(14),
    }));
    setLastShareUrl("");
    setNotice({
      type: "success",
      text: `Ready for next invoice (${swapDocumentPrefix(nextNumber, "invoice")}) with today's dates.`,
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

  const runExportPipeline = async (
    mode: "pdf" | "word" | "excel" | "print" | "share-link" | "whatsapp",
    customOverride?: InvoiceCustomization,
    busyKey?: string
  ) => {
    const effectiveCustom: InvoiceCustomization = {
      ...(customOverride ?? customization),
      removeWatermark: isPaidSubscriber
        ? Boolean((customOverride ?? customization).removeWatermark)
        : false,
    };

    const includeWatermark = !(
      isPaidSubscriber && effectiveCustom.removeWatermark
    );

    setActiveExport(busyKey || mode);
    setNotice(null);

    if (customOverride) {
      setExportOverride(effectiveCustom);
      await new Promise((r) => setTimeout(r, 90));
    }

    try {
      const res = await fetch("/api/invoices/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceData,
          customization: effectiveCustom,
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

      const liveUrl =
        payload.shareId && typeof window !== "undefined"
          ? `${window.location.origin}/i/${payload.shareId}`
          : "";
      if (liveUrl) {
        setLastShareUrl(liveUrl);
      }

      const reused = Boolean(payload.reused);
      const quotaSummaryText = nextQuota?.isUnlimited
        ? "Unlimited plan active."
        : reused
          ? `Same invoice — no extra quota used (${nextQuota?.remaining ?? 0} of ${nextQuota?.limit ?? 7} remaining).`
          : `${nextQuota?.remaining ?? 0} of ${nextQuota?.limit ?? 7} daily generations remaining.`;

      if (mode === "share-link") {
        if (liveUrl) {
          try {
            await navigator.clipboard.writeText(liveUrl);
            setCopiedShareUrl(true);
            setTimeout(() => setCopiedShareUrl(false), 2000);
          } catch {
            // ignore clipboard failure
          }
        }
        setNotice({
          type: "success",
          text: `Live invoice link copied! Share it anywhere — client views are tracked automatically. ${quotaSummaryText}`,
        });
      } else if (mode === "whatsapp") {
        const amountStr = formatMoney(
          customization.showAmountPaid ? totals.balanceDue : totals.total,
          invoiceData.currency
        );
        const senderName =
          invoiceData.sender.company || invoiceData.sender.name || "InvoiceDesk";
        const clientName =
          invoiceData.client.name || invoiceData.client.company || "there";
        const docLabel = invoiceData.documentTitle || "Invoice";
        const msg = `Hi ${clientName},\n\nHere is your ${docLabel} (${invoiceData.invoiceNumber}) from ${senderName} for *${amountStr}*.\n\nView, verify, or download PDF:\n${liveUrl}\n\nThank you!`;
        window.open(
          `https://wa.me/?text=${encodeURIComponent(msg)}`,
          "_blank",
          "noopener,noreferrer"
        );
        setNotice({
          type: "success",
          text: `WhatsApp share opened with your live invoice link. ${quotaSummaryText}`,
        });
      } else if (mode === "pdf") {
        const exportTarget =
          exportSheetRef.current?.firstElementChild as HTMLElement | null;
        if (!exportTarget) {
          throw new Error("Invoice export sheet is not ready.");
        }
        await exportElementToPdf(
          exportTarget,
          invoiceData.invoiceNumber || "invoice"
        );
        setNotice({
          type: "success",
          text: `PDF downloaded (${invoiceData.invoiceNumber || "invoice"}). ${quotaSummaryText}`,
        });
      } else if (mode === "word") {
        await exportInvoiceToWord(
          invoiceData,
          effectiveCustom,
          includeWatermark
        );
        setNotice({
          type: "success",
          text: `Word (.docx) downloaded. ${quotaSummaryText}`,
        });
      } else if (mode === "excel") {
        await exportInvoiceToExcel(
          invoiceData,
          effectiveCustom,
          includeWatermark
        );
        setNotice({
          type: "success",
          text: `Excel (.xlsx) downloaded. ${quotaSummaryText}`,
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
            : "An unexpected error occurred while exporting the invoice.",
      });
    } finally {
      setActiveExport(null);
      setExportOverride(null);
    }
  };

  const handleDownloadFromGallery = (
    tpl: TemplateMeta,
    format: DownloadFormat,
    applyRecommendedStyle: boolean
  ) => {
    const override: InvoiceCustomization = {
      ...customization,
      templateId: tpl.id,
      accentColor: applyRecommendedStyle
        ? tpl.recommendedAccent
        : customization.accentColor,
      fontFamily: applyRecommendedStyle
        ? tpl.recommendedFont
        : customization.fontFamily,
    };
    void runExportPipeline(format, override, `${tpl.id}:${format}`);
  };

  const usagePercent =
    quota.isUnlimited || !quota.limit
      ? 100
      : Math.min(100, Math.round((quota.used / quota.limit) * 100));

  const isBusy = activeExport !== null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F1F5F9] text-slate-900">
      {/* Top Application Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white no-print">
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
                <div className="text-sm font-bold tracking-tight text-slate-900 leading-none">
                  InvoiceDesk
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-none">
                  Direct Invoice Studio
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
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                <span>Invoice Sheet</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("templates")}
                className={`h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  activeTab === "templates"
                    ? "border-[#1D4ED8] text-[#1D4ED8]"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Templates ({availableTemplates.length})</span>
              </button>

              <button
                type="button"
                onClick={handleOpenHistory}
                className="h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">History Invoices</span>
                <span className="xl:hidden">History</span>
                {!isPaidSubscriber && (
                  <Lock className="h-3 w-3 text-slate-400" />
                )}
              </button>

              <div
                data-tour="free-tools"
                className="flex items-center h-14 shrink-0"
              >
                <Link
                  href="/csv-cleaner"
                  className="h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-slate-600 hover:text-[#1D4ED8] transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Table2 className="h-3.5 w-3.5" />
                  <span>CSV Cleaner</span>
                </Link>

                <Link
                  href="/profit-calculator"
                  className="h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-slate-600 hover:text-[#1D4ED8] transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>Profit Calc</span>
                </Link>
              </div>

              <button
                type="button"
                onClick={() => openPlansModal("plans")}
                className="h-14 px-3 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-slate-600 hover:text-[#1D4ED8] transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Plans</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("editor");
                  setTourOpen(true);
                }}
                title="Interactive step-by-step guide"
                className="h-14 px-2.5 text-xs sm:text-sm font-semibold border-b-2 border-transparent text-slate-600 hover:text-[#1D4ED8] transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>Guide</span>
              </button>
            </nav>
          </div>

          {/* Right Controls: Quota + Account + Primary Download */}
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
                  ? "border-red-300 bg-red-50"
                  : "border-slate-200 bg-slate-50 hover:border-slate-300"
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
                    quota.isLimitReached ? "text-red-700" : "text-slate-600"
                  }
                >
                  {getPlanDisplayName(quota.plan)}
                </span>
                <span
                  className={`tabular-nums ${
                    quota.isLimitReached ? "text-red-700" : "text-slate-900"
                  }`}
                >
                  {!quotaLoaded
                    ? "..."
                    : quota.isUnlimited
                    ? "Unlimited"
                    : `${quota.remaining}/${quota.limit} left`}
                </span>
              </div>
              <div className="w-28 h-1 bg-slate-200 mt-1 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    quota.isLimitReached
                      ? "bg-red-700"
                      : quota.isUnlimited
                      ? "bg-emerald-700"
                      : "bg-[#1D4ED8]"
                  }`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
            </button>

            {user ? (
              <div className="hidden md:flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 rounded">
                <User className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span className="text-xs font-semibold text-slate-900 max-w-[110px] truncate">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="ml-1 text-slate-500 hover:text-red-700 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openPlansModal("login")}
                className="hidden md:inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded transition-colors cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void runExportPipeline("pdf")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors cursor-pointer disabled:opacity-60 ${
                quota.isLimitReached
                  ? "bg-slate-700 text-white hover:bg-slate-800"
                  : "bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
              }`}
            >
              {activeExport === "pdf" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>
                {activeExport === "pdf"
                  ? "Exporting..."
                  : quota.isLimitReached
                  ? "Quota Reached"
                  : "Download PDF"}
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
              ? "bg-blue-50 border-blue-200 text-blue-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === "success" ? (
              <CheckSquare className="h-4 w-4 text-[#1D4ED8] shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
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
        <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 py-2.5 text-xs text-red-900 no-print">
          <strong>Access Restricted:</strong> Your account or IP address has been
          blocked from generating invoices.
          {quota.blockedReason ? ` Reason: ${quota.blockedReason}` : ""}
        </div>
      )}

      {/* Quota Banner When Limit Reached */}
      {quota.isLimitReached && (
        <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 py-2.5 text-xs text-red-900 flex flex-wrap items-center justify-between gap-2 no-print">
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
            className="border border-red-700 bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white rounded cursor-pointer"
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
            downloadingKey={activeExport}
            onSelectTemplate={handleSelectFromGallery}
            onDownloadTemplate={handleDownloadFromGallery}
          />
        ) : (
          <div className="flex-1 mx-auto max-w-[1460px] w-full px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
            {/* CENTER: QUICK-FILL + MODE SWITCHER + DIRECT INLINE-EDITABLE A4 SHEET */}
            <section className="min-w-0 flex flex-col gap-3">
              {/* 1. Smart Quick-Fill Sentence Bar */}
              <form
                data-tour="quick-fill"
                onSubmit={handleQuickFill}
                className="bg-white border border-slate-200 rounded-md p-2 flex items-center gap-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-center gap-1.5 pl-2 text-[#1D4ED8] shrink-0">
                  <Zap className="h-4 w-4" />
                  <span className="text-xs font-bold hidden sm:inline">
                    Quick Fill
                  </span>
                </div>
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder='Type naturally: "Bill Ali Traders 45,000 PKR for website + 15,000 PKR SEO, 8% GST, due in 7 days"'
                  className="flex-1 min-w-0 bg-transparent px-2 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 bg-[#0F172A] hover:bg-[#1D4ED8] text-white text-xs font-semibold rounded transition-colors cursor-pointer shrink-0"
                >
                  Auto-Fill
                </button>
              </form>

              {/* 2. Top Canvas Utility Bar (Mode Switcher + 12-Template Selector + Sample/Clear/Zoom) */}
              <div
                data-tour="doc-mode"
                className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-md px-3.5 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                {/* 1-Click Quotation / Invoice / Paid Receipt Mode */}
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="flex border border-slate-300 rounded overflow-hidden bg-white">
                    {(
                      [
                        { id: "quotation", label: "Quotation" },
                        { id: "invoice", label: "Invoice" },
                        { id: "receipt", label: "Paid Receipt" },
                      ] as { id: DocumentMode; label: string }[]
                    ).map((m, idx) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSwitchDocumentMode(m.id)}
                        className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          idx > 0 ? "border-l border-slate-300" : ""
                        } ${
                          currentMode === m.id
                            ? m.id === "receipt"
                              ? "bg-emerald-700 text-white"
                              : "bg-[#1D4ED8] text-white"
                            : "bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Template Switcher */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => stepTemplate(-1)}
                      title="Previous template"
                      className="p-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 rounded cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <select
                      value={customization.templateId}
                      onChange={(e) =>
                        setCustomization((prev) => ({
                          ...prev,
                          templateId: e.target.value as TemplateId,
                        }))
                      }
                      className="border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 rounded focus:border-[#1D4ED8] focus:outline-none max-w-[170px]"
                    >
                      {availableTemplates.map((t, idx) => (
                        <option key={t.id} value={t.id}>
                          {idx + 1}. {t.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => stepTemplate(1)}
                      title="Next template"
                      className="p-1.5 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 rounded cursor-pointer"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSmartRepeat}
                    title="Auto-increment invoice # and reset dates"
                    className="inline-flex items-center gap-1 border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-blue-100 rounded cursor-pointer"
                  >
                    <CopyPlus className="h-3 w-3" />
                    Next #
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setInvoiceData(
                        createDefaultInvoiceData(getTodayIso(), getDueIso(14))
                      )
                    }
                    title="Load sample invoice"
                    className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoiceData(createBlankInvoiceData())}
                    title="Clear all fields"
                    className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 rounded cursor-pointer"
                  >
                    <Eraser className="h-3 w-3" />
                    Clear
                  </button>

                  <div className="hidden sm:flex border border-slate-300 rounded overflow-hidden bg-white">
                    {(["fit", "75", "100"] as const).map((mode, idx) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setZoomMode(mode)}
                        className={`px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                          idx > 0 ? "border-l border-slate-300" : ""
                        } ${
                          zoomMode === mode
                            ? "bg-slate-900 text-white"
                            : "bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {mode === "fit" ? "Fit" : `${mode}%`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Interactive A4 Sheet Stage */}
              <div
                ref={canvasStageRef}
                className="w-full overflow-x-auto pb-8 flex justify-center"
              >
                <div
                  style={{
                    width: `${Math.round(794 * effectiveScale)}px`,
                    minHeight: `${Math.round(1123 * effectiveScale)}px`,
                  }}
                >
                  <div
                    data-tour="live-sheet"
                    className="shadow-md border border-slate-300 bg-white origin-top-left"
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
                      shareUrl={lastShareUrl}
                      editable
                      onChangeData={setInvoiceData}
                      onChangeCustomization={setCustomization}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* RIGHT RAIL: SHARE / EXPORT + PRESETS + QR + STYLE CONTROLS */}
            <aside className="space-y-4 lg:sticky lg:top-[76px]">
              {/* Export & Live Share Card */}
              <div
                data-tour="export-actions"
                className="bg-white border border-slate-200 rounded-md p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Export &amp; Share
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatMoney(
                      customization.showAmountPaid
                        ? totals.balanceDue
                        : totals.total,
                      invoiceData.currency
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void runExportPipeline("pdf")}
                  className="w-full py-2.5 px-3 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold rounded flex items-center justify-center gap-2 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {activeExport === "pdf" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>
                    {activeExport === "pdf" ? "Generating PDF..." : "Download PDF"}
                  </span>
                </button>

                {/* WhatsApp + Live Share Link */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void runExportPipeline("whatsapp")}
                    className="py-2 px-2.5 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {activeExport === "whatsapp" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MessageCircle className="h-3.5 w-3.5" />
                    )}
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void runExportPipeline("share-link")}
                    className="py-2 px-2.5 bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold rounded flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {activeExport === "share-link" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : copiedShareUrl ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Share2 className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedShareUrl ? "Copied!" : "Live Link"}</span>
                  </button>
                </div>

                {/* Word + Excel + Print */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void runExportPipeline("word")}
                    className="py-1.5 px-2 border border-slate-300 bg-white hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-slate-800 text-[11px] font-semibold rounded flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                  >
                    {activeExport === "word" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <FileText className="h-3 w-3" />
                    )}
                    <span>Word</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void runExportPipeline("excel")}
                    className="py-1.5 px-2 border border-slate-300 bg-white hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-slate-800 text-[11px] font-semibold rounded flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                  >
                    {activeExport === "excel" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-3 w-3" />
                    )}
                    <span>Excel</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void runExportPipeline("print")}
                    className="py-1.5 px-2 border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-[11px] font-semibold rounded flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                  >
                    <Printer className="h-3 w-3" />
                    <span>Print</span>
                  </button>
                </div>

                {lastShareUrl && (
                  <div className="border border-blue-200 bg-blue-50/70 p-2 rounded flex items-center justify-between gap-2">
                    <a
                      href={lastShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10.5px] font-mono text-[#1D4ED8] truncate hover:underline"
                    >
                      {lastShareUrl}
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(lastShareUrl);
                        setCopiedShareUrl(true);
                        setTimeout(() => setCopiedShareUrl(false), 1800);
                      }}
                      className="p-1 bg-white border border-blue-200 rounded text-[#1D4ED8] shrink-0 cursor-pointer"
                      title="Copy live link"
                    >
                      {copiedShareUrl ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{currentTemplate.name}</span>
                  <span className="font-semibold text-slate-700 tabular-nums">
                    {quota.isUnlimited
                      ? "Unlimited Plan"
                      : `${quota.remaining ?? 0}/${quota.limit ?? 7} left today`}
                  </span>
                </div>
              </div>

              {/* Saved Business Profile & Client Book */}
              <div
                data-tour="presets-panel"
                className="bg-white border border-slate-200 rounded-md p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-[#1D4ED8]" />
                    Saved Presets
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveBusinessProfile}
                    className="text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Save My Info
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const picked = savedClients.find(
                        (c) => c.id === e.target.value
                      );
                      if (picked) {
                        setInvoiceData((prev) => ({
                          ...prev,
                          client: { ...picked.client },
                        }));
                        setNotice({
                          type: "success",
                          text: `Loaded client "${picked.label}".`,
                        });
                      }
                      e.target.value = "";
                    }}
                    className={selectCls}
                  >
                    <option value="" disabled>
                      {savedClients.length > 0
                        ? `Load Saved Client (${savedClients.length})`
                        : "No saved clients yet"}
                    </option>
                    {savedClients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleSaveCurrentClient}
                    title="Save current client to Client Book"
                    className="p-1.5 border border-slate-300 bg-white hover:border-[#1D4ED8] hover:text-[#1D4ED8] text-slate-700 rounded shrink-0 cursor-pointer"
                  >
                    <BookmarkPlus className="h-4 w-4" />
                  </button>
                </div>

                {savedClients.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {savedClients.slice(0, 4).map((c) => (
                      <div
                        key={c.id}
                        className="inline-flex items-center gap-1 border border-slate-200 bg-slate-50 px-2 py-0.5 rounded text-[10.5px]"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setInvoiceData((prev) => ({
                              ...prev,
                              client: { ...c.client },
                            }))
                          }
                          className="font-medium text-slate-700 hover:text-[#1D4ED8] cursor-pointer max-w-[100px] truncate"
                        >
                          {c.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSavedClients(deleteSavedClient(c.id))}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Remove saved client"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Document, Currency & QR Code Card */}
              <div className="bg-white border border-slate-200 rounded-md p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Currency &amp; QR Code
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("templates")}
                    className="text-[11px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    All {availableTemplates.length} Templates
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Currency
                  </label>
                  <select
                    value={invoiceData.currency}
                    onChange={(e) =>
                      setInvoiceData((p) => ({
                        ...p,
                        currency: e.target.value as CurrencyCode,
                      }))
                    }
                    className={selectCls}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) — {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-1 border-t border-slate-100 space-y-2">
                  <label className="flex items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer">
                    <span className="flex items-center gap-1.5">
                      <QrCode className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      Embed Invoice QR Code
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(customization.showQrCode)}
                      onChange={(e) =>
                        setCustomization((p) => ({
                          ...p,
                          showQrCode: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 accent-[#1D4ED8]"
                    />
                  </label>
                  {customization.showQrCode && (
                    <input
                      type="text"
                      value={invoiceData.qrValue || ""}
                      onChange={(e) =>
                        setInvoiceData((p) => ({ ...p, qrValue: e.target.value }))
                      }
                      placeholder="Optional Pay Link / RAAST / PayPal URL"
                      className={selectCls}
                    />
                  )}
                </div>
              </div>

              {/* Customize Appearance & Watermark Card */}
              <div className="bg-white border border-slate-200 rounded-md p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
                <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Style &amp; Watermark
                  </span>
                </div>

                {/* Accent Swatches */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    Accent Color
                  </label>
                  <div className="grid grid-cols-8 gap-1.5 mb-2">
                    {ACCENT_PRESETS.map((swatch) => {
                      const active =
                        customization.accentColor.toLowerCase() ===
                        swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.name}
                          onClick={() =>
                            setCustomization((p) => ({
                              ...p,
                              accentColor: swatch.hex,
                            }))
                          }
                          className={`h-6 w-full rounded-[3px] border cursor-pointer ${
                            active
                              ? "ring-2 ring-slate-900 ring-offset-1 border-white"
                              : "border-black/15"
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customization.accentColor}
                      onChange={(e) =>
                        setCustomization((p) => ({
                          ...p,
                          accentColor: e.target.value,
                        }))
                      }
                      className="h-7 w-9 border border-slate-300 bg-white p-0.5 rounded cursor-pointer"
                    />
                    <input
                      type="text"
                      value={customization.accentColor}
                      onChange={(e) =>
                        setCustomization((p) => ({
                          ...p,
                          accentColor: e.target.value,
                        }))
                      }
                      className={`${selectCls} font-mono uppercase`}
                    />
                  </div>
                </div>

                {/* Font & Density */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Font
                    </label>
                    <div className="grid grid-cols-3 border border-slate-300 rounded overflow-hidden">
                      {(["sans", "serif", "mono"] as FontChoice[]).map(
                        (f, i) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() =>
                              setCustomization((p) => ({ ...p, fontFamily: f }))
                            }
                            className={`py-1 text-[10.5px] font-semibold capitalize cursor-pointer ${
                              i > 0 ? "border-l border-slate-300" : ""
                            } ${
                              customization.fontFamily === f
                                ? "bg-[#1D4ED8] text-white"
                                : "bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {f}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Spacing
                    </label>
                    <div className="grid grid-cols-3 border border-slate-300 rounded overflow-hidden">
                      {(
                        [
                          ["compact", "Tight"],
                          ["standard", "Std"],
                          ["spacious", "Airy"],
                        ] as [DensityChoice, string][]
                      ).map(([d, lbl], i) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setCustomization((p) => ({ ...p, density: d }))
                          }
                          className={`py-1 text-[10.5px] font-semibold cursor-pointer ${
                            i > 0 ? "border-l border-slate-300" : ""
                          } ${
                            customization.density === d
                              ? "bg-[#1D4ED8] text-white"
                              : "bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Remove Watermark Control */}
                <div className="border border-slate-200 bg-slate-50 p-3 rounded flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <span>Remove Watermark</span>
                      {!isPaidSubscriber ? (
                        <Lock className="h-3 w-3 text-[#1D4ED8]" />
                      ) : (
                        <Check className="h-3 w-3 text-emerald-700" />
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                      {isPaidSubscriber
                        ? "Unlocked on your plan"
                        : "Requires Basic, Pro, or Premium"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPaidSubscriber) {
                        openPlansModal("watermark");
                        return;
                      }
                      setCustomization((p) => ({
                        ...p,
                        removeWatermark: !p.removeWatermark,
                      }));
                    }}
                    className={`shrink-0 px-2.5 py-1.5 text-[11px] font-semibold rounded border cursor-pointer ${
                      isPaidSubscriber && customization.removeWatermark
                        ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                        : isPaidSubscriber
                        ? "bg-white text-slate-800 border-slate-300 hover:bg-slate-100"
                        : "bg-slate-900 text-white border-slate-900 hover:bg-[#1D4ED8] hover:border-[#1D4ED8]"
                    }`}
                  >
                    {isPaidSubscriber
                      ? customization.removeWatermark
                        ? "Removed"
                        : "Remove"
                      : "Upgrade"}
                  </button>
                </div>

                {/* Quick Field Visibility */}
                <div className="pt-1 border-t border-slate-100">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Visible Sections
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ["showLogo", "Logo"],
                        ["showPoNumber", "PO Number"],
                        ["showItemDetails", "Item Details"],
                        ["showTax", "Tax / GST"],
                        ["showDiscount", "Discount"],
                        ["showShipping", "Shipping"],
                        ["showAmountPaid", "Amount Paid"],
                        ["showPaymentDetails", "Payment Info"],
                        ["showNotes", "Notes"],
                        ["showTerms", "Terms"],
                        ["showSignature", "Signature"],
                      ] as [keyof InvoiceCustomization, string][]
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer py-0.5"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(customization[key])}
                          onChange={(e) =>
                            setCustomization((p) => ({
                              ...p,
                              [key]: e.target.checked,
                            }))
                          }
                          className="h-3.5 w-3.5 accent-[#1D4ED8]"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* Off-screen Full-Scale Read-Only Sheet for Crisp PDF Export & Print */}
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
          customization={exportOverride ?? customization}
          canRemoveWatermark={isPaidSubscriber}
          shareUrl={lastShareUrl}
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
      <OnboardingTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
};
