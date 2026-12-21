"use client";

import React, { useMemo, useState } from "react";
import { Check, Download, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { TemplateMeta } from "@/lib/templates";
import { InvoiceCustomization, InvoiceData, TemplateId } from "@/types/invoice";
import { InvoiceTemplateRenderer } from "@/components/templates/InvoiceTemplateRenderer";

export type DownloadFormat = "pdf" | "word" | "excel";

interface TemplateGalleryProps {
  data: InvoiceData;
  customization: InvoiceCustomization;
  availableTemplates: TemplateMeta[];
  canRemoveWatermark: boolean;
  downloadingKey: string | null;
  onSelectTemplate: (template: TemplateMeta, applyRecommendedStyle: boolean) => void;
  onDownloadTemplate: (
    template: TemplateMeta,
    format: DownloadFormat,
    applyRecommendedStyle: boolean
  ) => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  data,
  customization,
  availableTemplates,
  canRemoveWatermark,
  downloadingKey,
  onSelectTemplate,
  onDownloadTemplate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [keepCustomColor, setKeepCustomColor] = useState<boolean>(false);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(availableTemplates.map((t) => t.category)));
    return ["All", ...unique];
  }, [availableTemplates]);

  const filtered = useMemo(() => {
    if (selectedCategory === "All") return availableTemplates;
    return availableTemplates.filter((t) => t.category === selectedCategory);
  }, [selectedCategory, availableTemplates]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5 mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Built-in Invoice Templates ({availableTemplates.length})
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Open any template to edit directly on the page, or download immediately in{" "}
            <strong className="text-slate-900">PDF</strong>,{" "}
            <strong className="text-slate-900">Word (.docx)</strong>, or{" "}
            <strong className="text-slate-900">Excel (.xlsx)</strong>.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-700 select-none cursor-pointer border border-slate-300 bg-white px-3 py-2 rounded">
          <input
            type="checkbox"
            checked={keepCustomColor}
            onChange={(e) => setKeepCustomColor(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#1D4ED8]"
          />
          <span>Keep my current accent color & font</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-6">
        {categories.map((cat) => {
          const active = cat === selectedCategory;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                active
                  ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filtered.map((tpl) => {
          const isSelected = customization.templateId === tpl.id;
          const previewCustomization: InvoiceCustomization = {
            ...customization,
            templateId: tpl.id as TemplateId,
            accentColor: keepCustomColor
              ? customization.accentColor
              : tpl.recommendedAccent,
            fontFamily: keepCustomColor
              ? customization.fontFamily
              : tpl.recommendedFont,
          };

          const isBusy = Boolean(
            downloadingKey && downloadingKey.startsWith(`${tpl.id}:`)
          );

          return (
            <div
              key={tpl.id}
              className={`flex flex-col border rounded-md bg-white overflow-hidden transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                isSelected
                  ? "border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15"
                  : "border-slate-200 hover:border-slate-400"
              }`}
            >
              <div
                onClick={() => onSelectTemplate(tpl, !keepCustomColor)}
                className="relative bg-[#ECEEF2] border-b border-slate-200 overflow-hidden cursor-pointer flex justify-center pt-4 px-4"
                style={{ height: "300px" }}
              >
                <div
                  className="origin-top shadow-md pointer-events-none select-none bg-white"
                  style={{
                    width: "794px",
                    transform: "scale(0.295)",
                    transformOrigin: "top center",
                    flexShrink: 0,
                  }}
                >
                  <InvoiceTemplateRenderer
                    data={data}
                    customization={previewCustomization}
                    canRemoveWatermark={canRemoveWatermark}
                  />
                </div>
                {isSelected && (
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-[#1D4ED8] text-white text-[11px] font-semibold px-2 py-1 rounded">
                    <Check className="h-3 w-3" />
                    <span>Active</span>
                  </div>
                )}
              </div>

              <div className="p-4 flex flex-col flex-1 justify-between gap-3.5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      {tpl.name}
                    </h3>
                    <span className="text-[10.5px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                      {tpl.category}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl, !keepCustomColor)}
                    className={`w-full py-2 px-3 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-blue-50 text-[#1D4ED8] border-[#1D4ED8]"
                        : "bg-[#0F172A] text-white border-[#0F172A] hover:bg-[#1D4ED8] hover:border-[#1D4ED8]"
                    }`}
                  >
                    {isSelected ? "Edit Active Template" : "Use & Edit Live"}
                  </button>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        {
                          fmt: "pdf" as const,
                          label: "PDF",
                          icon: <Download className="h-3 w-3" />,
                        },
                        {
                          fmt: "word" as const,
                          label: "Word",
                          icon: <FileText className="h-3 w-3" />,
                        },
                        {
                          fmt: "excel" as const,
                          label: "Excel",
                          icon: <FileSpreadsheet className="h-3 w-3" />,
                        },
                      ] as const
                    ).map(({ fmt, label, icon }) => {
                      const activeBtn = downloadingKey === `${tpl.id}:${fmt}`;
                      return (
                        <button
                          key={fmt}
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            onDownloadTemplate(tpl, fmt, !keepCustomColor)
                          }
                          title={`Download ${tpl.name} as ${label}`}
                          className="flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold border border-slate-300 bg-white text-slate-700 hover:border-[#1D4ED8] hover:text-[#1D4ED8] hover:bg-blue-50/50 disabled:opacity-50 rounded transition-colors cursor-pointer"
                        >
                          {activeBtn ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            icon
                          )}
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
