import { ImageResponse } from "next/og";

export const alt =
  "InvoiceDesk — Free Online Invoice Generator with 12 Customizable Templates";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0F172A",
          color: "#FFFFFF",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                backgroundColor: "#1D4ED8",
                borderRadius: "6px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: 700,
                color: "#FFFFFF",
              }}
            >
              ID
            </div>
            <div style={{ fontSize: "28px", fontWeight: 700 }}>InvoiceDesk</div>
          </div>

          <div
            style={{
              backgroundColor: "#1E293B",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "8px 16px",
              fontSize: "18px",
              color: "#CBD5E1",
            }}
          >
            Free Online Invoice Generator
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "54px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              maxWidth: "980px",
            }}
          >
            Create Invoices, Quotations &amp; Paid Receipts in Seconds
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#94A3B8",
              lineHeight: 1.4,
              maxWidth: "920px",
            }}
          >
            12 live-editable A4 templates · PDF, Word &amp; Excel export · 1-click
            WhatsApp live links · Embedded QR codes · Quick-Fill smart parser
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #1E293B",
            paddingTop: "24px",
          }}
        >
          <div style={{ display: "flex", gap: "16px" }}>
            {["PDF / Word / Excel", "WhatsApp Live Link", "PAID Stamp", "QR Code"].map(
              (label) => (
                <div
                  key={label}
                  style={{
                    backgroundColor: "#1D4ED8",
                    color: "#FFFFFF",
                    padding: "8px 14px",
                    borderRadius: "4px",
                    fontSize: "16px",
                    fontWeight: 600,
                  }}
                >
                  {label}
                </div>
              )
            )}
          </div>
          <div style={{ fontSize: "18px", color: "#64748B" }}>
            No signup required
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
