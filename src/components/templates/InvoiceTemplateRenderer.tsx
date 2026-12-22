"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  calculateInvoiceTotals,
  formatDateDisplay,
  formatMoney,
} from "@/lib/calculations";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/plans";
import {
  InvoiceCustomization,
  InvoiceData,
  InvoiceLineItem,
  InvoiceTotals,
  PartyInfo,
} from "@/types/invoice";

interface RendererProps {
  data: InvoiceData;
  customization: InvoiceCustomization;
  id?: string;
  canRemoveWatermark?: boolean;
  shareUrl?: string;
  editable?: boolean;
  onChangeData?: React.Dispatch<React.SetStateAction<InvoiceData>>;
  onChangeCustomization?: React.Dispatch<
    React.SetStateAction<InvoiceCustomization>
  >;
}

interface EditContextValue {
  editable: boolean;
  data: InvoiceData | null;
  onChangeData?: React.Dispatch<React.SetStateAction<InvoiceData>>;
  onChangeCustomization?: React.Dispatch<
    React.SetStateAction<InvoiceCustomization>
  >;
}

const InvoiceEditContext = createContext<EditContextValue>({
  editable: false,
  data: null,
});

function PaidStamp({ paidDate }: { paidDate?: string }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        top: "148px",
        right: "54px",
        zIndex: 4,
        pointerEvents: "none",
        userSelect: "none",
        transform: "rotate(-12deg)",
        border: "3px solid #15803D",
        padding: "6px 18px",
        borderRadius: "4px",
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        textAlign: "center",
      }}
    >
      <div
        style={{
          fontSize: "24px",
          fontWeight: 900,
          letterSpacing: "0.22em",
          color: "#15803D",
          lineHeight: 1,
        }}
      >
        PAID
      </div>
      {paidDate && (
        <div
          style={{
            fontSize: "9.5px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "#166534",
            marginTop: "3px",
            textTransform: "uppercase",
          }}
        >
          {formatDateDisplay(paidDate)}
        </div>
      )}
    </div>
  );
}

function InvoiceQrBadge({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 140,
      margin: 1,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc("");
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (!src) return null;

  return (
    <div
      style={{
        position: "absolute",
        right: "44px",
        bottom: "42px",
        zIndex: 3,
        backgroundColor: "#FFFFFF",
        border: "1px solid #E2E8F0",
        borderRadius: "4px",
        padding: "5px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "none",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={label}
        style={{ width: "62px", height: "62px", display: "block" }}
      />
      <span
        style={{
          fontSize: "8px",
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "#475569",
          marginTop: "3px",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function InvoiceWatermark({ accent }: { accent: string }) {
  return (
    <>
      {/* Subtle diagonal centerpiece emblem behind invoice content */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          userSelect: "none",
          overflow: "hidden",
          zIndex: 1,
        }}
      >
        <div
          style={{
            transform: "rotate(-28deg)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            opacity: 0.065,
            color: "#111827",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginBottom: "10px",
            }}
          >
            <svg
              width="38"
              height="38"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="square"
              strokeLinejoin="miter"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="8" y1="13" x2="16" y2="13" />
              <line x1="8" y1="17" x2="13" y2="17" />
              <line x1="8" y1="9" x2="10" y2="9" />
            </svg>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 800,
                letterSpacing: "0.22em",
                textTransform: "uppercase",
                lineHeight: 1,
              }}
            >
              {BRAND_NAME}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              width: "340px",
              marginBottom: "8px",
            }}
          >
            <div style={{ flex: 1, height: "1.5px", backgroundColor: "#111827" }} />
            <div
              style={{
                width: "7px",
                height: "7px",
                backgroundColor: accent,
                transform: "rotate(45deg)",
              }}
            />
            <div style={{ flex: 1, height: "1.5px", backgroundColor: "#111827" }} />
          </div>

          <div
            style={{
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.28em",
              textTransform: "uppercase",
            }}
          >
            GENERATED WITH {BRAND_NAME.toUpperCase()} · {BRAND_TAGLINE}
          </div>
        </div>
      </div>

      {/* Subtle architectural bottom attribution strip */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: "44px",
          right: "44px",
          bottom: "12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingTop: "6px",
          borderTop: "1px solid rgba(17, 24, 39, 0.08)",
          color: "#9CA3AF",
          fontSize: "9.5px",
          letterSpacing: "0.04em",
          pointerEvents: "none",
          userSelect: "none",
          zIndex: 3,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <svg
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="square"
            strokeLinejoin="miter"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="13" y2="17" />
          </svg>
          <span>
            Generated with <strong style={{ color: "#6B7280", fontWeight: 600 }}>{BRAND_NAME}</strong> — Invoice Generator
          </span>
        </div>
        <span style={{ textTransform: "uppercase", letterSpacing: "0.1em", fontSize: "8.5px" }}>
          {BRAND_NAME}
        </span>
      </div>
    </>
  );
}

function getFontStack(font: InvoiceCustomization["fontFamily"]): string {
  switch (font) {
    case "serif":
      return 'Georgia, "Times New Roman", Cambria, serif';
    case "mono":
      return '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace';
    default:
      return '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace("#", "").trim();
  if (cleaned.length !== 6) return `rgba(29, 78, 216, ${alpha})`;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(29, 78, 216, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function PartyLines({
  party,
  light = false,
  align = "left",
}: {
  party: PartyInfo;
  light?: boolean;
  align?: "left" | "right";
}) {
  const ctx = useContext(InvoiceEditContext);
  const primaryColor = light ? "#FFFFFF" : "#111827";
  const secondaryColor = light ? "rgba(255,255,255,0.82)" : "#4B5563";

  if (ctx.editable && ctx.onChangeData) {
    const role: "sender" | "client" =
      party === ctx.data?.sender ? "sender" : "client";
    const inputClass = light ? "inline-inv-input-light" : "inline-inv-input";
    const updateField = (field: keyof PartyInfo, val: string) => {
      ctx.onChangeData?.((prev) => ({
        ...prev,
        [role]: { ...prev[role], [field]: val },
      }));
    };

    return (
      <div
        style={{
          textAlign: align,
          lineHeight: 1.38,
          display: "flex",
          flexDirection: "column",
          gap: "2px",
          minWidth: "210px",
        }}
      >
        <input
          type="text"
          value={party.company}
          onChange={(e) => updateField("company", e.target.value)}
          placeholder={role === "sender" ? "Your Company Name" : "Client Company"}
          className={inputClass}
          style={{
            fontWeight: 700,
            fontSize: "13.5px",
            color: primaryColor,
            textAlign: align,
            width: "100%",
          }}
        />
        <input
          type="text"
          value={party.name}
          onChange={(e) => updateField("name", e.target.value)}
          placeholder={role === "sender" ? "Your Name" : "Client Contact Name"}
          className={inputClass}
          style={{ fontSize: "11.5px", color: secondaryColor, textAlign: align, width: "100%" }}
        />
        <input
          type="text"
          value={party.address}
          onChange={(e) => updateField("address", e.target.value)}
          placeholder="Street Address"
          className={inputClass}
          style={{ fontSize: "11.5px", color: secondaryColor, textAlign: align, width: "100%" }}
        />
        <input
          type="text"
          value={party.cityStateZip}
          onChange={(e) => updateField("cityStateZip", e.target.value)}
          placeholder="City, State / Postal Code"
          className={inputClass}
          style={{ fontSize: "11.5px", color: secondaryColor, textAlign: align, width: "100%" }}
        />
        <div
          style={{
            display: "flex",
            gap: "6px",
            justifyContent: align === "right" ? "flex-end" : "flex-start",
          }}
        >
          <input
            type="text"
            value={party.email}
            onChange={(e) => updateField("email", e.target.value)}
            placeholder="Email address"
            className={inputClass}
            style={{ fontSize: "11px", color: secondaryColor, textAlign: align, width: "55%" }}
          />
          <input
            type="text"
            value={party.phone}
            onChange={(e) => updateField("phone", e.target.value)}
            placeholder="Phone"
            className={inputClass}
            style={{ fontSize: "11px", color: secondaryColor, textAlign: align, width: "45%" }}
          />
        </div>
        <input
          type="text"
          value={party.taxId}
          onChange={(e) => updateField("taxId", e.target.value)}
          placeholder="Tax ID / VAT / NTN (optional)"
          className={inputClass}
          style={{ fontSize: "11px", color: secondaryColor, textAlign: align, width: "100%" }}
        />
      </div>
    );
  }

  const lines = [
    party.name && party.company ? party.name : "",
    party.address,
    party.cityStateZip,
    party.country,
    party.email,
    party.phone,
    party.website,
    party.taxId ? `Tax ID: ${party.taxId}` : "",
  ].filter(Boolean);

  const heading = party.company || party.name || "—";

  return (
    <div style={{ textAlign: align, lineHeight: 1.48 }}>
      <div
        style={{
          fontWeight: 700,
          fontSize: "13.5px",
          color: primaryColor,
          marginBottom: "3px",
        }}
      >
        {heading}
      </div>
      {lines.map((line, i) => (
        <div
          key={`${line}-${i}`}
          style={{ fontSize: "11.5px", color: secondaryColor }}
        >
          {line}
        </div>
      ))}
    </div>
  );
}

function LogoBlock({
  data,
  customization,
  maxHeight = 44,
}: {
  data: InvoiceData;
  customization: InvoiceCustomization;
  maxHeight?: number;
}) {
  const ctx = useContext(InvoiceEditContext);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024 * 1.5) {
      alert("Please choose a logo smaller than 1.5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        ctx.onChangeData?.((prev) => ({
          ...prev,
          sender: { ...prev.sender, logoDataUrl: reader.result as string },
        }));
        ctx.onChangeCustomization?.((prev) => ({ ...prev, showLogo: true }));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  if (ctx.editable && ctx.onChangeData) {
    if (!customization.showLogo) return null;
    return (
      <div style={{ marginBottom: "10px", display: "inline-block" }}>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleUpload}
          style={{ display: "none" }}
        />
        {data.sender.logoDataUrl ? (
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.sender.logoDataUrl}
              alt={data.sender.company || "Company Logo"}
              onClick={() => fileRef.current?.click()}
              title="Click to replace logo"
              style={{
                maxHeight: `${maxHeight}px`,
                maxWidth: "170px",
                objectFit: "contain",
                display: "block",
                cursor: "pointer",
              }}
            />
            <button
              type="button"
              onClick={() =>
                ctx.onChangeData?.((prev) => ({
                  ...prev,
                  sender: { ...prev.sender, logoDataUrl: "" },
                }))
              }
              title="Remove logo"
              style={{
                fontSize: "10px",
                padding: "2px 6px",
                border: "1px solid rgba(148,163,184,0.6)",
                backgroundColor: "#FFFFFF",
                color: "#B91C1C",
                borderRadius: "3px",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              ×
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            style={{
              height: "44px",
              padding: "0 14px",
              border: "1px dashed rgba(148,163,184,0.85)",
              backgroundColor: "rgba(248,250,252,0.7)",
              color: "#475569",
              fontSize: "11px",
              fontWeight: 600,
              borderRadius: "4px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            + Add Your Logo
          </button>
        )}
      </div>
    );
  }

  if (!customization.showLogo || !data.sender.logoDataUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={data.sender.logoDataUrl}
      alt={data.sender.company || "Company Logo"}
      style={{
        maxHeight: `${maxHeight}px`,
        maxWidth: "170px",
        objectFit: "contain",
        display: "block",
        marginBottom: "8px",
      }}
    />
  );
}

interface TableVariantProps {
  data: InvoiceData;
  customization: InvoiceCustomization;
  accent: string;
  cellPad: string;
  variant:
    | "classic"
    | "filled-header"
    | "minimal-lines"
    | "striped"
    | "grid-bordered"
    | "dark-header"
    | "double-rule";
}

function ItemsTable({
  data,
  customization,
  accent,
  cellPad,
  variant,
}: TableVariantProps) {
  const headerStyles: Record<TableVariantProps["variant"], React.CSSProperties> = {
    classic: {
      borderTop: `2px solid ${accent}`,
      borderBottom: `1px solid ${accent}`,
      backgroundColor: hexToRgba(accent, 0.05),
      color: "#111827",
    },
    "filled-header": {
      backgroundColor: accent,
      color: "#FFFFFF",
    },
    "minimal-lines": {
      borderBottom: "2px solid #111827",
      color: "#111827",
      backgroundColor: "transparent",
    },
    striped: {
      backgroundColor: "#F3F4F6",
      borderTop: "1px solid #D1D5DB",
      borderBottom: "1px solid #D1D5DB",
      color: "#111827",
    },
    "grid-bordered": {
      backgroundColor: "#F8FAFC",
      border: "1px solid #CBD5E1",
      color: "#0F172A",
    },
    "dark-header": {
      backgroundColor: "#111827",
      color: "#FFFFFF",
    },
    "double-rule": {
      borderTop: "3px double #111827",
      borderBottom: "1px solid #111827",
      color: "#111827",
      backgroundColor: "transparent",
    },
  };

  const ctx = useContext(InvoiceEditContext);
  const isGrid = variant === "grid-bordered";
  const isStriped = variant === "striped";

  const updateItem = (
    id: string,
    field: keyof InvoiceLineItem,
    value: string | number
  ) => {
    ctx.onChangeData?.((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === id ? { ...it, [field]: value } : it
      ),
    }));
  };

  const addItem = () => {
    ctx.onChangeData?.((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          description: "",
          details: "",
          quantity: 1,
          unit: "hrs",
          unitPrice: 0,
        },
      ],
    }));
  };

  const removeItem = (id: string) => {
    ctx.onChangeData?.((prev) =>
      prev.items.length <= 1
        ? prev
        : { ...prev, items: prev.items.filter((it) => it.id !== id) }
    );
  };

  const moveItem = (index: number, delta: -1 | 1) => {
    ctx.onChangeData?.((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.items.length) return prev;
      const copy = [...prev.items];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, items: copy };
    });
  };

  return (
    <div>
    <table
      style={{
        width: "100%",
        borderCollapse: "collapse",
        fontSize: "12px",
        tableLayout: "fixed",
      }}
    >
      <thead>
        <tr style={headerStyles[variant]}>
          <th
            style={{
              textAlign: "left",
              padding: cellPad,
              width: ctx.editable ? "44%" : "48%",
              fontWeight: 600,
              fontSize: "10.5px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              border: isGrid ? "1px solid #CBD5E1" : undefined,
            }}
          >
            Description
          </th>
          <th
            style={{
              textAlign: "right",
              padding: cellPad,
              width: ctx.editable ? "16%" : "14%",
              fontWeight: 600,
              fontSize: "10.5px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              border: isGrid ? "1px solid #CBD5E1" : undefined,
            }}
          >
            Qty
          </th>
          <th
            style={{
              textAlign: "right",
              padding: cellPad,
              width: "18%",
              fontWeight: 600,
              fontSize: "10.5px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              border: isGrid ? "1px solid #CBD5E1" : undefined,
            }}
          >
            Unit Price
          </th>
          <th
            style={{
              textAlign: "right",
              padding: cellPad,
              width: ctx.editable ? "22%" : "19%",
              fontWeight: 600,
              fontSize: "10.5px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              border: isGrid ? "1px solid #CBD5E1" : undefined,
            }}
          >
            Amount
          </th>
        </tr>
      </thead>
      <tbody>
        {data.items.map((item, idx) => {
          const lineTotal =
            Math.max(0, Number(item.quantity) || 0) *
            Math.max(0, Number(item.unitPrice) || 0);
          return (
            <tr
              key={item.id}
              className={ctx.editable ? "group" : undefined}
              style={{
                backgroundColor:
                  isStriped && idx % 2 === 1 ? "#F9FAFB" : "transparent",
                borderBottom: isGrid ? undefined : "1px solid #E5E7EB",
              }}
            >
              <td
                style={{
                  padding: cellPad,
                  verticalAlign: "top",
                  border: isGrid ? "1px solid #CBD5E1" : undefined,
                  wordBreak: "break-word",
                }}
              >
                {ctx.editable ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.id, "description", e.target.value)
                      }
                      placeholder="Item or service description..."
                      className="inline-inv-input"
                      style={{ fontWeight: 600, color: "#111827", width: "100%" }}
                    />
                    {customization.showItemDetails && (
                      <input
                        type="text"
                        value={item.details}
                        onChange={(e) =>
                          updateItem(item.id, "details", e.target.value)
                        }
                        placeholder="Optional item details..."
                        className="inline-inv-input"
                        style={{ fontSize: "11px", color: "#6B7280", width: "100%" }}
                      />
                    )}
                  </div>
                ) : (
                  <>
                    <div style={{ fontWeight: 600, color: "#111827" }}>
                      {item.description || "Untitled Line Item"}
                    </div>
                    {customization.showItemDetails && item.details && (
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#6B7280",
                          marginTop: "2px",
                          lineHeight: 1.4,
                        }}
                      >
                        {item.details}
                      </div>
                    )}
                  </>
                )}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: "right",
                  verticalAlign: "top",
                  color: "#374151",
                  fontVariantNumeric: "tabular-nums",
                  border: isGrid ? "1px solid #CBD5E1" : undefined,
                }}
              >
                {ctx.editable ? (
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "3px" }}>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(item.id, "quantity", parseFloat(e.target.value) || 0)
                      }
                      className="inline-inv-input"
                      style={{ width: "44px", textAlign: "right" }}
                    />
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) => updateItem(item.id, "unit", e.target.value)}
                      placeholder="unit"
                      className="inline-inv-input"
                      style={{ width: "36px", textAlign: "left", fontSize: "10.5px", color: "#6B7280" }}
                    />
                  </div>
                ) : (
                  <>
                    {item.quantity}
                    {item.unit ? (
                      <span style={{ color: "#6B7280", fontSize: "10.5px" }}>
                        {" "}
                        {item.unit}
                      </span>
                    ) : null}
                  </>
                )}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: "right",
                  verticalAlign: "top",
                  color: "#374151",
                  fontVariantNumeric: "tabular-nums",
                  border: isGrid ? "1px solid #CBD5E1" : undefined,
                }}
              >
                {ctx.editable ? (
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={item.unitPrice}
                    onChange={(e) =>
                      updateItem(item.id, "unitPrice", parseFloat(e.target.value) || 0)
                    }
                    className="inline-inv-input"
                    style={{ width: "84px", textAlign: "right" }}
                  />
                ) : (
                  formatMoney(item.unitPrice, data.currency)
                )}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: "right",
                  verticalAlign: "top",
                  fontWeight: 600,
                  color: "#111827",
                  fontVariantNumeric: "tabular-nums",
                  border: isGrid ? "1px solid #CBD5E1" : undefined,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "6px" }}>
                  <span>{formatMoney(lineTotal, data.currency)}</span>
                  {ctx.editable && (
                    <span className="inline-flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        title="Move up"
                        style={{
                          fontSize: "10px",
                          padding: "0 4px",
                          border: "1px solid #CBD5E1",
                          background: "#FFF",
                          color: "#334155",
                          borderRadius: "2px",
                          cursor: idx === 0 ? "default" : "pointer",
                          opacity: idx === 0 ? 0.35 : 1,
                        }}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === data.items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        title="Move down"
                        style={{
                          fontSize: "10px",
                          padding: "0 4px",
                          border: "1px solid #CBD5E1",
                          background: "#FFF",
                          color: "#334155",
                          borderRadius: "2px",
                          cursor: idx === data.items.length - 1 ? "default" : "pointer",
                          opacity: idx === data.items.length - 1 ? 0.35 : 1,
                        }}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        disabled={data.items.length <= 1}
                        onClick={() => removeItem(item.id)}
                        title="Delete line item"
                        style={{
                          fontSize: "10px",
                          padding: "0 4px",
                          border: "1px solid #FECACA",
                          background: "#FEF2F2",
                          color: "#B91C1C",
                          borderRadius: "2px",
                          cursor: data.items.length <= 1 ? "default" : "pointer",
                          opacity: data.items.length <= 1 ? 0.35 : 1,
                        }}
                      >
                        ×
                      </button>
                    </span>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
    {ctx.editable && (
      <div style={{ marginTop: "8px" }}>
        <button
          type="button"
          onClick={addItem}
          style={{
            padding: "5px 11px",
            fontSize: "11px",
            fontWeight: 600,
            color: accent,
            backgroundColor: hexToRgba(accent, 0.06),
            border: `1px dashed ${accent}`,
            borderRadius: "4px",
            cursor: "pointer",
          }}
        >
          + Add Line Item
        </button>
      </div>
    )}
    </div>
  );
}

function TotalsBlock({
  data,
  customization,
  totals,
  accent,
  styleVariant = "standard",
}: {
  data: InvoiceData;
  customization: InvoiceCustomization;
  totals: InvoiceTotals;
  accent: string;
  styleVariant?: "standard" | "tinted" | "solid-total" | "boxed" | "minimal";
}) {
  const ctx = useContext(InvoiceEditContext);

  const containerStyle: React.CSSProperties =
    styleVariant === "boxed"
      ? {
          border: "1px solid #CBD5E1",
          padding: "14px 16px",
          backgroundColor: "#F8FAFC",
        }
      : styleVariant === "tinted"
      ? {
          backgroundColor: hexToRgba(accent, 0.06),
          borderLeft: `3px solid ${accent}`,
          padding: "14px 16px",
        }
      : {};

  if (ctx.editable && ctx.onChangeData && ctx.onChangeCustomization) {
    const miniBtn: React.CSSProperties = {
      fontSize: "10.5px",
      fontWeight: 600,
      color: accent,
      background: "transparent",
      border: "none",
      padding: "2px 4px",
      cursor: "pointer",
    };

    return (
      <div style={{ width: "310px", ...containerStyle }}>
        {/* Subtotal */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "5px 0",
            fontSize: "12px",
            color: "#374151",
          }}
        >
          <span>Subtotal</span>
          <span style={{ fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
            {formatMoney(totals.subtotal, data.currency)}
          </span>
        </div>

        {/* Discount inline */}
        {customization.showDiscount && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "4px 0",
              fontSize: "12px",
              color: "#4B5563",
              gap: "6px",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <span>Discount</span>
              <input
                type="number"
                min={0}
                step="any"
                value={data.discountValue}
                onChange={(e) =>
                  ctx.onChangeData?.((p) => ({
                    ...p,
                    discountValue: parseFloat(e.target.value) || 0,
                  }))
                }
                className="inline-inv-input"
                style={{ width: "48px", textAlign: "right", border: "1px solid #E2E8F0" }}
              />
              <button
                type="button"
                onClick={() =>
                  ctx.onChangeData?.((p) => ({
                    ...p,
                    discountType: p.discountType === "percent" ? "fixed" : "percent",
                  }))
                }
                title="Switch between % and fixed amount"
                style={{
                  fontSize: "10px",
                  padding: "1px 5px",
                  border: "1px solid #CBD5E1",
                  background: "#FFF",
                  borderRadius: "2px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                {data.discountType === "percent" ? "%" : data.currency}
              </button>
              <button
                type="button"
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showDiscount: false }))
                }
                title="Remove discount"
                style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
              >
                ×
              </button>
            </span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              -{formatMoney(totals.discountAmount, data.currency)}
            </span>
          </div>
        )}

        {/* Tax / GST inline */}
        {customization.showTax && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "4px 0",
              fontSize: "12px",
              color: "#374151",
              gap: "6px",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <input
                type="text"
                value={data.taxLabel}
                onChange={(e) =>
                  ctx.onChangeData?.((p) => ({ ...p, taxLabel: e.target.value }))
                }
                placeholder="Tax / GST"
                className="inline-inv-input"
                style={{ width: "54px" }}
              />
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={data.taxRate}
                onChange={(e) =>
                  ctx.onChangeData?.((p) => ({
                    ...p,
                    taxRate: parseFloat(e.target.value) || 0,
                  }))
                }
                className="inline-inv-input"
                style={{ width: "44px", textAlign: "right", border: "1px solid #E2E8F0" }}
              />
              <span style={{ fontSize: "11px", color: "#6B7280" }}>%</span>
              <button
                type="button"
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showTax: false }))
                }
                title="Remove tax"
                style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
              >
                ×
              </button>
            </span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {formatMoney(totals.taxAmount, data.currency)}
            </span>
          </div>
        )}

        {/* Shipping inline */}
        {customization.showShipping && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "4px 0",
              fontSize: "12px",
              color: "#374151",
              gap: "6px",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <span>Shipping</span>
              <button
                type="button"
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showShipping: false }))
                }
                title="Remove shipping"
                style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
              >
                ×
              </button>
            </span>
            <input
              type="number"
              min={0}
              step="any"
              value={data.shipping}
              onChange={(e) =>
                ctx.onChangeData?.((p) => ({
                  ...p,
                  shipping: parseFloat(e.target.value) || 0,
                }))
              }
              className="inline-inv-input"
              style={{ width: "80px", textAlign: "right", border: "1px solid #E2E8F0" }}
            />
          </div>
        )}

        {/* Quick add row for hidden adjustments */}
        {(!customization.showDiscount ||
          !customization.showTax ||
          !customization.showShipping ||
          !customization.showAmountPaid) && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "6px",
              padding: "5px 0 2px 0",
            }}
          >
            {!customization.showDiscount && (
              <button
                type="button"
                style={miniBtn}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showDiscount: true }))
                }
              >
                + Discount
              </button>
            )}
            {!customization.showTax && (
              <button
                type="button"
                style={miniBtn}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showTax: true }))
                }
              >
                + Tax / GST
              </button>
            )}
            {!customization.showShipping && (
              <button
                type="button"
                style={miniBtn}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showShipping: true }))
                }
              >
                + Shipping
              </button>
            )}
            {!customization.showAmountPaid && (
              <button
                type="button"
                style={miniBtn}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showAmountPaid: true }))
                }
              >
                + Amount Paid
              </button>
            )}
          </div>
        )}

        {/* Total */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: "8px",
            padding:
              styleVariant === "solid-total" ? "10px 12px" : "10px 0 4px 0",
            backgroundColor:
              styleVariant === "solid-total" ? accent : "transparent",
            color: styleVariant === "solid-total" ? "#FFFFFF" : "#111827",
            borderTop:
              styleVariant === "solid-total"
                ? "none"
                : `2px solid ${styleVariant === "minimal" ? "#111827" : accent}`,
            fontWeight: 700,
            fontSize: "14.5px",
          }}
        >
          <span>Total</span>
          <span
            style={{
              fontVariantNumeric: "tabular-nums",
              color:
                styleVariant === "solid-total"
                  ? "#FFFFFF"
                  : styleVariant === "minimal"
                  ? accent
                  : "#111827",
            }}
          >
            {formatMoney(totals.total, data.currency)}
          </span>
        </div>

        {/* Amount Paid & Balance Due */}
        {customization.showAmountPaid && (
          <>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "6px 0 3px 0",
                fontSize: "12px",
                color: "#4B5563",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <span>Amount Paid</span>
                <button
                  type="button"
                  onClick={() =>
                    ctx.onChangeCustomization?.((p) => ({
                      ...p,
                      showAmountPaid: false,
                    }))
                  }
                  title="Remove amount paid"
                  style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
                >
                  ×
                </button>
              </span>
              <input
                type="number"
                min={0}
                step="any"
                value={data.amountPaid}
                onChange={(e) =>
                  ctx.onChangeData?.((p) => ({
                    ...p,
                    amountPaid: parseFloat(e.target.value) || 0,
                  }))
                }
                className="inline-inv-input"
                style={{ width: "80px", textAlign: "right", border: "1px solid #E2E8F0" }}
              />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "6px 0 0 0",
                fontSize: "13px",
                fontWeight: 700,
                color: accent,
                borderTop: "1px solid #E5E7EB",
              }}
            >
              <span>Balance Due</span>
              <span style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatMoney(totals.balanceDue, data.currency)}
              </span>
            </div>
          </>
        )}
      </div>
    );
  }

  const rows: { label: string; value: string; subtle?: boolean }[] = [
    { label: "Subtotal", value: formatMoney(totals.subtotal, data.currency) },
  ];

  if (customization.showDiscount && totals.discountAmount > 0) {
    const suffix =
      data.discountType === "percent" ? ` (${data.discountValue}%)` : "";
    rows.push({
      label: `Discount${suffix}`,
      value: `-${formatMoney(totals.discountAmount, data.currency)}`,
      subtle: true,
    });
  }

  if (customization.showTax) {
    rows.push({
      label: `${data.taxLabel || "Tax"} (${data.taxRate || 0}%)`,
      value: formatMoney(totals.taxAmount, data.currency),
    });
  }

  if (customization.showShipping && totals.shippingAmount > 0) {
    rows.push({
      label: "Shipping / Handling",
      value: formatMoney(totals.shippingAmount, data.currency),
    });
  }

  return (
    <div style={{ width: "280px", ...containerStyle }}>
      {rows.map((r) => (
        <div
          key={r.label}
          style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "5px 0",
            fontSize: "12px",
            color: r.subtle ? "#6B7280" : "#374151",
            borderBottom:
              styleVariant === "minimal" ? "1px solid #F3F4F6" : "none",
          }}
        >
          <span>{r.label}</span>
          <span style={{ fontWeight: 500, fontVariantNumeric: "tabular-nums" }}>
            {r.value}
          </span>
        </div>
      ))}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "8px",
          padding:
            styleVariant === "solid-total" ? "10px 12px" : "10px 0 4px 0",
          backgroundColor:
            styleVariant === "solid-total" ? accent : "transparent",
          color: styleVariant === "solid-total" ? "#FFFFFF" : "#111827",
          borderTop:
            styleVariant === "solid-total"
              ? "none"
              : `2px solid ${styleVariant === "minimal" ? "#111827" : accent}`,
          fontWeight: 700,
          fontSize: "14.5px",
        }}
      >
        <span>Total</span>
        <span
          style={{
            fontVariantNumeric: "tabular-nums",
            color:
              styleVariant === "solid-total"
                ? "#FFFFFF"
                : styleVariant === "minimal"
                ? accent
                : "#111827",
          }}
        >
          {formatMoney(totals.total, data.currency)}
        </span>
      </div>

      {customization.showAmountPaid && (
        <>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "6px 0 3px 0",
              fontSize: "12px",
              color: "#4B5563",
            }}
          >
            <span>Amount Paid</span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              -{formatMoney(totals.amountPaid, data.currency)}
            </span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "6px 0 0 0",
              fontSize: "13px",
              fontWeight: 700,
              color: accent,
              borderTop: "1px solid #E5E7EB",
            }}
          >
            <span>Balance Due</span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {formatMoney(totals.balanceDue, data.currency)}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function FooterSections({
  data,
  customization,
  accent,
}: {
  data: InvoiceData;
  customization: InvoiceCustomization;
  accent: string;
}) {
  const ctx = useContext(InvoiceEditContext);

  if (ctx.editable && ctx.onChangeData && ctx.onChangeCustomization) {
    const showPay = customization.showPaymentDetails;
    const showNotes = customization.showNotes;
    const showTerms = customization.showTerms;
    const showSig = customization.showSignature;
    const addBtnStyle: React.CSSProperties = {
      fontSize: "10.5px",
      fontWeight: 600,
      color: accent,
      background: "transparent",
      border: `1px dashed ${accent}`,
      borderRadius: "3px",
      padding: "2px 7px",
      cursor: "pointer",
    };

    return (
      <div
        style={{
          marginTop: "24px",
          paddingTop: "16px",
          borderTop: "1px solid #E5E7EB",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              showPay && (showNotes || showTerms) ? "1fr 1fr" : "1fr",
            gap: "20px",
          }}
        >
          {showPay && (
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "4px",
                }}
              >
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: accent,
                  }}
                >
                  Payment Details
                </span>
                <button
                  type="button"
                  onClick={() =>
                    ctx.onChangeCustomization?.((p) => ({
                      ...p,
                      showPaymentDetails: false,
                    }))
                  }
                  style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
                  title="Hide payment details"
                >
                  ×
                </button>
              </div>
              <textarea
                rows={4}
                value={data.paymentDetails}
                onChange={(e) =>
                  ctx.onChangeData?.((p) => ({
                    ...p,
                    paymentDetails: e.target.value,
                  }))
                }
                placeholder="Bank name, Account No, IBAN, EasyPaisa, or payment instructions..."
                className="inline-inv-input"
                style={{
                  fontSize: "11px",
                  color: "#374151",
                  lineHeight: 1.45,
                  width: "100%",
                  resize: "vertical",
                }}
              />
            </div>
          )}

          {(showNotes || showTerms) && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {showNotes && (
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: "4px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: "#374151",
                      }}
                    >
                      Notes
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        ctx.onChangeCustomization?.((p) => ({
                          ...p,
                          showNotes: false,
                        }))
                      }
                      style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
                      title="Hide notes"
                    >
                      ×
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={data.notes}
                    onChange={(e) =>
                      ctx.onChangeData?.((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder="Add thank-you note or delivery remarks..."
                    className="inline-inv-input"
                    style={{
                      fontSize: "11px",
                      color: "#4B5563",
                      lineHeight: 1.45,
                      width: "100%",
                      resize: "vertical",
                    }}
                  />
                </div>
              )}

              {showTerms && (
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: "4px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: "#374151",
                      }}
                    >
                      Terms & Conditions
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        ctx.onChangeCustomization?.((p) => ({
                          ...p,
                          showTerms: false,
                        }))
                      }
                      style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
                      title="Hide terms"
                    >
                      ×
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={data.terms}
                    onChange={(e) =>
                      ctx.onChangeData?.((p) => ({ ...p, terms: e.target.value }))
                    }
                    placeholder="Payment due window, late fee terms..."
                    className="inline-inv-input"
                    style={{
                      fontSize: "11px",
                      color: "#6B7280",
                      lineHeight: 1.45,
                      width: "100%",
                      resize: "vertical",
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {showSig && (
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: "6px",
            }}
          >
            <div style={{ width: "220px", textAlign: "left" }}>
              <div
                style={{
                  borderBottom: "1px solid #374151",
                  height: "24px",
                  marginBottom: "6px",
                  display: "flex",
                  justifyContent: "flex-end",
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    ctx.onChangeCustomization?.((p) => ({
                      ...p,
                      showSignature: false,
                    }))
                  }
                  style={{ fontSize: "11px", color: "#9CA3AF", border: "none", background: "none", cursor: "pointer" }}
                  title="Hide signature"
                >
                  ×
                </button>
              </div>
              <input
                type="text"
                value={data.signatureName}
                onChange={(e) =>
                  ctx.onChangeData?.((p) => ({
                    ...p,
                    signatureName: e.target.value,
                  }))
                }
                placeholder="Authorized Signatory Name"
                className="inline-inv-input"
                style={{ fontSize: "12px", fontWeight: 600, color: "#111827", width: "100%" }}
              />
              <input
                type="text"
                value={data.signatureTitle}
                onChange={(e) =>
                  ctx.onChangeData?.((p) => ({
                    ...p,
                    signatureTitle: e.target.value,
                  }))
                }
                placeholder="Title / Role"
                className="inline-inv-input"
                style={{ fontSize: "10.5px", color: "#6B7280", width: "100%" }}
              />
            </div>
          </div>
        )}

        {(!showPay || !showNotes || !showTerms || !showSig) && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {!showPay && (
              <button
                type="button"
                style={addBtnStyle}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({
                    ...p,
                    showPaymentDetails: true,
                  }))
                }
              >
                + Payment Details
              </button>
            )}
            {!showNotes && (
              <button
                type="button"
                style={addBtnStyle}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showNotes: true }))
                }
              >
                + Notes
              </button>
            )}
            {!showTerms && (
              <button
                type="button"
                style={addBtnStyle}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({ ...p, showTerms: true }))
                }
              >
                + Terms
              </button>
            )}
            {!showSig && (
              <button
                type="button"
                style={addBtnStyle}
                onClick={() =>
                  ctx.onChangeCustomization?.((p) => ({
                    ...p,
                    showSignature: true,
                  }))
                }
              >
                + Signature
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  const hasPayment = customization.showPaymentDetails && data.paymentDetails.trim();
  const hasNotes = customization.showNotes && data.notes.trim();
  const hasTerms = customization.showTerms && data.terms.trim();
  const hasSig =
    customization.showSignature &&
    (data.signatureName.trim() || data.signatureTitle.trim());

  if (!hasPayment && !hasNotes && !hasTerms && !hasSig) return null;

  return (
    <div
      style={{
        marginTop: "28px",
        paddingTop: "18px",
        borderTop: "1px solid #E5E7EB",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: hasPayment && (hasNotes || hasTerms) ? "1fr 1fr" : "1fr",
          gap: "24px",
        }}
      >
        {hasPayment && (
          <div>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: accent,
                marginBottom: "5px",
              }}
            >
              Payment Details
            </div>
            <div
              style={{
                fontSize: "11px",
                color: "#374151",
                whiteSpace: "pre-line",
                lineHeight: 1.5,
              }}
            >
              {data.paymentDetails}
            </div>
          </div>
        )}

        {(hasNotes || hasTerms) && (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {hasNotes && (
              <div>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: "#374151",
                    marginBottom: "4px",
                  }}
                >
                  Notes
                </div>
                <div
                  style={{
                    fontSize: "11px",
                    color: "#4B5563",
                    whiteSpace: "pre-line",
                    lineHeight: 1.5,
                  }}
                >
                  {data.notes}
                </div>
              </div>
            )}

            {hasTerms && (
              <div>
                <div
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: "#374151",
                    marginBottom: "4px",
                  }}
                >
                  Terms & Conditions
                </div>
                <div
                  style={{
                    fontSize: "11px",
                    color: "#6B7280",
                    whiteSpace: "pre-line",
                    lineHeight: 1.45,
                  }}
                >
                  {data.terms}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {hasSig && (
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "12px",
          }}
        >
          <div style={{ width: "220px", textAlign: "left" }}>
            <div
              style={{
                borderBottom: "1px solid #374151",
                height: "28px",
                marginBottom: "6px",
              }}
            />
            <div style={{ fontSize: "12px", fontWeight: 600, color: "#111827" }}>
              {data.signatureName || "Authorized Signatory"}
            </div>
            {data.signatureTitle && (
              <div style={{ fontSize: "10.5px", color: "#6B7280" }}>
                {data.signatureTitle}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MetaRows({
  data,
  customization,
  light = false,
  align = "right",
}: {
  data: InvoiceData;
  customization: InvoiceCustomization;
  light?: boolean;
  align?: "left" | "right";
}) {
  const ctx = useContext(InvoiceEditContext);
  const labelColor = light ? "rgba(255,255,255,0.72)" : "#6B7280";
  const valColor = light ? "#FFFFFF" : "#111827";

  if (ctx.editable && ctx.onChangeData) {
    const inputClass = light ? "inline-inv-input-light" : "inline-inv-input";
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        {[
          {
            label: "Invoice #",
            type: "text" as const,
            value: data.invoiceNumber,
            placeholder: "INV-2026-001",
            onChange: (v: string) =>
              ctx.onChangeData?.((p) => ({ ...p, invoiceNumber: v })),
          },
          {
            label: "Issue Date",
            type: "date" as const,
            value: data.issueDate,
            placeholder: "",
            onChange: (v: string) =>
              ctx.onChangeData?.((p) => ({ ...p, issueDate: v })),
          },
          {
            label: "Due Date",
            type: "date" as const,
            value: data.dueDate,
            placeholder: "",
            onChange: (v: string) =>
              ctx.onChangeData?.((p) => ({ ...p, dueDate: v })),
          },
          {
            label: "Terms",
            type: "text" as const,
            value: data.paymentTerms,
            placeholder: "Net 14",
            onChange: (v: string) =>
              ctx.onChangeData?.((p) => ({ ...p, paymentTerms: v })),
          },
          ...(customization.showPoNumber
            ? [
                {
                  label: "PO Number",
                  type: "text" as const,
                  value: data.poNumber,
                  placeholder: "PO-0001",
                  onChange: (v: string) =>
                    ctx.onChangeData?.((p) => ({ ...p, poNumber: v })),
                },
              ]
            : []),
        ].map((row) => (
          <div
            key={row.label}
            style={{
              display: "flex",
              justifyContent: align === "right" ? "flex-end" : "space-between",
              alignItems: "center",
              gap: "10px",
              fontSize: "11.5px",
            }}
          >
            <span style={{ color: labelColor, whiteSpace: "nowrap" }}>
              {row.label}:
            </span>
            <input
              type={row.type}
              value={row.value}
              placeholder={row.placeholder}
              onChange={(e) => row.onChange(e.target.value)}
              className={inputClass}
              style={{
                color: valColor,
                fontWeight: 600,
                fontVariantNumeric: "tabular-nums",
                width: "122px",
                textAlign: "right",
              }}
            />
          </div>
        ))}
      </div>
    );
  }

  const entries: [string, string][] = [
    ["Invoice #", data.invoiceNumber || "—"],
    ["Issue Date", formatDateDisplay(data.issueDate)],
    ["Due Date", formatDateDisplay(data.dueDate)],
  ];
  if (data.paymentTerms) entries.push(["Terms", data.paymentTerms]);
  if (customization.showPoNumber && data.poNumber) {
    entries.push(["PO Number", data.poNumber]);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      {entries.map(([label, val]) => (
        <div
          key={label}
          style={{
            display: "flex",
            justifyContent: align === "right" ? "flex-end" : "space-between",
            gap: "14px",
            fontSize: "11.5px",
          }}
        >
          <span style={{ color: labelColor }}>{label}:</span>
          <span
            style={{
              color: valColor,
              fontWeight: 600,
              fontVariantNumeric: "tabular-nums",
              minWidth: "96px",
              textAlign: "right",
            }}
          >
            {val}
          </span>
        </div>
      ))}
    </div>
  );
}

export const InvoiceTemplateRenderer: React.FC<RendererProps> = ({
  data,
  customization,
  id,
  canRemoveWatermark = false,
  shareUrl,
  editable = false,
  onChangeData,
  onChangeCustomization,
}) => {
  const showWatermark = !(canRemoveWatermark && customization.removeWatermark);
  const totals = calculateInvoiceTotals(data, customization);
  const qrPayload =
    data.qrValue?.trim() ||
    shareUrl?.trim() ||
    `${data.documentTitle || "INVOICE"} ${data.invoiceNumber} | ${
      data.sender.company || data.sender.name || "InvoiceDesk"
    } | Total: ${formatMoney(totals.total, data.currency)}`;
  const qrLabel = data.qrValue?.trim()
    ? "Scan to Pay"
    : shareUrl?.trim()
    ? "Scan to Verify"
    : "Invoice QR";
  const accent = customization.accentColor || "#1D4ED8";
  const fontFamily = getFontStack(customization.fontFamily);
  const cellPad =
    customization.density === "compact"
      ? "7px 9px"
      : customization.density === "spacious"
      ? "13px 12px"
      : "10px 10px";
  const pagePad =
    customization.density === "compact"
      ? "34px 38px 46px 38px"
      : customization.density === "spacious"
      ? "52px 52px 58px 52px"
      : "44px 46px 52px 46px";

  const sheetBase: React.CSSProperties = {
    width: "794px",
    minHeight: "1123px",
    backgroundColor: "transparent",
    color: "#111827",
    fontFamily,
    boxSizing: "border-box",
    position: "relative",
    zIndex: 2,
    display: "flex",
    flexDirection: "column",
  };

  const title = data.documentTitle || "INVOICE";
  const dueDisplay = customization.showAmountPaid
    ? totals.balanceDue
    : totals.total;

  const renderBody = () => {

  // TEMPLATE 1: CLASSIC LEDGER
  if (customization.templateId === "classic-ledger") {
    return (
      <div style={{ ...sheetBase, padding: pagePad }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            paddingBottom: "22px",
            borderBottom: `3px solid ${accent}`,
          }}
        >
          <div>
            <LogoBlock data={data} customization={customization} />
            <PartyLines party={data.sender} />
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: "28px",
                fontWeight: 800,
                letterSpacing: "0.04em",
                color: accent,
                lineHeight: 1.1,
                marginBottom: "12px",
              }}
            >
              {title}
            </div>
            <MetaRows data={data} customization={customization} />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            margin: "24px 0 26px 0",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              Bill To
            </div>
            <PartyLines party={data.client} />
          </div>
          <div
            style={{
              border: "1px solid #E5E7EB",
              backgroundColor: "#F9FAFB",
              padding: "12px 18px",
              minWidth: "200px",
              textAlign: "right",
            }}
          >
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "#6B7280",
              }}
            >
              Amount Due
            </div>
            <div
              style={{
                fontSize: "22px",
                fontWeight: 800,
                color: "#111827",
                marginTop: "3px",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatMoney(dueDisplay, data.currency)}
            </div>
          </div>
        </div>

        <ItemsTable
          data={data}
          customization={customization}
          accent={accent}
          cellPad={cellPad}
          variant="classic"
        />

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "22px",
          }}
        >
          <TotalsBlock
            data={data}
            customization={customization}
            totals={totals}
            accent={accent}
          />
        </div>

        <div style={{ marginTop: "auto" }}>
          <FooterSections data={data} customization={customization} accent={accent} />
        </div>
      </div>
    );
  }

  // TEMPLATE 2: EXECUTIVE BAND
  if (customization.templateId === "executive-band") {
    return (
      <div style={sheetBase}>
        <div
          style={{
            backgroundColor: accent,
            color: "#FFFFFF",
            padding: "36px 46px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div>
            <LogoBlock data={data} customization={customization} />
            <div
              style={{
                fontSize: "30px",
                fontWeight: 800,
                letterSpacing: "0.05em",
                lineHeight: 1.1,
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: "12.5px",
                color: "rgba(255,255,255,0.85)",
                marginTop: "6px",
              }}
            >
              {data.invoiceNumber}
            </div>
          </div>
          <div style={{ maxWidth: "300px" }}>
            <PartyLines party={data.sender} light align="right" />
          </div>
        </div>

        <div
          style={{
            padding: "30px 46px 42px 46px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "28px",
              marginBottom: "28px",
              paddingBottom: "22px",
              borderBottom: "1px solid #E5E7EB",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: accent,
                  marginBottom: "6px",
                }}
              >
                Billed To
              </div>
              <PartyLines party={data.client} />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <MetaRows data={data} customization={customization} />
            </div>
          </div>

          <ItemsTable
            data={data}
            customization={customization}
            accent={accent}
            cellPad={cellPad}
            variant="filled-header"
          />

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: "24px",
            }}
          >
            <TotalsBlock
              data={data}
              customization={customization}
              totals={totals}
              accent={accent}
              styleVariant="solid-total"
            />
          </div>

          <div style={{ marginTop: "auto" }}>
            <FooterSections data={data} customization={customization} accent={accent} />
          </div>
        </div>
      </div>
    );
  }

  // TEMPLATE 3: SWISS GRID
  if (customization.templateId === "swiss-grid") {
    return (
      <div style={{ ...sheetBase, padding: pagePad }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 220px",
            borderBottom: "2px solid #111827",
            paddingBottom: "20px",
            alignItems: "end",
          }}
        >
          <div>
            <LogoBlock data={data} customization={customization} maxHeight={38} />
            <div
              style={{
                fontSize: "42px",
                fontWeight: 900,
                letterSpacing: "-0.03em",
                lineHeight: 0.95,
                color: "#111827",
              }}
            >
              {title}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: accent,
              }}
            >
              Reference
            </div>
            <div
              style={{
                fontSize: "16px",
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                marginTop: "2px",
              }}
            >
              {data.invoiceNumber}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "20px",
            padding: "20px 0",
            borderBottom: "1px solid #D1D5DB",
            marginBottom: "26px",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#6B7280",
                marginBottom: "6px",
              }}
            >
              01 / From
            </div>
            <PartyLines party={data.sender} />
          </div>
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#6B7280",
                marginBottom: "6px",
              }}
            >
              02 / To
            </div>
            <PartyLines party={data.client} />
          </div>
          <div>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#6B7280",
                marginBottom: "6px",
              }}
            >
              03 / Details
            </div>
            <MetaRows data={data} customization={customization} align="left" />
          </div>
        </div>

        <ItemsTable
          data={data}
          customization={customization}
          accent={accent}
          cellPad={cellPad}
          variant="minimal-lines"
        />

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "24px",
          }}
        >
          <TotalsBlock
            data={data}
            customization={customization}
            totals={totals}
            accent={accent}
            styleVariant="minimal"
          />
        </div>

        <div style={{ marginTop: "auto" }}>
          <FooterSections data={data} customization={customization} accent={accent} />
        </div>
      </div>
    );
  }

  // TEMPLATE 4: SIDEBAR STRIPE
  if (customization.templateId === "sidebar-stripe") {
    return (
      <div
        style={{
          ...sheetBase,
          flexDirection: "row",
        }}
      >
        <div
          style={{
            width: "240px",
            flexShrink: 0,
            backgroundColor: accent,
            color: "#FFFFFF",
            padding: "40px 26px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "26px" }}>
            <div>
              <LogoBlock data={data} customization={customization} maxHeight={42} />
              <div
                style={{
                  fontSize: "24px",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                }}
              >
                {title}
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "rgba(255,255,255,0.8)",
                  marginTop: "4px",
                }}
              >
                {data.invoiceNumber}
              </div>
            </div>

            <div style={{ borderTop: "1px solid rgba(255,255,255,0.22)", paddingTop: "18px" }}>
              <div
                style={{
                  fontSize: "9.5px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  color: "rgba(255,255,255,0.7)",
                  marginBottom: "6px",
                }}
              >
                Issued By
              </div>
              <PartyLines party={data.sender} light />
            </div>

            <div style={{ borderTop: "1px solid rgba(255,255,255,0.22)", paddingTop: "18px" }}>
              <div
                style={{
                  fontSize: "9.5px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  color: "rgba(255,255,255,0.7)",
                  marginBottom: "8px",
                }}
              >
                Schedule
              </div>
              <MetaRows data={data} customization={customization} light align="left" />
            </div>
          </div>

          <div
            style={{
              borderTop: "1px solid rgba(255,255,255,0.22)",
              paddingTop: "16px",
            }}
          >
            <div
              style={{
                fontSize: "9.5px",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "rgba(255,255,255,0.72)",
              }}
            >
              Total Due
            </div>
            <div
              style={{
                fontSize: "22px",
                fontWeight: 800,
                marginTop: "4px",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatMoney(dueDisplay, data.currency)}
            </div>
          </div>
        </div>

        <div
          style={{
            flex: 1,
            padding: "40px 36px",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ marginBottom: "28px" }}>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              Bill To
            </div>
            <PartyLines party={data.client} />
          </div>

          <ItemsTable
            data={data}
            customization={customization}
            accent={accent}
            cellPad={cellPad}
            variant="classic"
          />

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: "22px",
            }}
          >
            <TotalsBlock
              data={data}
              customization={customization}
              totals={totals}
              accent={accent}
            />
          </div>

          <div style={{ marginTop: "auto" }}>
            <FooterSections data={data} customization={customization} accent={accent} />
          </div>
        </div>
      </div>
    );
  }

  // TEMPLATE 5: MINIMAL MONOCHROME
  if (customization.templateId === "minimal-monochrome") {
    return (
      <div style={{ ...sheetBase, padding: "50px 52px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "40px",
          }}
        >
          <div>
            <LogoBlock data={data} customization={customization} maxHeight={36} />
            <div
              style={{
                fontSize: "18px",
                fontWeight: 700,
                color: "#111827",
                letterSpacing: "-0.01em",
              }}
            >
              {data.sender.company || data.sender.name || "Your Company"}
            </div>
            <div style={{ fontSize: "11px", color: "#6B7280", marginTop: "3px" }}>
              {[data.sender.email, data.sender.phone, data.sender.website]
                .filter(Boolean)
                .join("  ·  ")}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: "#6B7280",
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: "20px",
                fontWeight: 700,
                color: "#111827",
                marginTop: "2px",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {data.invoiceNumber}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "32px",
            marginBottom: "34px",
            paddingTop: "20px",
            borderTop: "1px solid #E5E7EB",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: "#6B7280",
                marginBottom: "6px",
              }}
            >
              Prepared For
            </div>
            <PartyLines party={data.client} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "12px" }}>
            <MetaRows data={data} customization={customization} />
            <div style={{ fontSize: "11px", color: "#6B7280", textAlign: "right" }}>
              {[data.sender.address, data.sender.cityStateZip, data.sender.country]
                .filter(Boolean)
                .join(", ")}
            </div>
          </div>
        </div>

        <ItemsTable
          data={data}
          customization={customization}
          accent={accent}
          cellPad={cellPad}
          variant="minimal-lines"
        />

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "26px",
          }}
        >
          <TotalsBlock
            data={data}
            customization={customization}
            totals={totals}
            accent={accent}
            styleVariant="minimal"
          />
        </div>

        <div style={{ marginTop: "auto" }}>
          <FooterSections data={data} customization={customization} accent={accent} />
        </div>
      </div>
    );
  }

  // TEMPLATE 6: CORPORATE SPLIT
  if (customization.templateId === "corporate-split") {
    return (
      <div style={{ ...sheetBase, padding: pagePad }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <LogoBlock data={data} customization={customization} maxHeight={40} />
            <div>
              <div style={{ fontSize: "20px", fontWeight: 800, color: "#111827" }}>
                {data.sender.company || data.sender.name || "Company Name"}
              </div>
              {data.sender.taxId && (
                <div style={{ fontSize: "11px", color: "#6B7280" }}>
                  {data.sender.taxId}
                </div>
              )}
            </div>
          </div>
          <div
            style={{
              backgroundColor: accent,
              color: "#FFFFFF",
              padding: "8px 18px",
              fontSize: "16px",
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {title}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            backgroundColor: "#F3F4F6",
            border: "1px solid #D1D5DB",
            marginBottom: "22px",
          }}
        >
          {[
            ["Invoice Number", data.invoiceNumber || "—"],
            ["Issue Date", formatDateDisplay(data.issueDate)],
            ["Due Date", formatDateDisplay(data.dueDate)],
            [
              customization.showPoNumber && data.poNumber ? "PO Number" : "Terms",
              customization.showPoNumber && data.poNumber
                ? data.poNumber
                : data.paymentTerms || "—",
            ],
          ].map(([k, v], i) => (
            <div
              key={k}
              style={{
                padding: "10px 14px",
                borderLeft: i > 0 ? "1px solid #D1D5DB" : "none",
              }}
            >
              <div
                style={{
                  fontSize: "9.5px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.07em",
                  color: "#6B7280",
                }}
              >
                {k}
              </div>
              <div
                style={{
                  fontSize: "12.5px",
                  fontWeight: 700,
                  color: "#111827",
                  marginTop: "2px",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {v}
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "18px",
            marginBottom: "24px",
          }}
        >
          <div style={{ border: "1px solid #D1D5DB", padding: "14px 16px" }}>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              From (Vendor)
            </div>
            <PartyLines party={data.sender} />
          </div>
          <div style={{ border: "1px solid #D1D5DB", padding: "14px 16px" }}>
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              Bill To (Client)
            </div>
            <PartyLines party={data.client} />
          </div>
        </div>

        <ItemsTable
          data={data}
          customization={customization}
          accent={accent}
          cellPad={cellPad}
          variant="striped"
        />

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "22px",
          }}
        >
          <TotalsBlock
            data={data}
            customization={customization}
            totals={totals}
            accent={accent}
            styleVariant="boxed"
          />
        </div>

        <div style={{ marginTop: "auto" }}>
          <FooterSections data={data} customization={customization} accent={accent} />
        </div>
      </div>
    );
  }

  // TEMPLATE 7: EDITORIAL SERIF
  if (customization.templateId === "editorial-serif") {
    return (
      <div
        style={{
          ...sheetBase,
          padding: "48px 52px",
          fontFamily:
            customization.fontFamily === "sans"
              ? 'Georgia, "Times New Roman", serif'
              : fontFamily,
        }}
      >
        <div
          style={{
            textAlign: "center",
            paddingBottom: "20px",
            borderBottom: "3px double #111827",
            marginBottom: "26px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center" }}>
            <LogoBlock data={data} customization={customization} maxHeight={42} />
          </div>
          <div
            style={{
              fontSize: "24px",
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#111827",
            }}
          >
            {data.sender.company || data.sender.name || "Firm Name"}
          </div>
          <div style={{ fontSize: "11px", color: "#4B5563", marginTop: "4px" }}>
            {[
              data.sender.address,
              data.sender.cityStateZip,
              data.sender.email,
              data.sender.phone,
            ]
              .filter(Boolean)
              .join("  |  ")}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "28px",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "10.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.12em",
                color: accent,
                marginBottom: "6px",
              }}
            >
              Statement Rendered To
            </div>
            <PartyLines party={data.client} />
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: "22px",
                fontWeight: 700,
                letterSpacing: "0.12em",
                color: accent,
                marginBottom: "10px",
              }}
            >
              {title}
            </div>
            <MetaRows data={data} customization={customization} />
          </div>
        </div>

        <ItemsTable
          data={data}
          customization={customization}
          accent={accent}
          cellPad={cellPad}
          variant="double-rule"
        />

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "22px",
          }}
        >
          <TotalsBlock
            data={data}
            customization={customization}
            totals={totals}
            accent={accent}
          />
        </div>

        <div style={{ marginTop: "auto" }}>
          <FooterSections data={data} customization={customization} accent={accent} />
        </div>
      </div>
    );
  }

  // TEMPLATE 8: TECHNICAL SPEC
  if (customization.templateId === "technical-spec") {
    return (
      <div style={{ ...sheetBase, padding: "36px 40px" }}>
        <div
          style={{
            border: "1px solid #1E293B",
            display: "grid",
            gridTemplateColumns: "1.4fr 1fr",
            marginBottom: "20px",
          }}
        >
          <div style={{ padding: "16px 18px", borderRight: "1px solid #1E293B" }}>
            <LogoBlock data={data} customization={customization} maxHeight={34} />
            <div
              style={{
                fontSize: "10px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.12em",
                color: accent,
                marginBottom: "4px",
              }}
            >
              DOCUMENT // {title}
            </div>
            <div style={{ fontSize: "20px", fontWeight: 800, color: "#0F172A" }}>
              {data.invoiceNumber}
            </div>
          </div>
          <div style={{ padding: "14px 16px", backgroundColor: "#F8FAFC" }}>
            <MetaRows data={data} customization={customization} align="left" />
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            border: "1px solid #CBD5E1",
            marginBottom: "22px",
          }}
        >
          <div style={{ padding: "14px 16px", borderRight: "1px solid #CBD5E1" }}>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#475569",
                marginBottom: "6px",
              }}
            >
              [ORIGIN / SENDER]
            </div>
            <PartyLines party={data.sender} />
          </div>
          <div style={{ padding: "14px 16px" }}>
            <div
              style={{
                fontSize: "9.5px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                color: "#475569",
                marginBottom: "6px",
              }}
            >
              [RECIPIENT / CLIENT]
            </div>
            <PartyLines party={data.client} />
          </div>
        </div>

        <ItemsTable
          data={data}
          customization={customization}
          accent={accent}
          cellPad={cellPad}
          variant="grid-bordered"
        />

        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "20px",
          }}
        >
          <TotalsBlock
            data={data}
            customization={customization}
            totals={totals}
            accent={accent}
            styleVariant="boxed"
          />
        </div>

        <div style={{ marginTop: "auto" }}>
          <FooterSections data={data} customization={customization} accent={accent} />
        </div>
      </div>
    );
  }

  // TEMPLATE 9: TOP ACCENT BAR
  if (customization.templateId === "top-accent-bar") {
    return (
      <div style={sheetBase}>
        <div style={{ height: "12px", backgroundColor: accent, width: "100%" }} />
        <div
          style={{
            padding: "40px 48px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: "34px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "34px",
                  fontWeight: 800,
                  color: "#111827",
                  letterSpacing: "-0.02em",
                  lineHeight: 1,
                }}
              >
                {title}
              </div>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: accent,
                  marginTop: "8px",
                }}
              >
                {data.invoiceNumber}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <LogoBlock data={data} customization={customization} maxHeight={40} />
              </div>
              <PartyLines party={data.sender} align="right" />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: "30px",
              padding: "16px 20px",
              backgroundColor: "#F9FAFB",
              borderTop: `2px solid ${accent}`,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: "#6B7280",
                  marginBottom: "5px",
                }}
              >
                Invoice To
              </div>
              <PartyLines party={data.client} />
            </div>
            <MetaRows data={data} customization={customization} />
          </div>

          <ItemsTable
            data={data}
            customization={customization}
            accent={accent}
            cellPad={cellPad}
            variant="minimal-lines"
          />

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: "24px",
            }}
          >
            <TotalsBlock
              data={data}
              customization={customization}
              totals={totals}
              accent={accent}
              styleVariant="solid-total"
            />
          </div>

          <div style={{ marginTop: "auto" }}>
            <FooterSections data={data} customization={customization} accent={accent} />
          </div>
        </div>
      </div>
    );
  }

  // TEMPLATE 10: DARK HEADER PRESTIGE
  if (customization.templateId === "dark-header") {
    return (
      <div style={sheetBase}>
        <div
          style={{
            backgroundColor: "#111827",
            color: "#FFFFFF",
            padding: "36px 46px",
            borderBottom: `4px solid ${accent}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div>
            <LogoBlock data={data} customization={customization} maxHeight={40} />
            <PartyLines party={data.sender} light />
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: "30px",
                fontWeight: 800,
                letterSpacing: "0.06em",
                color: "#FFFFFF",
                marginBottom: "10px",
              }}
            >
              {title}
            </div>
            <MetaRows data={data} customization={customization} light />
          </div>
        </div>

        <div
          style={{
            padding: "32px 46px 42px 46px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "28px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.1em",
                  color: accent,
                  marginBottom: "6px",
                }}
              >
                Bill To
              </div>
              <PartyLines party={data.client} />
            </div>
            <div
              style={{
                borderLeft: `4px solid ${accent}`,
                paddingLeft: "16px",
                textAlign: "right",
              }}
            >
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: "#6B7280",
                }}
              >
                Total Payable
              </div>
              <div
                style={{
                  fontSize: "24px",
                  fontWeight: 800,
                  color: "#111827",
                  fontVariantNumeric: "tabular-nums",
                  marginTop: "2px",
                }}
              >
                {formatMoney(dueDisplay, data.currency)}
              </div>
            </div>
          </div>

          <ItemsTable
            data={data}
            customization={customization}
            accent={accent}
            cellPad={cellPad}
            variant="dark-header"
          />

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: "24px",
            }}
          >
            <TotalsBlock
              data={data}
              customization={customization}
              totals={totals}
              accent={accent}
            />
          </div>

          <div style={{ marginTop: "auto" }}>
            <FooterSections data={data} customization={customization} accent={accent} />
          </div>
        </div>
      </div>
    );
  }

  // TEMPLATE 11: BOXED STATEMENT
  if (customization.templateId === "boxed-statement") {
    return (
      <div style={{ ...sheetBase, padding: "28px" }}>
        <div
          style={{
            border: "2px solid #111827",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            padding: "30px 34px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              borderBottom: "1px solid #111827",
              paddingBottom: "18px",
              marginBottom: "20px",
            }}
          >
            <div>
              <LogoBlock data={data} customization={customization} maxHeight={38} />
              <div style={{ fontSize: "22px", fontWeight: 800, color: accent }}>
                {title}
              </div>
              <div style={{ fontSize: "12px", color: "#374151", marginTop: "2px" }}>
                No. {data.invoiceNumber}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <MetaRows data={data} customization={customization} />
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "24px",
              marginBottom: "22px",
              paddingBottom: "18px",
              borderBottom: "1px solid #E5E7EB",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: "#6B7280",
                  marginBottom: "5px",
                }}
              >
                Remit From
              </div>
              <PartyLines party={data.sender} />
            </div>
            <div>
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  color: "#6B7280",
                  marginBottom: "5px",
                }}
              >
                Bill To
              </div>
              <PartyLines party={data.client} />
            </div>
          </div>

          <ItemsTable
            data={data}
            customization={customization}
            accent={accent}
            cellPad={cellPad}
            variant="grid-bordered"
          />

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: "22px",
            }}
          >
            <TotalsBlock
              data={data}
              customization={customization}
              totals={totals}
              accent={accent}
              styleVariant="boxed"
            />
          </div>

          <div style={{ marginTop: "auto" }}>
            <FooterSections data={data} customization={customization} accent={accent} />
          </div>
        </div>
      </div>
    );
  }

  // TEMPLATE 12: MODERN STUDIO
  return (
    <div id={id} style={{ ...sheetBase, padding: pagePad }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "34px",
        }}
      >
        <div>
          <LogoBlock data={data} customization={customization} maxHeight={42} />
          <PartyLines party={data.sender} />
        </div>

        <div
          style={{
            backgroundColor: hexToRgba(accent, 0.07),
            borderTop: `4px solid ${accent}`,
            padding: "16px 22px",
            minWidth: "240px",
          }}
        >
          <div
            style={{
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: accent,
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: "21px",
              fontWeight: 800,
              color: "#111827",
              marginTop: "4px",
              marginBottom: "10px",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {data.invoiceNumber}
          </div>
          <MetaRows data={data} customization={customization} align="left" />
        </div>
      </div>

      <div
        style={{
          borderLeft: `4px solid ${accent}`,
          paddingLeft: "16px",
          marginBottom: "28px",
        }}
      >
        <div
          style={{
            fontSize: "10px",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#6B7280",
            marginBottom: "5px",
          }}
        >
          Client Details
        </div>
        <PartyLines party={data.client} />
      </div>

      <ItemsTable
        data={data}
        customization={customization}
        accent={accent}
        cellPad={cellPad}
        variant="classic"
      />

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginTop: "24px",
        }}
      >
        <TotalsBlock
          data={data}
          customization={customization}
          totals={totals}
          accent={accent}
          styleVariant="tinted"
        />
      </div>

      <div style={{ marginTop: "auto" }}>
        <FooterSections data={data} customization={customization} accent={accent} />
      </div>
    </div>
    );
  };

  return (
    <InvoiceEditContext.Provider
      value={{
        editable: Boolean(editable && onChangeData),
        data,
        onChangeData,
        onChangeCustomization,
      }}
    >
      <div
        id={id}
        style={{
          width: "794px",
          minHeight: "1123px",
          backgroundColor: "#FFFFFF",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {showWatermark && <InvoiceWatermark accent={accent} />}
        {data.documentMode === "receipt" && (
          <PaidStamp paidDate={data.paidDate || data.issueDate} />
        )}
        {customization.showQrCode && (
          <InvoiceQrBadge value={qrPayload} label={qrLabel} />
        )}
        {renderBody()}
      </div>
    </InvoiceEditContext.Provider>
  );
};
