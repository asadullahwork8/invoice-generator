"use client";

import React, { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { TemplateMeta } from "@/lib/templates";
import { InvoiceCustomization, InvoiceData, TemplateId } from "@/types/invoice";
import { InvoiceTemplateRenderer } from "@/components/templates/InvoiceTemplateRenderer";

interface TemplateGalleryProps {
  data: InvoiceData;
  customization: InvoiceCustomization;
  availableTemplates: TemplateMeta[];
  canRemoveWatermark: boolean;
  onSelectTemplate: (template: TemplateMeta, applyRecommendedStyle: boolean) => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  data,
  customization,
  availableTemplates,
  canRemoveWatermark,
  onSelectTemplate,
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5 mb-6">
        <div>
          <h1 className="text-xl font-bold text-[#111827] tracking-tight">
            Built-in Invoice Templates ({availableTemplates.length})
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            Every template renders live with your current invoice data and can be customized with your colors, font, and sections.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-[#374151] select-none cursor-pointer border border-[#D1D5DB] bg-white px-3 py-2 rounded">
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
              className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer ${
                active
                  ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                  : "bg-white text-[#374151] border-[#D1D5DB] hover:bg-[#F3F4F6]"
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

          return (
            <div
              key={tpl.id}
              className={`flex flex-col border rounded-md bg-white overflow-hidden transition-colors ${
                isSelected
                  ? "border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20"
                  : "border-[#D1D5DB] hover:border-[#9CA3AF]"
              }`}
            >
              <div
                onClick={() => onSelectTemplate(tpl, !keepCustomColor)}
                className="relative bg-[#ECEEF2] border-b border-[#E5E7EB] overflow-hidden cursor-pointer flex justify-center pt-4 px-4"
                style={{ height: "310px" }}
              >
                <div
                  className="origin-top shadow-md pointer-events-none select-none bg-white"
                  style={{
                    width: "794px",
                    transform: "scale(0.30)",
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

              <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111827]">
                      {tpl.name}
                    </h3>
                    <span className="text-[11px] font-medium text-[#4B5563] bg-[#F3F4F6] border border-[#E5E7EB] px-1.5 py-0.5 rounded">
                      {tpl.category}
                    </span>
                  </div>
                  <p className="text-xs text-[#6B7280] mt-1.5 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTemplate(tpl, !keepCustomColor)}
                  className={`w-full py-2 px-3 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]"
                      : "bg-[#111827] text-white border-[#111827] hover:bg-[#1D4ED8] hover:border-[#1D4ED8]"
                  }`}
                >
                  {isSelected ? "Continue Editing" : "Use This Template"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
