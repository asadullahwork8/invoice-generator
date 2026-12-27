"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkPlus,
  Calculator,
  CheckSquare,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  calculateProfit,
  DEFAULT_PROFIT_INPUTS,
  exportScenariosToCsv,
  exportScenariosToExcel,
  formatCurrencyAmount,
  loadSavedScenarios,
  PROFIT_PRESETS,
  ProfitInputs,
  ProfitMode,
  SavedProfitScenario,
  saveScenarios,
} from "@/lib/profit-calculator";
import { CURRENCIES, CurrencyCode } from "@/types/invoice";

const inputCls =
  "w-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 rounded focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 tabular-nums";

const labelCls = "block text-xs font-semibold text-slate-700 mb-1";

export function ProfitCalculatorWorkspace() {
  const [inputs, setInputs] = useState<ProfitInputs>(DEFAULT_PROFIT_INPUTS);
  const [scenarios, setScenarios] = useState<SavedProfitScenario[]>([]);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const loaded = loadSavedScenarios();
    if (loaded.length > 0) {
      // Defer into microtask to keep React 19 lint clean
      Promise.resolve().then(() => setScenarios(loaded));
    }
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const result = useMemo(() => calculateProfit(inputs), [inputs]);
  const isProfitable = result.totalNetProfit >= 0;

  const updateField = <K extends keyof ProfitInputs>(
    key: K,
    value: ProfitInputs[K]
  ) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  const handleNumber = (key: keyof ProfitInputs, raw: string) => {
    const parsed = raw === "" ? 0 : Number(raw);
    updateField(key, (Number.isFinite(parsed) ? parsed : 0) as never);
  };

  const handleApplyPreset = (presetKey: keyof typeof PROFIT_PRESETS) => {
    setInputs({ ...PROFIT_PRESETS[presetKey] });
    setNotice(`Loaded preset: ${PROFIT_PRESETS[presetKey].label}`);
  };

  const handleSaveScenario = () => {
    const effectivePrice =
      inputs.mode === "reverse"
        ? result.recommendedSellingPrice ?? 0
        : inputs.sellingPrice;
    const totalCost = result.totalRevenue - result.totalNetProfit;

    const entry: SavedProfitScenario = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      savedAt: new Date().toISOString(),
      inputs: {
        ...inputs,
        sellingPrice: effectivePrice,
      },
      summary: {
        revenue: result.totalRevenue,
        totalCost,
        netProfit: result.totalNetProfit,
        netMarginPercent: result.netMarginPercent,
        roiPercent: result.roiPercent,
      },
    };

    const next = [entry, ...scenarios].slice(0, 30);
    setScenarios(next);
    saveScenarios(next);
    setNotice(`Saved "${inputs.label || "Untitled Scenario"}" to Comparison Table.`);
  };

  const handleDeleteScenario = (id: string) => {
    const next = scenarios.filter((s) => s.id !== id);
    setScenarios(next);
    saveScenarios(next);
  };

  const handleCopySummary = async () => {
    const fmt = (n: number) => formatCurrencyAmount(n, inputs.currency);
    const lines = [
      `InvoiceDesk Profit Summary — ${inputs.label || "Untitled"}`,
      `Mode: ${inputs.mode.toUpperCase()} | Currency: ${inputs.currency}`,
      `Selling Price: ${fmt(result.revenuePerUnit)} x ${inputs.quantity}`,
      `Total Revenue: ${fmt(result.totalRevenue)}`,
      `Net Profit: ${fmt(result.totalNetProfit)} (${result.netMarginPercent.toFixed(1)}% margin)`,
      `Gross Margin: ${result.grossMarginPercent.toFixed(1)}% | ROI: ${result.roiPercent.toFixed(1)}%`,
      `Break-Even Price: ${fmt(result.breakEvenPrice)}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setNotice("Copied profit breakdown summary to clipboard.");
    } catch {
      setNotice("Clipboard access was blocked by your browser.");
    }
  };

  const handleExportExcel = async () => {
    if (scenarios.length === 0) return;
    setExportingExcel(true);
    try {
      await exportScenariosToExcel(scenarios);
      setNotice("Downloaded Profit Scenarios as Excel (.xlsx).");
    } finally {
      setExportingExcel(false);
    }
  };

  const fmt = (n: number) => formatCurrencyAmount(n, inputs.currency);

  const modeTabs: { id: ProfitMode; label: string; sub: string }[] = [
    {
      id: "ecommerce",
      label: "E-Commerce & Product",
      sub: "COGS, shipping, ads, COD returns & GST",
    },
    {
      id: "service",
      label: "Freelance & Agency",
      sub: "Hours, team cost, platform fees & hourly rate",
    },
    {
      id: "reverse",
      label: "Target Margin Pricing",
      sub: "Find the exact selling price for your target %",
    },
  ];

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
              <Calculator className="h-4 w-4 text-[#1D4ED8] shrink-0" />
              <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                Profit Calculator Studio
              </span>
              <span className="hidden md:inline-block text-[11px] font-semibold uppercase tracking-wider bg-blue-50 text-[#1D4ED8] border border-blue-200 px-2 py-0.5 rounded">
                Free Tool
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/csv-cleaner"
              className="hidden sm:inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-1.5 text-xs font-semibold rounded transition-colors"
            >
              <Table2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>CSV Cleaner</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3 py-1.5 text-xs font-semibold rounded transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Invoice Generator</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Notice Banner */}
      {notice && (
        <div className="bg-blue-50 border-b border-blue-200 px-4 sm:px-6 py-2.5 text-xs font-medium text-blue-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-[#1D4ED8] shrink-0" />
            <span>{notice}</span>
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

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Intro + Quick Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Profit, Margin &amp; Pricing Calculator
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Calculate real net profit after COGS, delivery, ad spend, COD
              returns, platform fees, and tax — free and private in your browser.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded text-xs font-semibold">
            <ShieldCheck className="h-4 w-4" />
            <span>100% Free · Instant Local Math</span>
          </div>
        </div>

        {/* Mode Switcher + Sample Presets */}
        <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {modeTabs.map((tab) => {
              const active = inputs.mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => updateField("mode", tab.id)}
                  className={`text-left p-3 rounded border transition-colors cursor-pointer ${
                    active
                      ? "border-[#1D4ED8] bg-[#EFF6FF]"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div
                    className={`text-xs sm:text-sm font-bold ${
                      active ? "text-[#1D4ED8]" : "text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {tab.sub}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-500 inline-flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Quick Presets:
              </span>
              {(
                [
                  ["codPkr", "PKR COD Order"],
                  ["freelanceWeb", "Freelance Web Project"],
                  ["usdShopify", "USD Shopify SKU"],
                  ["reverseTarget", "Target 35% Margin"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleApplyPreset(key)}
                  className="border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setInputs(DEFAULT_PROFIT_INPUTS);
                setNotice("Reset calculator inputs to defaults.");
              }}
              className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Inputs Panel */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-md p-5 space-y-5">
            {/* General Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-slate-200">
              <div className="sm:col-span-2">
                <label className={labelCls}>Product / Project Name</label>
                <input
                  type="text"
                  value={inputs.label}
                  onChange={(e) => updateField("label", e.target.value)}
                  placeholder="e.g. Wireless Earbuds"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Currency</label>
                <select
                  value={inputs.currency}
                  onChange={(e) =>
                    updateField("currency", e.target.value as CurrencyCode)
                  }
                  className={inputCls}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} ({c.symbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pricing & Core Costs */}
            <div className="space-y-3 pb-4 border-b border-slate-200">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {inputs.mode === "service"
                  ? "Project Pricing & Labor"
                  : inputs.mode === "reverse"
                  ? "Target Profit & Unit Cost"
                  : "Revenue & Product Cost"}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {inputs.mode === "reverse" ? (
                  <div>
                    <label className={labelCls}>
                      Target Net Profit Margin (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      step="0.5"
                      value={inputs.targetMarginPercent}
                      onChange={(e) =>
                        handleNumber("targetMarginPercent", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>
                      {inputs.mode === "service"
                        ? "Project Quote / Price"
                        : "Selling Price (Per Unit)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={inputs.sellingPrice}
                      onChange={(e) =>
                        handleNumber("sellingPrice", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                )}

                {inputs.mode !== "service" ? (
                  <div>
                    <label className={labelCls}>
                      Cost of Goods / COGS (Per Unit)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={inputs.unitCost}
                      onChange={(e) => handleNumber("unitCost", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                ) : (
                  <div>
                    <label className={labelCls}>Estimated Hours</label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={inputs.estimatedHours}
                      onChange={(e) =>
                        handleNumber("estimatedHours", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                )}
              </div>

              {inputs.mode === "service" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>
                      Your Hourly Cost / Team Rate
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={inputs.hourlyCostRate}
                      onChange={(e) =>
                        handleNumber("hourlyCostRate", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>
                      Subcontractor / Software Cost
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={inputs.subcontractorCost}
                      onChange={(e) =>
                        handleNumber("subcontractorCost", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Quantity / Units</label>
                    <input
                      type="number"
                      min={1}
                      step="1"
                      value={inputs.quantity}
                      onChange={(e) => handleNumber("quantity", e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Shipping / Unit</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={inputs.shippingCost}
                      onChange={(e) =>
                        handleNumber("shippingCost", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Packaging / Unit</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={inputs.packagingCost}
                      onChange={(e) =>
                        handleNumber("packagingCost", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Marketing, Fees, Tax & Returns */}
            <div className="space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Ads, Fees, Tax &amp; Overhead
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>
                    {inputs.mode === "service"
                      ? "Lead / Sales Cost"
                      : "Ad Spend / CPA (Per Order)"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={inputs.marketingCost}
                    onChange={(e) =>
                      handleNumber("marketingCost", e.target.value)
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Platform / Commission Fee (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    step="0.1"
                    value={inputs.platformFeePercent}
                    onChange={(e) =>
                      handleNumber("platformFeePercent", e.target.value)
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Payment / COD / Gateway Fee (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    step="0.1"
                    value={inputs.paymentFeePercent}
                    onChange={(e) =>
                      handleNumber("paymentFeePercent", e.target.value)
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>GST / Sales Tax (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    step="0.5"
                    value={inputs.taxPercent}
                    onChange={(e) => handleNumber("taxPercent", e.target.value)}
                    className={inputCls}
                  />
                </div>

                {inputs.mode !== "service" && (
                  <div>
                    <label className={labelCls}>
                      COD Return / RTO Rate (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      step="1"
                      value={inputs.returnRatePercent}
                      onChange={(e) =>
                        handleNumber("returnRatePercent", e.target.value)
                      }
                      className={inputCls}
                    />
                  </div>
                )}

                <div>
                  <label className={labelCls}>
                    Fixed Overhead (Rent / Tools)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={inputs.fixedOverhead}
                    onChange={(e) =>
                      handleNumber("fixedOverhead", e.target.value)
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inputs.taxInclusive}
                  onChange={(e) =>
                    updateField("taxInclusive", e.target.checked)
                  }
                  className="h-3.5 w-3.5 accent-[#1D4ED8]"
                />
                <span>
                  Selling price already includes GST / Sales Tax (tax-inclusive)
                </span>
              </label>
            </div>
          </section>

          {/* RIGHT: Live Results, Visual Breakdown & P&L Ledger */}
          <section className="lg:col-span-7 space-y-4">
            {/* Reverse Mode Recommended Price Banner */}
            {inputs.mode === "reverse" && (
              <div
                className={`border rounded-md p-5 ${
                  result.feasibleTarget
                    ? "bg-[#0F172A] border-slate-800 text-white"
                    : "bg-red-50 border-red-300 text-red-900"
                }`}
              >
                {result.feasibleTarget && result.recommendedSellingPrice !== null ? (
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                        Recommended Selling Price for{" "}
                        {inputs.targetMarginPercent}% Net Margin
                      </div>
                      <div className="mt-1 text-3xl font-extrabold tabular-nums">
                        {fmt(result.recommendedSellingPrice)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setInputs((p) => ({
                          ...p,
                          mode: "ecommerce",
                          sellingPrice: Math.round(
                            result.recommendedSellingPrice ?? 0
                          ),
                        }))
                      }
                      className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-4 py-2 rounded text-xs font-semibold cursor-pointer"
                    >
                      Use This Price in E-Commerce Mode
                    </button>
                  </div>
                ) : (
                  <p className="text-sm font-semibold">
                    Target margin ({inputs.targetMarginPercent}%) plus your fees
                    and tax exceed 100% of the selling price. Lower the target
                    margin or fee percentages.
                  </p>
                )}
              </div>
            )}

            {/* 4-Card Live KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div
                className={`border rounded-md p-4 ${
                  isProfitable
                    ? "bg-white border-slate-200"
                    : "bg-red-50 border-red-200"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-500">
                  <span>Total Net Profit</span>
                  {isProfitable ? (
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 text-red-700" />
                  )}
                </div>
                <div
                  className={`mt-1.5 text-xl font-extrabold tabular-nums ${
                    isProfitable ? "text-emerald-700" : "text-red-700"
                  }`}
                >
                  {fmt(result.totalNetProfit)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {fmt(result.netProfitPerUnit)} / unit (pre-overhead)
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-4">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  Net Profit Margin
                </div>
                <div
                  className={`mt-1.5 text-xl font-extrabold tabular-nums ${
                    result.netMarginPercent >= 20
                      ? "text-[#1D4ED8]"
                      : result.netMarginPercent >= 0
                      ? "text-slate-900"
                      : "text-red-700"
                  }`}
                >
                  {result.netMarginPercent.toFixed(1)}%
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  Gross margin: {result.grossMarginPercent.toFixed(1)}%
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-4">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  ROI / Markup
                </div>
                <div className="mt-1.5 text-xl font-extrabold text-slate-900 tabular-nums">
                  {result.roiPercent.toFixed(1)}%
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  Markup on cost: {result.markupPercent.toFixed(1)}%
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-md p-4">
                <div className="text-[11px] font-bold uppercase text-slate-500">
                  {inputs.mode === "service"
                    ? "Effective Hourly"
                    : "Break-Even"}
                </div>
                <div className="mt-1.5 text-xl font-extrabold text-slate-900 tabular-nums">
                  {inputs.mode === "service" && result.effectiveHourlyRate !== null
                    ? `${fmt(result.effectiveHourlyRate)}/hr`
                    : fmt(result.breakEvenPrice)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {inputs.mode === "service"
                    ? `Break-even quote: ${fmt(result.breakEvenPrice)}`
                    : result.breakEvenUnits !== null
                    ? `${result.breakEvenUnits} units cover overhead`
                    : "Not profitable per unit"}
                </div>
              </div>
            </div>

            {/* Visual Stacked Unit Breakdown Bar */}
            <div className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Revenue Distribution Per Unit
                </h2>
                <span className="text-xs font-mono font-semibold text-slate-600">
                  Selling Price: {fmt(result.revenuePerUnit)}
                </span>
              </div>

              <div className="h-5 w-full bg-slate-100 rounded overflow-hidden flex border border-slate-200">
                {result.shares.cogsPct > 0 && (
                  <div
                    style={{ width: `${result.shares.cogsPct}%` }}
                    className="bg-slate-800 h-full"
                    title={`COGS / Labor: ${result.shares.cogsPct.toFixed(1)}%`}
                  />
                )}
                {result.shares.opsAndAdsPct > 0 && (
                  <div
                    style={{ width: `${result.shares.opsAndAdsPct}%` }}
                    className="bg-amber-500 h-full"
                    title={`Shipping, Ads & Returns: ${result.shares.opsAndAdsPct.toFixed(1)}%`}
                  />
                )}
                {result.shares.feesAndTaxPct > 0 && (
                  <div
                    style={{ width: `${result.shares.feesAndTaxPct}%` }}
                    className="bg-[#1D4ED8] h-full"
                    title={`Fees & Tax: ${result.shares.feesAndTaxPct.toFixed(1)}%`}
                  />
                )}
                {result.shares.profitPct > 0 && (
                  <div
                    style={{ width: `${result.shares.profitPct}%` }}
                    className="bg-emerald-600 h-full"
                    title={`Net Unit Profit: ${result.shares.profitPct.toFixed(1)}%`}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-slate-800 rounded-sm inline-block" />
                  COGS / Labor ({result.shares.cogsPct.toFixed(1)}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-amber-500 rounded-sm inline-block" />
                  Shipping, Ads &amp; RTO ({result.shares.opsAndAdsPct.toFixed(1)}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-[#1D4ED8] rounded-sm inline-block" />
                  Fees &amp; Tax ({result.shares.feesAndTaxPct.toFixed(1)}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 bg-emerald-600 rounded-sm inline-block" />
                  Unit Profit ({result.shares.profitPct.toFixed(1)}%)
                </span>
              </div>
            </div>

            {/* Itemized Profit & Loss Statement */}
            <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Itemized Profit &amp; Loss Breakdown ({inputs.quantity}{" "}
                  {inputs.quantity === 1 ? "unit" : "units"})
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveScenario}
                    className="inline-flex items-center gap-1.5 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>Save to Compare</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySummary()}
                    className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
                  >
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-200 text-xs sm:text-sm">
                {[
                  {
                    label: "Gross Revenue",
                    perUnit: fmt(result.revenuePerUnit),
                    total: fmt(result.totalRevenue),
                    bold: true,
                  },
                  {
                    label:
                      inputs.mode === "service"
                        ? "Labor & Subcontractor Cost"
                        : "Cost of Goods (COGS)",
                    perUnit: `- ${fmt(result.grossCostPerUnit)}`,
                    total: `- ${fmt(result.grossCostPerUnit * inputs.quantity)}`,
                  },
                  ...(result.fulfillmentPerUnit > 0
                    ? [
                        {
                          label: "Shipping & Packaging",
                          perUnit: `- ${fmt(result.fulfillmentPerUnit)}`,
                          total: `- ${fmt(
                            result.fulfillmentPerUnit * inputs.quantity
                          )}`,
                        },
                      ]
                    : []),
                  ...(result.marketingPerUnit > 0
                    ? [
                        {
                          label: "Marketing / Ad Spend (CPA)",
                          perUnit: `- ${fmt(result.marketingPerUnit)}`,
                          total: `- ${fmt(
                            result.marketingPerUnit * inputs.quantity
                          )}`,
                        },
                      ]
                    : []),
                  ...(result.returnLossPerUnit > 0
                    ? [
                        {
                          label: `COD Return / RTO Loss (${inputs.returnRatePercent}%)`,
                          perUnit: `- ${fmt(result.returnLossPerUnit)}`,
                          total: `- ${fmt(
                            result.returnLossPerUnit * inputs.quantity
                          )}`,
                        },
                      ]
                    : []),
                  ...(result.platformFeePerUnit > 0
                    ? [
                        {
                          label: `Platform Commission (${inputs.platformFeePercent}%)`,
                          perUnit: `- ${fmt(result.platformFeePerUnit)}`,
                          total: `- ${fmt(
                            result.platformFeePerUnit * inputs.quantity
                          )}`,
                        },
                      ]
                    : []),
                  ...(result.paymentFeePerUnit > 0
                    ? [
                        {
                          label: `Payment / COD Fee (${inputs.paymentFeePercent}%)`,
                          perUnit: `- ${fmt(result.paymentFeePerUnit)}`,
                          total: `- ${fmt(
                            result.paymentFeePerUnit * inputs.quantity
                          )}`,
                        },
                      ]
                    : []),
                  ...(result.taxPerUnit > 0
                    ? [
                        {
                          label: `GST / Tax (${inputs.taxPercent}% ${
                            inputs.taxInclusive ? "inclusive" : "exclusive"
                          })`,
                          perUnit: `- ${fmt(result.taxPerUnit)}`,
                          total: `- ${fmt(result.taxPerUnit * inputs.quantity)}`,
                        },
                      ]
                    : []),
                  ...(inputs.fixedOverhead > 0
                    ? [
                        {
                          label: "Fixed Overhead",
                          perUnit: "—",
                          total: `- ${fmt(inputs.fixedOverhead)}`,
                        },
                      ]
                    : []),
                ].map((row) => (
                  <div
                    key={row.label}
                    className={`px-5 py-2.5 grid grid-cols-12 items-center ${
                      row.bold ? "bg-slate-50/70 font-bold" : ""
                    }`}
                  >
                    <span className="col-span-6 text-slate-800">
                      {row.label}
                    </span>
                    <span className="col-span-3 text-right font-mono text-slate-500 tabular-nums">
                      {row.perUnit}
                    </span>
                    <span className="col-span-3 text-right font-mono text-slate-900 tabular-nums">
                      {row.total}
                    </span>
                  </div>
                ))}

                <div
                  className={`px-5 py-3.5 grid grid-cols-12 items-center font-extrabold ${
                    isProfitable
                      ? "bg-emerald-50 text-emerald-900"
                      : "bg-red-50 text-red-900"
                  }`}
                >
                  <span className="col-span-6">Net Profit</span>
                  <span className="col-span-3 text-right font-mono tabular-nums">
                    {fmt(result.netProfitPerUnit)}
                  </span>
                  <span className="col-span-3 text-right font-mono tabular-nums">
                    {fmt(result.totalNetProfit)}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Saved Scenario Comparison Table */}
        <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Saved Scenarios Comparison ({scenarios.length})
              </h2>
              <p className="text-xs text-slate-500">
                Compare multiple SKUs, pricing tiers, or client quotes side by
                side and export to CSV or Excel.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={scenarios.length === 0}
                onClick={() => exportScenariosToCsv(scenarios)}
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                disabled={scenarios.length === 0 || exportingExcel}
                onClick={() => void handleExportExcel()}
                className="inline-flex items-center gap-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-3 py-1.5 rounded text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                {exportingExcel ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                )}
                <span>Export Excel (.xlsx)</span>
              </button>
            </div>
          </div>

          {scenarios.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No saved scenarios yet. Click{" "}
              <strong className="text-slate-800">Save to Compare</strong> above
              to add products or quotes to your comparison sheet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 px-4">Scenario</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3 text-right">Price</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Revenue</th>
                    <th className="py-2.5 px-3 text-right">Net Profit</th>
                    <th className="py-2.5 px-3 text-right">Margin</th>
                    <th className="py-2.5 px-3 text-right">ROI</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {scenarios.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        {s.inputs.label || "Untitled"}
                      </td>
                      <td className="py-2.5 px-3 uppercase text-[11px] text-slate-500 font-semibold">
                        {s.inputs.mode}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrencyAmount(
                          s.inputs.sellingPrice,
                          s.inputs.currency
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {s.inputs.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrencyAmount(
                          s.summary.revenue,
                          s.inputs.currency
                        )}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-bold ${
                          s.summary.netProfit >= 0
                            ? "text-emerald-700"
                            : "text-red-700"
                        }`}
                      >
                        {formatCurrencyAmount(
                          s.summary.netProfit,
                          s.inputs.currency
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {s.summary.netMarginPercent.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {s.summary.roiPercent.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setInputs(s.inputs);
                              setNotice(`Loaded "${s.inputs.label}" into editor.`);
                            }}
                            className="text-[#1D4ED8] font-semibold hover:underline cursor-pointer"
                          >
                            Load
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteScenario(s.id)}
                            title="Delete scenario"
                            className="text-slate-400 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
