"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  Check,
  CheckSquare,
  ClipboardCopy,
  Columns3,
  CreditCard,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  Lock,
  LogOut,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Upload,
  User,
} from "lucide-react";
import {
  buildAuditReportText,
  buildDefaultColumnRules,
  cleanCsvDataset,
  ColumnFormatter,
  ColumnTextCase,
  ColumnValidator,
  CsvColumnRule,
  CsvDelimiter,
  CsvGlobalRules,
  DEFAULT_GLOBAL_RULES,
  exportCleanedToExcel,
  HeaderCaseMode,
  parseCsvText,
  SAMPLE_MESSY_CSV,
  serializeToCsv,
  serializeToJson,
  triggerBlobDownload,
} from "@/lib/csv-cleaner";
import { getPlanDisplayName, isPaidPlan } from "@/lib/plans";
import { SystemSettings } from "@/types/admin";
import { UserProfile } from "@/types/invoice";
import {
  PlansAndAuthModal,
  PlansModalReason,
} from "@/components/PlansAndAuthModal";

const DEFAULT_PUBLIC_SETTINGS: SystemSettings = {
  freeDailyLimit: 7,
  plans: {
    basic: { pricePkr: 200, dailyLimit: 15 },
    pro: { pricePkr: 399, dailyLimit: 25 },
    premium: { pricePkr: 999, dailyLimit: null },
  },
  disabledTemplates: [],
  updatedAt: "2026-01-01T00:00:00.000Z",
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
        "Send the exact plan amount via JazzCash and submit your Transaction ID below.",
    },
  ],
};

type ControlTab = "global" | "columns" | "replace";
type RowFilter = "all" | "modified" | "errors";

const PAGE_SIZE = 50;

export function CsvCleanerWorkspace() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [publicSettings, setPublicSettings] = useState<SystemSettings>(
    DEFAULT_PUBLIC_SETTINGS
  );
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [plansModalReason, setPlansModalReason] =
    useState<PlansModalReason>("csv-cleaner");

  // CSV ingestion state
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState("");
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteDraft, setPasteDraft] = useState("");
  const [delimiterMode, setDelimiterMode] = useState<"auto" | CsvDelimiter>(
    "auto"
  );
  const [hasHeader, setHasHeader] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rules & edits
  const [globalRules, setGlobalRules] =
    useState<CsvGlobalRules>(DEFAULT_GLOBAL_RULES);
  const [columnRules, setColumnRules] = useState<CsvColumnRule[]>([]);
  const [cellOverrides, setCellOverrides] = useState<Record<string, string>>(
    {}
  );
  const [editingCell, setEditingCell] = useState<{
    sourceRowIndex: number;
    sourceColIndex: number;
    value: string;
  } | null>(null);

  // UI controls
  const [controlTab, setControlTab] = useState<ControlTab>("global");
  const [rowFilter, setRowFilter] = useState<RowFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [exportDelimiter, setExportDelimiter] = useState<CsvDelimiter>(",");
  const [exportingExcel, setExportingExcel] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isPaidSubscriber = Boolean(user && isPaidPlan(user.plan));
  const isCsvCleanerFreeForNow = true;
  const canAccessCleaner = isCsvCleanerFreeForNow || isPaidSubscriber;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [meRes, settingsRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/settings/public", { cache: "no-store" }),
        ]);

        if (!cancelled && meRes.ok) {
          const meData = await meRes.json();
          setUser(meData.user ?? null);
        }
        if (!cancelled && settingsRes.ok) {
          const sData = await settingsRes.json();
          setPublicSettings((prev) => ({
            ...prev,
            freeDailyLimit:
              typeof sData.freeDailyLimit === "number"
                ? sData.freeDailyLimit
                : prev.freeDailyLimit,
            plans: sData.plans ?? prev.plans,
            disabledTemplates: Array.isArray(sData.disabledTemplates)
              ? sData.disabledTemplates
              : prev.disabledTemplates,
            paymentAccounts:
              Array.isArray(sData.paymentAccounts) &&
              sData.paymentAccounts.length > 0
                ? sData.paymentAccounts
                : prev.paymentAccounts,
          }));
        }
      } catch {
        // Keep defaults
      } finally {
        if (!cancelled) setAuthLoaded(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const parsedDataset = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseCsvText(
      rawText,
      delimiterMode === "auto" ? undefined : delimiterMode,
      hasHeader
    );
  }, [rawText, delimiterMode, hasHeader]);

  const loadNewRawCsv = (
    text: string,
    name: string,
    nextDelimiter: "auto" | CsvDelimiter = "auto",
    nextHasHeader = true
  ) => {
    const parsed = parseCsvText(
      text,
      nextDelimiter === "auto" ? undefined : nextDelimiter,
      nextHasHeader
    );
    setRawText(text);
    setFileName(name);
    setDelimiterMode(nextDelimiter);
    setHasHeader(nextHasHeader);
    setColumnRules(buildDefaultColumnRules(parsed.headers));
    setGlobalRules(DEFAULT_GLOBAL_RULES);
    setCellOverrides({});
    setEditingCell(null);
    setRowFilter("all");
    setSearchQuery("");
    setPage(1);
    setPasteMode(false);
    setNotice({
      type: "success",
      text: `Loaded ${parsed.rows.length} rows and ${parsed.headers.length} columns locally in your browser.`,
    });
  };

  const handleDelimiterOrHeaderChange = (
    nextDelimiter: "auto" | CsvDelimiter,
    nextHasHeader: boolean
  ) => {
    setDelimiterMode(nextDelimiter);
    setHasHeader(nextHasHeader);
    if (rawText.trim()) {
      const parsed = parseCsvText(
        rawText,
        nextDelimiter === "auto" ? undefined : nextDelimiter,
        nextHasHeader
      );
      setColumnRules(buildDefaultColumnRules(parsed.headers));
      setCellOverrides({});
      setPage(1);
    }
  };

  const handleFilePicked = (file: File | null | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      if (!content.trim()) {
        setNotice({ type: "error", text: "The selected file is empty." });
        return;
      }
      loadNewRawCsv(content, file.name);
    };
    reader.onerror = () => {
      setNotice({ type: "error", text: "Could not read the selected file." });
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFilePicked(file);
  };

  const cleanedResult = useMemo(() => {
    if (!parsedDataset) return null;
    const effectiveCols =
      columnRules.length === parsedDataset.headers.length
        ? columnRules
        : buildDefaultColumnRules(parsedDataset.headers);
    return cleanCsvDataset(
      parsedDataset,
      globalRules,
      effectiveCols,
      cellOverrides
    );
  }, [parsedDataset, globalRules, columnRules, cellOverrides]);

  const filteredRows = useMemo(() => {
    if (!cleanedResult) return [];
    let list = cleanedResult.rows;

    if (rowFilter === "modified") {
      list = list.filter((r) => r.changedCols.length > 0);
    } else if (rowFilter === "errors") {
      list = list.filter((r) => Object.keys(r.errorCols).length > 0);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((r) =>
        r.cells.some((cell) => cell.toLowerCase().includes(q))
      );
    }
    return list;
  }, [cleanedResult, rowFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRows.slice(start, start + PAGE_SIZE);
  }, [filteredRows, safePage]);

  const baseFileName = useMemo(() => {
    if (!fileName) return "invoicedesk-data";
    return fileName.replace(/\.(csv|tsv|txt)$/i, "") || "invoicedesk-data";
  }, [fileName]);

  const handleDownloadCsv = () => {
    if (!cleanedResult) return;
    const csv = serializeToCsv(
      cleanedResult.headers,
      cleanedResult.rows,
      exportDelimiter
    );
    const ext = exportDelimiter === "\t" ? "tsv" : "csv";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    triggerBlobDownload(blob, `${baseFileName}-cleaned.${ext}`);
    setNotice({
      type: "success",
      text: `Downloaded ${cleanedResult.rows.length} cleaned rows as .${ext}.`,
    });
  };

  const handleDownloadExcel = async () => {
    if (!cleanedResult) return;
    setExportingExcel(true);
    try {
      await exportCleanedToExcel(
        cleanedResult.headers,
        cleanedResult.rows,
        baseFileName
      );
      setNotice({
        type: "success",
        text: `Downloaded ${cleanedResult.rows.length} cleaned rows as Excel (.xlsx).`,
      });
    } catch {
      setNotice({
        type: "error",
        text: "Could not export Excel file. Please try again.",
      });
    } finally {
      setExportingExcel(false);
    }
  };

  const handleDownloadJson = () => {
    if (!cleanedResult) return;
    const json = serializeToJson(cleanedResult.headers, cleanedResult.rows);
    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    triggerBlobDownload(blob, `${baseFileName}-cleaned.json`);
    setNotice({
      type: "success",
      text: `Downloaded ${cleanedResult.rows.length} cleaned rows as JSON.`,
    });
  };

  const handleCopyTsv = async () => {
    if (!cleanedResult) return;
    const tsv = serializeToCsv(
      cleanedResult.headers,
      cleanedResult.rows,
      "\t"
    );
    try {
      await navigator.clipboard.writeText(tsv);
      setNotice({
        type: "success",
        text: "Copied cleaned table to clipboard — paste directly into Excel or Google Sheets.",
      });
    } catch {
      setNotice({
        type: "error",
        text: "Clipboard access was blocked by your browser.",
      });
    }
  };

  const handleDownloadAuditReport = () => {
    if (!cleanedResult) return;
    const text = buildAuditReportText(
      fileName,
      cleanedResult.stats,
      globalRules
    );
    const blob = new Blob([text], { type: "text/plain;charset=utf-8;" });
    triggerBlobDownload(blob, `${baseFileName}-audit-report.txt`);
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setNotice({ type: "success", text: "Signed out." });
    }
  };

  const openPlansModal = (reason: PlansModalReason) => {
    setPlansModalReason(reason);
    setPlansModalOpen(true);
  };

  const updateColumnRule = (
    sourceIndex: number,
    patch: Partial<CsvColumnRule>
  ) => {
    setColumnRules((prev) =>
      prev.map((col) =>
        col.sourceIndex === sourceIndex ? { ...col, ...patch } : col
      )
    );
  };

  const commitInlineEdit = () => {
    if (!editingCell) return;
    const key = `${editingCell.sourceRowIndex}:${editingCell.sourceColIndex}`;
    setCellOverrides((prev) => ({
      ...prev,
      [key]: editingCell.value,
    }));
    setEditingCell(null);
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827] flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2 text-slate-900 font-bold text-sm sm:text-base shrink-0"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded bg-[#1D4ED8] text-white text-xs font-bold">
                ID
              </span>
              <span>InvoiceDesk</span>
            </Link>

            <div className="h-5 w-px bg-slate-200 hidden sm:block" />

            <div className="flex items-center gap-2 min-w-0">
              <Table2 className="h-4 w-4 text-[#1D4ED8] shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                CSV Cleaner Studio
              </span>
              <span className="hidden md:inline-block text-[11px] font-semibold uppercase tracking-wider bg-blue-50 text-[#1D4ED8] border border-blue-200 px-2 py-0.5 rounded">
                Free Tool
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/profit-calculator"
              className="hidden sm:inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-semibold rounded transition-colors"
            >
              <Calculator className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>Profit Calc</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-semibold rounded transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Invoice Generator</span>
              <span className="sm:hidden">Invoices</span>
            </Link>

            {user ? (
              <div className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-1.5 rounded">
                <User className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span className="text-xs font-semibold text-slate-900 max-w-[100px] truncate">
                  {user.name}
                </span>
                <span className="text-[10px] font-bold uppercase bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                  {getPlanDisplayName(user.plan)}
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
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded transition-colors cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}

            {!isPaidSubscriber && (
              <button
                type="button"
                onClick={() => openPlansModal("csv-cleaner")}
                className="inline-flex items-center gap-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Upgrade</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`border-b px-4 sm:px-6 py-2.5 text-xs font-medium flex items-center justify-between ${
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

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {!canAccessCleaner && !authLoaded ? (
          <div className="bg-white border border-slate-200 rounded-md p-12 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#1D4ED8] mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Checking your subscription status...
            </p>
          </div>
        ) : !canAccessCleaner ? (
          /* Subscriber-Only Lock Screen */
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-md p-6 sm:p-10">
              <div className="max-w-3xl">
                <div className="inline-flex items-center gap-2 bg-slate-900 text-white text-xs font-semibold px-3 py-1 rounded mb-4">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Included with Basic, Pro &amp; Premium Plans</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  Clean Messy CSV &amp; Spreadsheet Files in Seconds — Right in
                  Your Browser
                </h1>
                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                  <strong>InvoiceDesk CSV Cleaner Studio</strong> is an
                  exclusive post-purchase tool built for paid subscribers.
                  Remove duplicate rows, strip whitespace &amp; invisible BOM
                  characters, standardize dates &amp; currency numbers, validate
                  emails/phones, inspect live before/after diffs, and export to
                  clean CSV, Excel (.xlsx), or JSON—with{" "}
                  <strong>100% local browser privacy</strong>.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openPlansModal("csv-cleaner")}
                    className="inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold px-5 py-2.5 rounded-md transition-colors cursor-pointer"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>
                      Unlock CSV Cleaner (From{" "}
                      {publicSettings.plans.basic.pricePkr} PKR/mo)
                    </span>
                  </button>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => openPlansModal("login")}
                      className="inline-flex items-center gap-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold px-4 py-2.5 rounded-md transition-colors cursor-pointer"
                    >
                      <User className="h-4 w-4" />
                      <span>Already Purchased? Sign In</span>
                    </button>
                  )}
                </div>

                {user?.pendingPlan && (
                  <div className="mt-4 bg-amber-50 border border-amber-200 rounded-md p-3 text-xs text-amber-900">
                    Your <strong>{getPlanDisplayName(user.pendingPlan)}</strong>{" "}
                    subscription request is currently pending admin approval.
                    CSV Cleaner Studio will unlock automatically as soon as it
                    is activated.
                  </div>
                )}
              </div>
            </div>

            {/* Feature Preview Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  icon: Sparkles,
                  title: "Smart Deduplication (All or By Key Column)",
                  desc: "Drop exact duplicate rows or deduplicate by Email, Phone, or Invoice ID—choose whether to keep the first or last occurrence.",
                },
                {
                  icon: SlidersHorizontal,
                  title: "Whitespace, BOM & Null Hygiene",
                  desc: "Trim leading/trailing spaces, collapse double spaces, remove invisible UTF-8 BOM/control characters, drop empty rows/columns, and standardize N/A or NULL placeholders.",
                },
                {
                  icon: Columns3,
                  title: "Per-Column Formatters & Validators",
                  desc: "Rename or drop columns, strip currency symbols from numbers, normalize mixed dates to YYYY-MM-DD, format emails & phones, and flag invalid cells inline.",
                },
                {
                  icon: Filter,
                  title: "Live Before/After Diff & Inline Editing",
                  desc: "Filter to Modified Only or Errors Only, hover any cleaned cell to inspect its original raw value, and click any cell to make instant manual fixes.",
                },
                {
                  icon: Download,
                  title: "Multi-Format Export & Audit Report",
                  desc: "Export cleaned datasets as CSV (comma, semicolon, or tab), styled Excel (.xlsx), JSON, clipboard TSV, plus a full Audit Report summarizing every fix.",
                },
                {
                  icon: ShieldCheck,
                  title: "100% Local Browser Privacy",
                  desc: "Your financial exports and client lists are parsed and cleaned entirely inside your browser tab—never uploaded to external servers.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="bg-white border border-slate-200 rounded-md p-5"
                  >
                    <div className="w-8 h-8 rounded bg-blue-50 text-[#1D4ED8] flex items-center justify-center mb-3">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : !parsedDataset ? (
          /* Unlocked: Ingestion Screen */
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  CSV Cleaner Studio
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Upload or paste a messy CSV/TSV file to deduplicate,
                  standardize, validate, and export clean data.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded text-xs font-semibold">
                <ShieldCheck className="h-4 w-4" />
                <span>100% Local Browser Processing — Files Stay Private</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-md p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="inline-flex border border-slate-200 rounded overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPasteMode(false)}
                    className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      !pasteMode
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Upload CSV / TSV File
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasteMode(true)}
                    className={`px-3.5 py-1.5 text-xs font-semibold cursor-pointer border-l border-slate-200 ${
                      pasteMode
                        ? "bg-[#1D4ED8] text-white"
                        : "bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Paste Raw CSV Text
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    loadNewRawCsv(SAMPLE_MESSY_CSV, "sample-messy-clients.csv")
                  }
                  className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>Load Messy Sample CSV</span>
                </button>
              </div>

              {!pasteMode ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-md p-12 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? "border-[#1D4ED8] bg-blue-50/60"
                      : "border-slate-300 hover:border-[#1D4ED8] bg-slate-50/50"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
                    className="hidden"
                    onChange={(e) => handleFilePicked(e.target.files?.[0])}
                  />
                  <Upload className="h-8 w-8 text-[#1D4ED8] mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-900">
                    Drag &amp; drop your CSV or TSV file here, or click to browse
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Auto-detects comma, semicolon, tab, or pipe delimiters ·
                    Handles UTF-8 BOM and quoted line breaks
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={10}
                    value={pasteDraft}
                    onChange={(e) => setPasteDraft(e.target.value)}
                    placeholder="Paste raw CSV or tab-separated spreadsheet data here..."
                    className="w-full border border-slate-300 rounded-md p-3 font-mono text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!pasteDraft.trim()) {
                        setNotice({
                          type: "error",
                          text: "Paste some CSV data first.",
                        });
                        return;
                      }
                      loadNewRawCsv(pasteDraft, "pasted-data.csv");
                    }}
                    className="inline-flex items-center gap-2 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-4 py-2 rounded-md text-xs font-semibold cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    <span>Parse &amp; Open in Cleaner</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Unlocked: Active Cleaning Workspace */
          <div className="space-y-4">
            {/* Top File & Audit Summary Bar */}
            <div className="bg-white border border-slate-200 rounded-md p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-2.5">
                  <FileSpreadsheet className="h-4 w-4 text-[#1D4ED8]" />
                  <span className="text-sm font-bold text-slate-900">
                    {fileName || "Loaded CSV"}
                  </span>
                  <span className="text-xs text-slate-500 border border-slate-200 bg-slate-50 px-2 py-0.5 rounded">
                    Delimiter:{" "}
                    {parsedDataset.detectedDelimiter === "\t"
                      ? "TAB"
                      : parsedDataset.detectedDelimiter}
                  </span>
                  {parsedDataset.hadBom && (
                    <span className="text-xs text-amber-800 border border-amber-200 bg-amber-50 px-2 py-0.5 rounded">
                      UTF-8 BOM Stripped
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setGlobalRules(DEFAULT_GLOBAL_RULES);
                      setColumnRules(
                        buildDefaultColumnRules(parsedDataset.headers)
                      );
                      setCellOverrides({});
                      setNotice({
                        type: "success",
                        text: "Reset all cleaning rules and manual edits.",
                      });
                    }}
                    className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Rules</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRawText("");
                      setFileName("");
                      setCellOverrides({});
                    }}
                    className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Load Another File</span>
                  </button>
                </div>
              </div>

              {/* 5-Tile Health Audit KPI Strip */}
              {cleanedResult && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-3">
                  <div className="border border-slate-200 bg-slate-50 rounded p-2.5">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">
                      Rows (Raw → Clean)
                    </div>
                    <div className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                      {cleanedResult.stats.originalRowCount} →{" "}
                      <span className="text-[#1D4ED8]">
                        {cleanedResult.stats.cleanedRowCount}
                      </span>
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-slate-50 rounded p-2.5">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">
                      Duplicates Removed
                    </div>
                    <div className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                      {cleanedResult.stats.duplicatesRemoved}
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-slate-50 rounded p-2.5">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">
                      Cells Cleaned
                    </div>
                    <div className="mt-1 text-base font-bold text-emerald-700 tabular-nums">
                      {cleanedResult.stats.totalCellsModified}
                    </div>
                  </div>
                  <div className="border border-slate-200 bg-slate-50 rounded p-2.5">
                    <div className="text-[11px] font-semibold uppercase text-slate-500">
                      Empty Rows / Cols
                    </div>
                    <div className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                      {cleanedResult.stats.emptyRowsRemoved} /{" "}
                      {cleanedResult.stats.emptyColsRemoved}
                    </div>
                  </div>
                  <div
                    className={`border rounded p-2.5 ${
                      cleanedResult.stats.validationErrorCount > 0
                        ? "border-red-200 bg-red-50"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <div className="text-[11px] font-semibold uppercase text-slate-500">
                      Validation Issues
                    </div>
                    <div
                      className={`mt-1 text-base font-bold tabular-nums ${
                        cleanedResult.stats.validationErrorCount > 0
                          ? "text-red-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {cleanedResult.stats.validationErrorCount}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Main 2-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Rules Sidebar */}
              <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-md overflow-hidden">
                <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold">
                  {(
                    [
                      ["global", "Global Rules"],
                      ["columns", "Columns"],
                      ["replace", "Find/Replace"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setControlTab(id)}
                      className={`py-2.5 px-2 text-center border-b-2 transition-colors cursor-pointer ${
                        controlTab === id
                          ? "border-[#1D4ED8] bg-white text-[#1D4ED8]"
                          : "border-transparent text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="p-4 space-y-4 max-h-[680px] overflow-y-auto">
                  {controlTab === "global" && (
                    <>
                      {/* Parser Settings */}
                      <div className="space-y-2 pb-3 border-b border-slate-200">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Parsing
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-xs text-slate-700">
                            <span className="block mb-1 font-medium">
                              Delimiter
                            </span>
                            <select
                              value={delimiterMode}
                              onChange={(e) =>
                                handleDelimiterOrHeaderChange(
                                  e.target.value as "auto" | CsvDelimiter,
                                  hasHeader
                                )
                              }
                              className="w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white"
                            >
                              <option value="auto">Auto-detect</option>
                              <option value=",">Comma (,)</option>
                              <option value=";">Semicolon (;)</option>
                              <option value={"\t"}>Tab (TSV)</option>
                              <option value="|">Pipe (|)</option>
                            </select>
                          </label>
                          <label className="text-xs text-slate-700">
                            <span className="block mb-1 font-medium">
                              Header Case
                            </span>
                            <select
                              value={globalRules.headerCase}
                              onChange={(e) =>
                                setGlobalRules((p) => ({
                                  ...p,
                                  headerCase: e.target.value as HeaderCaseMode,
                                }))
                              }
                              className="w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white"
                            >
                              <option value="keep">Keep Original</option>
                              <option value="title">Title Case</option>
                              <option value="snake">snake_case</option>
                              <option value="lower">lowercase</option>
                              <option value="upper">UPPERCASE</option>
                            </select>
                          </label>
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={hasHeader}
                            onChange={(e) =>
                              handleDelimiterOrHeaderChange(
                                delimiterMode,
                                e.target.checked
                              )
                            }
                            className="h-3.5 w-3.5 accent-[#1D4ED8]"
                          />
                          <span>First row contains column headers</span>
                        </label>
                      </div>

                      {/* Whitespace & Structural Hygiene */}
                      <div className="space-y-2 pb-3 border-b border-slate-200">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Hygiene &amp; Structure
                        </div>
                        {(
                          [
                            ["trimWhitespace", "Trim leading & trailing spaces"],
                            ["collapseSpaces", "Collapse multiple spaces to one"],
                            [
                              "stripInvisibleChars",
                              "Strip invisible & control characters",
                            ],
                            ["removeEmptyRows", "Remove completely empty rows"],
                            [
                              "removeEmptyColumns",
                              "Remove completely empty columns",
                            ],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={globalRules[key]}
                              onChange={(e) =>
                                setGlobalRules((p) => ({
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

                      {/* Deduplication */}
                      <div className="space-y-2 pb-3 border-b border-slate-200">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Deduplication
                        </div>
                        <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={globalRules.deduplicate}
                            onChange={(e) =>
                              setGlobalRules((p) => ({
                                ...p,
                                deduplicate: e.target.checked,
                              }))
                            }
                            className="h-3.5 w-3.5 accent-[#1D4ED8]"
                          />
                          <span>Remove duplicate rows</span>
                        </label>
                        {globalRules.deduplicate && (
                          <div className="space-y-2 pl-5 pt-1">
                            <label className="block text-xs text-slate-600">
                              <span className="block mb-1">Match by</span>
                              <select
                                value={String(globalRules.dedupeColumn)}
                                onChange={(e) =>
                                  setGlobalRules((p) => ({
                                    ...p,
                                    dedupeColumn:
                                      e.target.value === "__all__"
                                        ? "__all__"
                                        : Number(e.target.value),
                                  }))
                                }
                                className="w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white"
                              >
                                <option value="__all__">
                                  All Columns (Exact Row)
                                </option>
                                {columnRules.map((col) => (
                                  <option
                                    key={col.sourceIndex}
                                    value={col.sourceIndex}
                                  >
                                    Key: {col.outputName}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setGlobalRules((p) => ({
                                    ...p,
                                    dedupeKeep: "first",
                                  }))
                                }
                                className={`py-1 px-2 text-xs font-semibold rounded border cursor-pointer ${
                                  globalRules.dedupeKeep === "first"
                                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                                    : "bg-white text-slate-700 border-slate-300"
                                }`}
                              >
                                Keep First
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setGlobalRules((p) => ({
                                    ...p,
                                    dedupeKeep: "last",
                                  }))
                                }
                                className={`py-1 px-2 text-xs font-semibold rounded border cursor-pointer ${
                                  globalRules.dedupeKeep === "last"
                                    ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                                    : "bg-white text-slate-700 border-slate-300"
                                }`}
                              >
                                Keep Last
                              </button>
                            </div>
                            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={globalRules.dedupeCaseInsensitive}
                                onChange={(e) =>
                                  setGlobalRules((p) => ({
                                    ...p,
                                    dedupeCaseInsensitive: e.target.checked,
                                  }))
                                }
                                className="h-3.5 w-3.5 accent-[#1D4ED8]"
                              />
                              <span>Ignore uppercase/lowercase</span>
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Missing / Null Standardization */}
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Missing Values
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={globalRules.standardizeNulls}
                            onChange={(e) =>
                              setGlobalRules((p) => ({
                                ...p,
                                standardizeNulls: e.target.checked,
                              }))
                            }
                            className="h-3.5 w-3.5 accent-[#1D4ED8]"
                          />
                          <span>
                            Normalize N/A, NULL, None, &quot;-&quot;
                          </span>
                        </label>
                        {globalRules.standardizeNulls && (
                          <label className="block text-xs text-slate-600 pl-5">
                            <span className="block mb-1">Replace with</span>
                            <input
                              type="text"
                              value={globalRules.nullReplacement}
                              onChange={(e) =>
                                setGlobalRules((p) => ({
                                  ...p,
                                  nullReplacement: e.target.value,
                                }))
                              }
                              placeholder="(leave blank for empty cell)"
                              className="w-full border border-slate-300 rounded px-2 py-1.5 text-xs bg-white"
                            />
                          </label>
                        )}
                      </div>
                    </>
                  )}

                  {controlTab === "columns" && (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-500">
                        Toggle columns on/off, rename headers, apply smart
                        formatters, or set validation rules per column.
                      </p>
                      {columnRules.map((col) => (
                        <div
                          key={col.sourceIndex}
                          className={`border rounded p-2.5 space-y-2 ${
                            col.included
                              ? "border-slate-200 bg-white"
                              : "border-slate-200 bg-slate-50 opacity-60"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={col.included}
                              onChange={(e) =>
                                updateColumnRule(col.sourceIndex, {
                                  included: e.target.checked,
                                })
                              }
                              className="h-3.5 w-3.5 accent-[#1D4ED8]"
                            />
                            <input
                              type="text"
                              value={col.outputName}
                              onChange={(e) =>
                                updateColumnRule(col.sourceIndex, {
                                  outputName: e.target.value,
                                })
                              }
                              className="flex-1 min-w-0 border border-slate-200 rounded px-2 py-1 text-xs font-semibold text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                            />
                          </div>
                          {col.included && (
                            <div className="grid grid-cols-3 gap-1.5">
                              <select
                                title="Text Case"
                                value={col.textCase}
                                onChange={(e) =>
                                  updateColumnRule(col.sourceIndex, {
                                    textCase: e.target.value as ColumnTextCase,
                                  })
                                }
                                className="border border-slate-200 rounded px-1.5 py-1 text-[11px] bg-white"
                              >
                                <option value="keep">Case: Keep</option>
                                <option value="title">Title Case</option>
                                <option value="lower">lowercase</option>
                                <option value="upper">UPPER</option>
                              </select>
                              <select
                                title="Smart Formatter"
                                value={col.formatter}
                                onChange={(e) =>
                                  updateColumnRule(col.sourceIndex, {
                                    formatter: e.target
                                      .value as ColumnFormatter,
                                  })
                                }
                                className="border border-slate-200 rounded px-1.5 py-1 text-[11px] bg-white"
                              >
                                <option value="none">Fmt: None</option>
                                <option value="number">Clean Number</option>
                                <option value="date-iso">ISO Date</option>
                                <option value="email">Email</option>
                                <option value="phone">Phone Digits</option>
                              </select>
                              <select
                                title="Validator"
                                value={col.validator}
                                onChange={(e) =>
                                  updateColumnRule(col.sourceIndex, {
                                    validator: e.target
                                      .value as ColumnValidator,
                                  })
                                }
                                className="border border-slate-200 rounded px-1.5 py-1 text-[11px] bg-white"
                              >
                                <option value="none">Check: Off</option>
                                <option value="required">Required</option>
                                <option value="email">Valid Email</option>
                                <option value="number">Numeric</option>
                                <option value="phone">Phone</option>
                                <option value="url">URL</option>
                              </select>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {controlTab === "replace" && (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-500">
                        Bulk find and replace text across all columns or a
                        single target column.
                      </p>
                      <label className="block text-xs text-slate-700">
                        <span className="block mb-1 font-medium">Find</span>
                        <input
                          type="text"
                          value={globalRules.findText}
                          onChange={(e) =>
                            setGlobalRules((p) => ({
                              ...p,
                              findText: e.target.value,
                            }))
                          }
                          placeholder="e.g. PKR"
                          className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="block text-xs text-slate-700">
                        <span className="block mb-1 font-medium">
                          Replace with
                        </span>
                        <input
                          type="text"
                          value={globalRules.replaceText}
                          onChange={(e) =>
                            setGlobalRules((p) => ({
                              ...p,
                              replaceText: e.target.value,
                            }))
                          }
                          placeholder="e.g. Rs"
                          className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="block text-xs text-slate-700">
                        <span className="block mb-1 font-medium">Scope</span>
                        <select
                          value={String(globalRules.findColumn)}
                          onChange={(e) =>
                            setGlobalRules((p) => ({
                              ...p,
                              findColumn:
                                e.target.value === "__all__"
                                  ? "__all__"
                                  : Number(e.target.value),
                            }))
                          }
                          className="w-full border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white"
                        >
                          <option value="__all__">All Columns</option>
                          {columnRules.map((col) => (
                            <option
                              key={col.sourceIndex}
                              value={col.sourceIndex}
                            >
                              {col.outputName}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={globalRules.findCaseSensitive}
                          onChange={(e) =>
                            setGlobalRules((p) => ({
                              ...p,
                              findCaseSensitive: e.target.checked,
                            }))
                          }
                          className="h-3.5 w-3.5 accent-[#1D4ED8]"
                        />
                        <span>Case-sensitive match</span>
                      </label>
                      {globalRules.findText && (
                        <button
                          type="button"
                          onClick={() =>
                            setGlobalRules((p) => ({
                              ...p,
                              findText: "",
                              replaceText: "",
                            }))
                          }
                          className="w-full border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 py-1.5 rounded text-xs font-semibold cursor-pointer"
                        >
                          Clear Find &amp; Replace
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </aside>

              {/* Right Live Preview & Export Panel */}
              <section className="lg:col-span-8 xl:col-span-9 bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
                {/* Export Toolbar */}
                <div className="p-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Export delimiter"
                      value={exportDelimiter}
                      onChange={(e) =>
                        setExportDelimiter(e.target.value as CsvDelimiter)
                      }
                      className="border border-slate-300 bg-white rounded px-2 py-1.5 text-xs font-medium text-slate-700"
                    >
                      <option value=",">CSV (,)</option>
                      <option value=";">CSV (;)</option>
                      <option value={"\t"}>TSV (Tab)</option>
                    </select>

                    <button
                      type="button"
                      onClick={handleDownloadCsv}
                      className="inline-flex items-center gap-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download CSV</span>
                    </button>

                    <button
                      type="button"
                      disabled={exportingExcel}
                      onClick={() => void handleDownloadExcel()}
                      className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {exportingExcel ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                      )}
                      <span>Excel (.xlsx)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                    >
                      <FileJson className="h-3.5 w-3.5 text-amber-700" />
                      <span>JSON</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyTsv()}
                      className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                    >
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadAuditReport}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Audit Report (.txt)</span>
                  </button>
                </div>

                {/* Filter & Search Bar */}
                <div className="px-3.5 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex border border-slate-200 rounded overflow-hidden text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setRowFilter("all");
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 cursor-pointer ${
                        rowFilter === "all"
                          ? "bg-slate-900 text-white"
                          : "bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      All ({cleanedResult?.stats.cleanedRowCount ?? 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRowFilter("modified");
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 border-l border-slate-200 cursor-pointer ${
                        rowFilter === "modified"
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      Modified ({cleanedResult?.stats.rowsModified ?? 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRowFilter("errors");
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 border-l border-slate-200 cursor-pointer ${
                        rowFilter === "errors"
                          ? "bg-red-700 text-white"
                          : "bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      Errors ({cleanedResult?.stats.rowsWithErrors ?? 0})
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Search cells..."
                        className="pl-8 pr-3 py-1.5 border border-slate-300 rounded text-xs w-44 sm:w-56 focus:border-[#1D4ED8] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Data Table */}
                <div className="overflow-x-auto max-h-[540px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-2.5 text-[11px] font-bold text-slate-500 border-r border-slate-200 w-10">
                          #
                        </th>
                        {cleanedResult?.headers.map((header, idx) => (
                          <th
                            key={`${header}-${idx}`}
                            className="py-2 px-3 text-[11px] font-bold text-slate-800 border-r border-slate-200 whitespace-nowrap"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visibleRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={(cleanedResult?.headers.length ?? 0) + 1}
                            className="py-10 text-center text-slate-500"
                          >
                            No rows match the current filter.
                          </td>
                        </tr>
                      ) : (
                        visibleRows.map((row, vIdx) => (
                          <tr
                            key={row.sourceRowIndex}
                            className="hover:bg-slate-50/70"
                          >
                            <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-400 border-r border-slate-200 bg-slate-50/50">
                              {(safePage - 1) * PAGE_SIZE + vIdx + 1}
                            </td>
                            {row.cells.map((cell, cIdx) => {
                              const sourceColIdx =
                                cleanedResult?.activeColumnRules[cIdx]
                                  ?.sourceIndex ?? cIdx;
                              const isChanged = row.changedCols.includes(cIdx);
                              const errMsg = row.errorCols[cIdx];
                              const isEditing =
                                editingCell?.sourceRowIndex ===
                                  row.sourceRowIndex &&
                                editingCell?.sourceColIndex === sourceColIdx;

                              return (
                                <td
                                  key={cIdx}
                                  onClick={() => {
                                    if (!isEditing) {
                                      setEditingCell({
                                        sourceRowIndex: row.sourceRowIndex,
                                        sourceColIndex: sourceColIdx,
                                        value: cell,
                                      });
                                    }
                                  }}
                                  title={
                                    errMsg
                                      ? `Validation error: ${errMsg}`
                                      : isChanged
                                      ? `Original: "${row.originalCells[cIdx]}"`
                                      : "Click to edit cell"
                                  }
                                  className={`py-1.5 px-3 border-r border-slate-200 max-w-[260px] truncate cursor-pointer ${
                                    errMsg
                                      ? "bg-red-50 text-red-900 font-medium"
                                      : isChanged
                                      ? "bg-blue-50/70 text-slate-900"
                                      : "text-slate-700"
                                  }`}
                                >
                                  {isEditing ? (
                                    <input
                                      autoFocus
                                      type="text"
                                      value={editingCell.value}
                                      onChange={(e) =>
                                        setEditingCell({
                                          ...editingCell,
                                          value: e.target.value,
                                        })
                                      }
                                      onBlur={commitInlineEdit}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                          commitInlineEdit();
                                        } else if (e.key === "Escape") {
                                          setEditingCell(null);
                                        }
                                      }}
                                      className="w-full bg-white border border-[#1D4ED8] rounded px-1.5 py-0.5 text-xs text-slate-900 focus:outline-none"
                                    />
                                  ) : cell === "" ? (
                                    <span className="text-slate-300 italic">
                                      empty
                                    </span>
                                  ) : (
                                    cell
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination & Legend Footer */}
                <div className="px-3.5 py-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-3">
                    <span>
                      Showing {visibleRows.length} of {filteredRows.length} rows
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block w-3 h-3 bg-blue-100 border border-blue-300 rounded-sm" />
                      Cleaned cell (hover for original)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="inline-block w-3 h-3 bg-red-100 border border-red-300 rounded-sm" />
                      Validation issue · Click any cell to edit
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 border border-slate-300 bg-white rounded text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <span className="px-2 tabular-nums font-medium">
                      Page {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      className="px-2.5 py-1 border border-slate-300 bg-white rounded text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Plans & Auth Modal */}
      <PlansAndAuthModal
        open={plansModalOpen}
        initialReason={plansModalReason}
        user={user}
        publicSettings={publicSettings}
        onClose={() => setPlansModalOpen(false)}
        onAuthChange={(nextUser) => setUser(nextUser)}
      />
    </div>
  );
}
