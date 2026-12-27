"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";

export interface TourStep {
  id: string;
  selector: string;
  badge: string;
  title: string;
  description: string;
}

export const INVOICEDESK_TOUR_STEPS: TourStep[] = [
  {
    id: "quick-fill",
    selector: '[data-tour="quick-fill"]',
    badge: "Quick Fill",
    title: "Type one sentence to auto-fill",
    description:
      'Write naturally like "Bill Ali Traders 45,000 PKR for web design, 8% GST, due in 7 days" and click Auto-Fill to populate your invoice instantly.',
  },
  {
    id: "doc-mode",
    selector: '[data-tour="doc-mode"]',
    badge: "Modes & Templates",
    title: "Switch Quotation, Invoice, or Paid Receipt",
    description:
      "Convert between Quotation, Invoice, and Paid Receipt (with an automatic green PAID stamp) in one click, or switch across 12 built-in templates.",
  },
  {
    id: "live-sheet",
    selector: '[data-tour="live-sheet"]',
    badge: "Live A4 Sheet",
    title: "Click directly on the invoice to edit",
    description:
      "Hover and click any field on the live A4 sheet—company logo, client details, line items, GST, or payment info—and watch totals update live.",
  },
  {
    id: "export-actions",
    selector: '[data-tour="export-actions"]',
    badge: "Export & WhatsApp",
    title: "Download or send via WhatsApp",
    description:
      "Export PDF, Word (.docx), Excel (.xlsx), or send a tracked WhatsApp live link. Re-downloading the exact same unchanged invoice never uses extra quota.",
  },
  {
    id: "presets-panel",
    selector: '[data-tour="presets-panel"]',
    badge: "Saved Presets",
    title: "Save your business & repeat clients",
    description:
      "Click Save My Info once to remember your logo, currency, and bank/EasyPaisa details, and store frequent clients locally for 1-click reuse.",
  },
  {
    id: "free-tools",
    selector: '[data-tour="free-tools"]',
    badge: "Free Business Tools",
    title: "Built-in CSV Cleaner & Profit Calculator",
    description:
      "Clean messy spreadsheets or calculate e-commerce, COD, and freelance profit margins anytime from the top bar—100% free in your browser.",
  },
];

export const TOUR_STORAGE_KEY = "invoicedesk_onboarding_seen_v1";

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface OnboardingTourProps {
  open: boolean;
  onClose: () => void;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  open,
  onClose,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const step = INVOICEDESK_TOUR_STEPS[stepIndex];

  const finishTour = useCallback(() => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setStepIndex(0);
    onClose();
  }, [onClose]);

  const measureTarget = useCallback(() => {
    if (!open || !step) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    // Cap tall elements (like the full A4 sheet) to top portion so spotlight & card stay crisp
    const clampedHeight = Math.min(r.height, Math.max(220, window.innerHeight * 0.46));
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: clampedHeight,
    });
  }, [open, step]);

  useEffect(() => {
    if (!open || !step) return;

    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (el) {
      const r = el.getBoundingClientRect();
      const outOfView = r.top < 72 || r.top > window.innerHeight - 160;
      if (outOfView) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    const t1 = window.setTimeout(measureTarget, 40);
    const t2 = window.setTimeout(measureTarget, 320);

    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, step, measureTarget]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        finishTour();
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        if (stepIndex >= INVOICEDESK_TOUR_STEPS.length - 1) {
          finishTour();
        } else {
          setStepIndex((i) => i + 1);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIndex((i) => Math.max(0, i - 1));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, stepIndex, finishTour]);

  if (!open || !step) return null;

  const pad = 6;
  const cardWidth = Math.min(352, viewport.width - 24);
  const cardApproxHeight = 205;

  // Smart popover placement: prefer below, fallback above, then centered
  let cardTop = Math.max(16, (viewport.height - cardApproxHeight) / 2);
  let cardLeft = Math.max(12, (viewport.width - cardWidth) / 2);

  if (targetRect) {
    const spaceBelow = viewport.height - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;

    if (spaceBelow >= cardApproxHeight + 24) {
      cardTop = targetRect.top + targetRect.height + 16;
    } else if (spaceAbove >= cardApproxHeight + 24) {
      cardTop = targetRect.top - cardApproxHeight - 16;
    } else {
      cardTop = Math.max(
        16,
        Math.min(
          viewport.height - cardApproxHeight - 16,
          targetRect.top + 16
        )
      );
    }

    const preferredLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    cardLeft = Math.max(
      12,
      Math.min(viewport.width - cardWidth - 12, preferredLeft)
    );
  }

  const progressPct = ((stepIndex + 1) / INVOICEDESK_TOUR_STEPS.length) * 100;
  const isLast = stepIndex === INVOICEDESK_TOUR_STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[100] no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Walkthrough step ${stepIndex + 1} of ${INVOICEDESK_TOUR_STEPS.length}`}
    >
      {/* Dimmed backdrop when no target rect is found */}
      {!targetRect && (
        <div
          className="fixed inset-0 bg-slate-950/60"
          onClick={finishTour}
        />
      )}

      {/* Spotlight Cutout Frame */}
      {targetRect && (
        <div
          style={{
            position: "fixed",
            top: Math.max(4, targetRect.top - pad),
            left: Math.max(4, targetRect.left - pad),
            width: targetRect.width + pad * 2,
            height: targetRect.height + pad * 2,
            borderRadius: "6px",
            boxShadow:
              "0 0 0 9999px rgba(15, 23, 42, 0.62), 0 0 0 2px #1D4ED8, 0 0 0 6px rgba(29, 78, 216, 0.25)",
            pointerEvents: "none",
            transition: "all 220ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        />
      )}

      {/* Classy Step Card */}
      <div
        style={{
          position: "fixed",
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
          transition: "top 220ms cubic-bezier(0.16, 1, 0.3, 1), left 220ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className="bg-white border border-slate-200 rounded-md shadow-2xl overflow-hidden"
      >
        {/* Top Progress Hairline */}
        <div className="h-1 w-full bg-slate-100">
          <div
            className="h-full bg-[#1D4ED8]"
            style={{
              width: `${progressPct}%`,
              transition: "width 220ms ease",
            }}
          />
        </div>

        <div className="p-4">
          {/* Header Row: Step Counter + Badge + Skip */}
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                {step.badge}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                Step {stepIndex + 1} of {INVOICEDESK_TOUR_STEPS.length}
              </span>
            </div>
            <button
              type="button"
              onClick={finishTour}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              title="Skip walkthrough (Esc)"
            >
              <span>Skip</span>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Content */}
          <h3 className="text-sm font-bold text-slate-900 leading-snug">
            {step.title}
          </h3>
          <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
            {step.description}
          </p>

          {/* Footer Controls */}
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {INVOICEDESK_TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Go to step ${idx + 1}`}
                  onClick={() => setStepIndex(idx)}
                  className={`h-1.5 rounded-sm transition-all cursor-pointer ${
                    idx === stepIndex
                      ? "w-5 bg-[#1D4ED8]"
                      : idx < stepIndex
                      ? "w-2.5 bg-blue-300"
                      : "w-2.5 bg-slate-200 hover:bg-slate-300"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (isLast) {
                    finishTour();
                  } else {
                    setStepIndex((i) => i + 1);
                  }
                }}
                className="inline-flex items-center gap-1 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white px-3 py-1.5 rounded text-xs font-semibold cursor-pointer"
              >
                {isLast ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Done</span>
                  </>
                ) : (
                  <>
                    <span>Next</span>
                    <ArrowRight className="h-3 w-3" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
