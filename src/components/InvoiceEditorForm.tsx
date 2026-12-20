"use client";

import React, { useRef, useState } from "react";
import {
  Plus,
  Trash2,
  Upload,
  X,
  ArrowUp,
  ArrowDown,
  Building2,
  ListOrdered,
  FileText,
  Sliders,
  Lock,
  Check,
} from "lucide-react";
import {
  CURRENCIES,
  CurrencyCode,
  DensityChoice,
  FontChoice,
  InvoiceCustomization,
  InvoiceData,
  InvoiceLineItem,
  TemplateId,
} from "@/types/invoice";
import { ACCENT_PRESETS, TemplateMeta } from "@/lib/templates";
import { calculateInvoiceTotals, formatMoney } from "@/lib/calculations";

type EditorSection = "details" | "items" | "notes" | "customize";

interface InvoiceEditorFormProps {
  data: InvoiceData;
  customization: InvoiceCustomization;
  availableTemplates: TemplateMeta[];
  isPaidSubscriber: boolean;
  onRequestWatermarkRemoval: () => void;
  onChangeData: React.Dispatch<React.SetStateAction<InvoiceData>>;
  onChangeCustomization: React.Dispatch<React.SetStateAction<InvoiceCustomization>>;
}

const inputCls =
  "w-full border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] rounded focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15 transition-colors";
const labelCls = "block text-xs font-medium text-[#374151] mb-1";

export const InvoiceEditorForm: React.FC<InvoiceEditorFormProps> = ({
  data,
  customization,
  availableTemplates,
  isPaidSubscriber,
  onRequestWatermarkRemoval,
  onChangeData,
  onChangeCustomization,
}) => {
  const [section, setSection] = useState<EditorSection>("details");
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const totals = calculateInvoiceTotals(data, customization);

  const updateSender = (field: keyof InvoiceData["sender"], value: string) => {
    onChangeData((prev) => ({
      ...prev,
      sender: { ...prev.sender, [field]: value },
    }));
  };

  const updateClient = (field: keyof InvoiceData["client"], value: string) => {
    onChangeData((prev) => ({
      ...prev,
      client: { ...prev.client, [field]: value },
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024 * 1.5) {
      alert("Please choose a logo image smaller than 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateSender("logoDataUrl", reader.result);
        onChangeCustomization((prev) => ({ ...prev, showLogo: true }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const updateItem = (
    id: string,
    field: keyof InvoiceLineItem,
    value: string | number
  ) => {
    onChangeData((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const addItem = () => {
    const newItem: InvoiceLineItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description: "",
      details: "",
      quantity: 1,
      unit: "hrs",
      unitPrice: 0,
    };
    onChangeData((prev) => ({ ...prev, items: [...prev.items, newItem] }));
  };

  const removeItem = (id: string) => {
    onChangeData((prev) => {
      if (prev.items.length <= 1) return prev;
      return { ...prev, items: prev.items.filter((item) => item.id !== id) };
    });
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    onChangeData((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.items.length) return prev;
      const copy = [...prev.items];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, items: copy };
    });
  };

  const tabs: { id: EditorSection; label: string; icon: React.ReactNode }[] = [
    { id: "details", label: "Details", icon: <Building2 className="h-3.5 w-3.5" /> },
    { id: "items", label: "Items", icon: <ListOrdered className="h-3.5 w-3.5" /> },
    { id: "notes", label: "Notes", icon: <FileText className="h-3.5 w-3.5" /> },
    { id: "customize", label: "Customize", icon: <Sliders className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Section Tabs */}
      <div className="grid grid-cols-4 border-b border-[#E5E7EB] bg-[#F9FAFB]">
        {tabs.map((tab) => {
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                active
                  ? "border-[#1D4ED8] bg-white text-[#1D4ED8]"
                  : "border-transparent text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6]"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Form Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
        {section === "details" && (
          <>
            {/* Invoice Metadata */}
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB] mb-3">
                Invoice Information
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Document Title</label>
                  <input
                    type="text"
                    value={data.documentTitle}
                    onChange={(e) =>
                      onChangeData((p) => ({ ...p, documentTitle: e.target.value }))
                    }
                    placeholder="INVOICE"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Invoice Number</label>
                  <input
                    type="text"
                    value={data.invoiceNumber}
                    onChange={(e) =>
                      onChangeData((p) => ({ ...p, invoiceNumber: e.target.value }))
                    }
                    placeholder="INV-2026-001"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Issue Date</label>
                  <input
                    type="date"
                    value={data.issueDate}
                    onChange={(e) =>
                      onChangeData((p) => ({ ...p, issueDate: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Due Date</label>
                  <input
                    type="date"
                    value={data.dueDate}
                    onChange={(e) =>
                      onChangeData((p) => ({ ...p, dueDate: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Currency</label>
                  <select
                    value={data.currency}
                    onChange={(e) =>
                      onChangeData((p) => ({
                        ...p,
                        currency: e.target.value as CurrencyCode,
                      }))
                    }
                    className={inputCls}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} ({c.symbol}) — {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Payment Terms</label>
                  <input
                    type="text"
                    value={data.paymentTerms}
                    onChange={(e) =>
                      onChangeData((p) => ({ ...p, paymentTerms: e.target.value }))
                    }
                    placeholder="Net 14"
                    className={inputCls}
                  />
                </div>
                {customization.showPoNumber && (
                  <div className="col-span-2">
                    <label className={labelCls}>PO / Reference Number</label>
                    <input
                      type="text"
                      value={data.poNumber}
                      onChange={(e) =>
                        onChangeData((p) => ({ ...p, poNumber: e.target.value }))
                      }
                      placeholder="Optional purchase order number"
                      className={inputCls}
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Sender Info */}
            <section>
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB] mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                  From (Your Business)
                </h2>
                <div className="flex items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  {data.sender.logoDataUrl ? (
                    <button
                      type="button"
                      onClick={() => updateSender("logoDataUrl", "")}
                      className="inline-flex items-center gap-1 border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                      Remove Logo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1 border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-medium text-[#374151] hover:bg-[#F3F4F6] rounded cursor-pointer"
                    >
                      <Upload className="h-3 w-3" />
                      Upload Logo
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Business / Company Name</label>
                  <input
                    type="text"
                    value={data.sender.company}
                    onChange={(e) => updateSender("company", e.target.value)}
                    placeholder="Your Company LLC"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Contact Name</label>
                  <input
                    type="text"
                    value={data.sender.name}
                    onChange={(e) => updateSender("name", e.target.value)}
                    placeholder="Your Full Name"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input
                    type="email"
                    value={data.sender.email}
                    onChange={(e) => updateSender("email", e.target.value)}
                    placeholder="billing@company.com"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Phone</label>
                  <input
                    type="text"
                    value={data.sender.phone}
                    onChange={(e) => updateSender("phone", e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Street Address</label>
                  <input
                    type="text"
                    value={data.sender.address}
                    onChange={(e) => updateSender("address", e.target.value)}
                    placeholder="Street address, suite"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>City, State / Postal</label>
                  <input
                    type="text"
                    value={data.sender.cityStateZip}
                    onChange={(e) => updateSender("cityStateZip", e.target.value)}
                    placeholder="City, State 10001"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Country</label>
                  <input
                    type="text"
                    value={data.sender.country}
                    onChange={(e) => updateSender("country", e.target.value)}
                    placeholder="Country"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tax ID / VAT / EIN</label>
                  <input
                    type="text"
                    value={data.sender.taxId}
                    onChange={(e) => updateSender("taxId", e.target.value)}
                    placeholder="Optional Tax ID"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Website</label>
                  <input
                    type="text"
                    value={data.sender.website || ""}
                    onChange={(e) => updateSender("website", e.target.value)}
                    placeholder="company.com"
                    className={inputCls}
                  />
                </div>
              </div>
            </section>

            {/* Client Info */}
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB] mb-3">
                Bill To (Client)
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Client Company</label>
                  <input
                    type="text"
                    value={data.client.company}
                    onChange={(e) => updateClient("company", e.target.value)}
                    placeholder="Client Organization"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Client Contact Name</label>
                  <input
                    type="text"
                    value={data.client.name}
                    onChange={(e) => updateClient("name", e.target.value)}
                    placeholder="Contact Person"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Client Email</label>
                  <input
                    type="email"
                    value={data.client.email}
                    onChange={(e) => updateClient("email", e.target.value)}
                    placeholder="client@example.com"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Client Phone</label>
                  <input
                    type="text"
                    value={data.client.phone}
                    onChange={(e) => updateClient("phone", e.target.value)}
                    placeholder="+1 (555) 000-0000"
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Client Street Address</label>
                  <input
                    type="text"
                    value={data.client.address}
                    onChange={(e) => updateClient("address", e.target.value)}
                    placeholder="Client street address"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>City, State / Postal</label>
                  <input
                    type="text"
                    value={data.client.cityStateZip}
                    onChange={(e) => updateClient("cityStateZip", e.target.value)}
                    placeholder="City, State"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Country</label>
                  <input
                    type="text"
                    value={data.client.country}
                    onChange={(e) => updateClient("country", e.target.value)}
                    placeholder="Country"
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Client Tax ID / VAT</label>
                  <input
                    type="text"
                    value={data.client.taxId}
                    onChange={(e) => updateClient("taxId", e.target.value)}
                    placeholder="Optional Client Tax ID"
                    className={inputCls}
                  />
                </div>
              </div>
            </section>
          </>
        )}

        {section === "items" && (
          <>
            <section>
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB] mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                  Line Items ({data.items.length})
                </h2>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 bg-[#1D4ED8] text-white px-2.5 py-1 text-xs font-semibold hover:bg-[#1E40AF] rounded cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Item
                </button>
              </div>

              <div className="space-y-3">
                {data.items.map((item, idx) => {
                  const rowTotal =
                    Math.max(0, Number(item.quantity) || 0) *
                    Math.max(0, Number(item.unitPrice) || 0);
                  return (
                    <div
                      key={item.id}
                      className="border border-[#D1D5DB] bg-[#F9FAFB] p-3 rounded space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                          Item #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="text-xs font-semibold text-[#111827] mr-2 tabular-nums">
                            {formatMoney(rowTotal, data.currency)}
                          </span>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveItem(idx, -1)}
                            title="Move up"
                            className="p-1 border border-[#D1D5DB] bg-white text-[#4B5563] hover:text-[#111827] disabled:opacity-35 rounded cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === data.items.length - 1}
                            onClick={() => moveItem(idx, 1)}
                            title="Move down"
                            className="p-1 border border-[#D1D5DB] bg-white text-[#4B5563] hover:text-[#111827] disabled:opacity-35 rounded cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={data.items.length <= 1}
                            onClick={() => removeItem(item.id)}
                            title="Remove item"
                            className="p-1 border border-[#D1D5DB] bg-white text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-35 rounded cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className={labelCls}>Item / Service Description</label>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateItem(item.id, "description", e.target.value)
                          }
                          placeholder="e.g. Web Development Retainer"
                          className={inputCls}
                        />
                      </div>

                      {customization.showItemDetails && (
                        <div>
                          <label className={labelCls}>Additional Details (Optional)</label>
                          <input
                            type="text"
                            value={item.details}
                            onChange={(e) =>
                              updateItem(item.id, "details", e.target.value)
                            }
                            placeholder="Scope, milestone, or SKU notes"
                            className={inputCls}
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className={labelCls}>Qty</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(
                                item.id,
                                "quantity",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Unit</label>
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) =>
                              updateItem(item.id, "unit", e.target.value)
                            }
                            placeholder="hrs / pcs"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Unit Price</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateItem(
                                item.id,
                                "unitPrice",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addItem}
                className="mt-3 w-full flex items-center justify-center gap-1.5 border border-dashed border-[#9CA3AF] bg-white py-2 text-xs font-semibold text-[#374151] hover:border-[#1D4ED8] hover:text-[#1D4ED8] hover:bg-[#EFF6FF]/40 rounded transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Another Line Item
              </button>
            </section>

            {/* Taxes, Discounts & Adjustments */}
            <section>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB] mb-3">
                Taxes, Discounts & Totals
              </h2>

              <div className="space-y-3">
                {/* Tax row */}
                <div className="border border-[#E5E7EB] p-3 rounded">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer mb-2">
                    <input
                      type="checkbox"
                      checked={customization.showTax}
                      onChange={(e) =>
                        onChangeCustomization((p) => ({
                          ...p,
                          showTax: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 accent-[#1D4ED8]"
                    />
                    Include Tax / VAT / GST
                  </label>
                  {customization.showTax && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className={labelCls}>Tax Label</label>
                        <input
                          type="text"
                          value={data.taxLabel}
                          onChange={(e) =>
                            onChangeData((p) => ({ ...p, taxLabel: e.target.value }))
                          }
                          placeholder="Tax / VAT / GST"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Rate (%)</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          value={data.taxRate}
                          onChange={(e) =>
                            onChangeData((p) => ({
                              ...p,
                              taxRate: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Discount row */}
                <div className="border border-[#E5E7EB] p-3 rounded">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer mb-2">
                    <input
                      type="checkbox"
                      checked={customization.showDiscount}
                      onChange={(e) =>
                        onChangeCustomization((p) => ({
                          ...p,
                          showDiscount: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 accent-[#1D4ED8]"
                    />
                    Apply Discount
                  </label>
                  {customization.showDiscount && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className={labelCls}>Type</label>
                        <select
                          value={data.discountType}
                          onChange={(e) =>
                            onChangeData((p) => ({
                              ...p,
                              discountType: e.target.value as "percent" | "fixed",
                            }))
                          }
                          className={inputCls}
                        >
                          <option value="percent">Percentage (%)</option>
                          <option value="fixed">Fixed Amount</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Value</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={data.discountValue}
                          onChange={(e) =>
                            onChangeData((p) => ({
                              ...p,
                              discountValue: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Shipping & Amount Paid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="border border-[#E5E7EB] p-3 rounded">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer mb-2">
                      <input
                        type="checkbox"
                        checked={customization.showShipping}
                        onChange={(e) =>
                          onChangeCustomization((p) => ({
                            ...p,
                            showShipping: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 accent-[#1D4ED8]"
                      />
                      Shipping Fee
                    </label>
                    {customization.showShipping && (
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={data.shipping}
                        onChange={(e) =>
                          onChangeData((p) => ({
                            ...p,
                            shipping: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className={inputCls}
                      />
                    )}
                  </div>

                  <div className="border border-[#E5E7EB] p-3 rounded">
                    <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer mb-2">
                      <input
                        type="checkbox"
                        checked={customization.showAmountPaid}
                        onChange={(e) =>
                          onChangeCustomization((p) => ({
                            ...p,
                            showAmountPaid: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 accent-[#1D4ED8]"
                      />
                      Amount Paid
                    </label>
                    {customization.showAmountPaid && (
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={data.amountPaid}
                        onChange={(e) =>
                          onChangeData((p) => ({
                            ...p,
                            amountPaid: parseFloat(e.target.value) || 0,
                          }))
                        }
                        className={inputCls}
                      />
                    )}
                  </div>
                </div>

                {/* Live Summary Box */}
                <div className="border border-[#D1D5DB] bg-[#F9FAFB] p-3.5 rounded space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#4B5563]">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-medium">
                      {formatMoney(totals.subtotal, data.currency)}
                    </span>
                  </div>
                  {customization.showDiscount && totals.discountAmount > 0 && (
                    <div className="flex justify-between text-[#4B5563]">
                      <span>Discount</span>
                      <span className="tabular-nums">
                        -{formatMoney(totals.discountAmount, data.currency)}
                      </span>
                    </div>
                  )}
                  {customization.showTax && (
                    <div className="flex justify-between text-[#4B5563]">
                      <span>
                        {data.taxLabel || "Tax"} ({data.taxRate}%)
                      </span>
                      <span className="tabular-nums">
                        {formatMoney(totals.taxAmount, data.currency)}
                      </span>
                    </div>
                  )}
                  {customization.showShipping && totals.shippingAmount > 0 && (
                    <div className="flex justify-between text-[#4B5563]">
                      <span>Shipping</span>
                      <span className="tabular-nums">
                        {formatMoney(totals.shippingAmount, data.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#D1D5DB] text-sm font-bold text-[#111827]">
                    <span>
                      {customization.showAmountPaid ? "Balance Due" : "Total"}
                    </span>
                    <span className="tabular-nums text-[#1D4ED8]">
                      {formatMoney(
                        customization.showAmountPaid
                          ? totals.balanceDue
                          : totals.total,
                        data.currency
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {section === "notes" && (
          <section className="space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB]">
              Payment, Notes & Signatory
            </h2>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#374151]">
                  Payment Instructions / Bank Details
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-[#4B5563] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customization.showPaymentDetails}
                    onChange={(e) =>
                      onChangeCustomization((p) => ({
                        ...p,
                        showPaymentDetails: e.target.checked,
                      }))
                    }
                    className="accent-[#1D4ED8]"
                  />
                  Show
                </label>
              </div>
              <textarea
                rows={4}
                value={data.paymentDetails}
                onChange={(e) =>
                  onChangeData((p) => ({ ...p, paymentDetails: e.target.value }))
                }
                placeholder="Bank name, account number, IBAN, SWIFT, PayPal, or wire instructions..."
                className={inputCls}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#374151]">Notes</label>
                <label className="flex items-center gap-1.5 text-[11px] text-[#4B5563] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customization.showNotes}
                    onChange={(e) =>
                      onChangeCustomization((p) => ({
                        ...p,
                        showNotes: e.target.checked,
                      }))
                    }
                    className="accent-[#1D4ED8]"
                  />
                  Show
                </label>
              </div>
              <textarea
                rows={3}
                value={data.notes}
                onChange={(e) =>
                  onChangeData((p) => ({ ...p, notes: e.target.value }))
                }
                placeholder="Thank you note or delivery remark..."
                className={inputCls}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#374151]">
                  Terms & Conditions
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-[#4B5563] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={customization.showTerms}
                    onChange={(e) =>
                      onChangeCustomization((p) => ({
                        ...p,
                        showTerms: e.target.checked,
                      }))
                    }
                    className="accent-[#1D4ED8]"
                  />
                  Show
                </label>
              </div>
              <textarea
                rows={3}
                value={data.terms}
                onChange={(e) =>
                  onChangeData((p) => ({ ...p, terms: e.target.value }))
                }
                placeholder="Payment window, late fees, refund policy..."
                className={inputCls}
              />
            </div>

            <div className="border-t border-[#E5E7EB] pt-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer mb-3">
                <input
                  type="checkbox"
                  checked={customization.showSignature}
                  onChange={(e) =>
                    onChangeCustomization((p) => ({
                      ...p,
                      showSignature: e.target.checked,
                    }))
                  }
                  className="h-3.5 w-3.5 accent-[#1D4ED8]"
                />
                Include Authorized Signature Line
              </label>

              {customization.showSignature && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Signatory Name</label>
                    <input
                      type="text"
                      value={data.signatureName}
                      onChange={(e) =>
                        onChangeData((p) => ({ ...p, signatureName: e.target.value }))
                      }
                      placeholder="Full Name"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Title / Role</label>
                    <input
                      type="text"
                      value={data.signatureTitle}
                      onChange={(e) =>
                        onChangeData((p) => ({ ...p, signatureTitle: e.target.value }))
                      }
                      placeholder="Managing Director"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {section === "customize" && (
          <section className="space-y-5">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB] mb-3">
                Built-in Templates ({availableTemplates.length})
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {availableTemplates.map((tpl) => {
                  const active = customization.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        onChangeCustomization((p) => ({
                          ...p,
                          templateId: tpl.id as TemplateId,
                        }))
                      }
                      className={`text-left p-2.5 border rounded transition-colors cursor-pointer ${
                        active
                          ? "border-[#1D4ED8] bg-[#EFF6FF]"
                          : "border-[#D1D5DB] bg-white hover:bg-[#F9FAFB]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-semibold ${
                            active ? "text-[#1D4ED8]" : "text-[#111827]"
                          }`}
                        >
                          {tpl.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6B7280] mt-0.5">
                        {tpl.category}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Prominent Accent Color */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB] mb-3">
                Prominent Accent Color
              </h2>
              <div className="grid grid-cols-4 gap-2 mb-3">
                {ACCENT_PRESETS.map((swatch) => {
                  const selected =
                    customization.accentColor.toLowerCase() ===
                    swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      onClick={() =>
                        onChangeCustomization((p) => ({
                          ...p,
                          accentColor: swatch.hex,
                        }))
                      }
                      className={`flex items-center gap-2 p-2 border rounded text-left cursor-pointer ${
                        selected
                          ? "border-[#111827] bg-[#F3F4F6]"
                          : "border-[#D1D5DB] bg-white hover:bg-[#F9FAFB]"
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-[2px] border border-black/15"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="text-[11px] font-medium text-[#111827] truncate">
                        {swatch.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2.5">
                <input
                  type="color"
                  value={customization.accentColor}
                  onChange={(e) =>
                    onChangeCustomization((p) => ({
                      ...p,
                      accentColor: e.target.value,
                    }))
                  }
                  className="h-9 w-12 border border-[#D1D5DB] bg-white p-0.5 rounded cursor-pointer"
                />
                <input
                  type="text"
                  value={customization.accentColor}
                  onChange={(e) =>
                    onChangeCustomization((p) => ({
                      ...p,
                      accentColor: e.target.value,
                    }))
                  }
                  placeholder="#1D4ED8"
                  className={`${inputCls} max-w-[140px] font-mono uppercase`}
                />
                <span className="text-xs text-[#6B7280]">Custom hex color</span>
              </div>
            </div>

            {/* Typography & Density */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Typography</label>
                <div className="grid grid-cols-3 border border-[#D1D5DB] rounded overflow-hidden">
                  {(
                    [
                      { id: "sans", label: "Sans" },
                      { id: "serif", label: "Serif" },
                      { id: "mono", label: "Mono" },
                    ] as { id: FontChoice; label: string }[]
                  ).map((f, idx) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        onChangeCustomization((p) => ({ ...p, fontFamily: f.id }))
                      }
                      className={`py-1.5 text-xs font-semibold cursor-pointer ${
                        idx > 0 ? "border-l border-[#D1D5DB]" : ""
                      } ${
                        customization.fontFamily === f.id
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-white text-[#374151] hover:bg-[#F3F4F6]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className={labelCls}>Spacing Density</label>
                <div className="grid grid-cols-3 border border-[#D1D5DB] rounded overflow-hidden">
                  {(
                    [
                      { id: "compact", label: "Tight" },
                      { id: "standard", label: "Std" },
                      { id: "spacious", label: "Airy" },
                    ] as { id: DensityChoice; label: string }[]
                  ).map((d, idx) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        onChangeCustomization((p) => ({ ...p, density: d.id }))
                      }
                      className={`py-1.5 text-xs font-semibold cursor-pointer ${
                        idx > 0 ? "border-l border-[#D1D5DB]" : ""
                      } ${
                        customization.density === d.id
                          ? "bg-[#1D4ED8] text-white"
                          : "bg-white text-[#374151] hover:bg-[#F3F4F6]"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Watermark & Branding Control */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB] mb-3">
                Invoice Watermark
              </h2>
              <div className="border border-[#D1D5DB] bg-[#F9FAFB] p-3.5 rounded flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#111827]">
                      Remove InvoiceDesk Watermark
                    </span>
                    {!isPaidSubscriber ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] px-1.5 py-0.5 rounded">
                        <Lock className="h-2.5 w-2.5" />
                        Paid Plan
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] px-1.5 py-0.5 rounded">
                        <Check className="h-2.5 w-2.5" />
                        Unlocked
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6B7280] mt-1 leading-snug">
                    {isPaidSubscriber
                      ? "Hide the background InvoiceDesk watermark and footer line from your invoices."
                      : "Subscribe to Basic (200 PKR), Pro (399 PKR), or Premium (999 PKR) to remove the watermark."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!isPaidSubscriber) {
                      onRequestWatermarkRemoval();
                      return;
                    }
                    onChangeCustomization((p) => ({
                      ...p,
                      removeWatermark: !p.removeWatermark,
                    }));
                  }}
                  className={`shrink-0 px-3 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                    isPaidSubscriber && customization.removeWatermark
                      ? "bg-[#1D4ED8] text-white border-[#1D4ED8]"
                      : isPaidSubscriber
                      ? "bg-white text-[#111827] border-[#D1D5DB] hover:bg-[#F3F4F6]"
                      : "bg-[#111827] text-white border-[#111827] hover:bg-[#1D4ED8] hover:border-[#1D4ED8]"
                  }`}
                >
                  {isPaidSubscriber
                    ? customization.removeWatermark
                      ? "Removed"
                      : "Remove"
                    : "Upgrade"}
                </button>
              </div>
            </div>

            {/* Section Toggles */}
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#111827] pb-2 border-b border-[#E5E7EB] mb-3">
                Visible Fields & Sections
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ["showLogo", "Company Logo"],
                    ["showPoNumber", "PO Number"],
                    ["showItemDetails", "Line Item Details"],
                    ["showTax", "Tax Calculation"],
                    ["showDiscount", "Discount Row"],
                    ["showShipping", "Shipping Fee"],
                    ["showAmountPaid", "Amount Paid / Balance"],
                    ["showPaymentDetails", "Payment Details"],
                    ["showNotes", "Notes Block"],
                    ["showTerms", "Terms & Conditions"],
                    ["showSignature", "Signature Line"],
                  ] as [keyof InvoiceCustomization, string][]
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 text-xs text-[#374151] border border-[#E5E7EB] px-2.5 py-2 rounded bg-[#F9FAFB] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(customization[key])}
                      onChange={(e) =>
                        onChangeCustomization((p) => ({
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
          </section>
        )}
      </div>
    </div>
  );
};
