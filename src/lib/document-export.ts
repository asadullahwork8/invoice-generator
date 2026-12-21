import {
  calculateInvoiceTotals,
  formatDateDisplay,
  formatMoney,
} from "@/lib/calculations";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/plans";
import { INVOICE_TEMPLATES } from "@/lib/templates";
import { InvoiceCustomization, InvoiceData } from "@/types/invoice";

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function sanitizeFileBase(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .replace(/^-|-$/g, "") || "invoice"
  );
}

function cleanHex(hex: string): string {
  const stripped = (hex || "#1D4ED8").replace("#", "").trim().toUpperCase();
  return /^[0-9A-F]{6}$/.test(stripped) ? stripped : "1D4ED8";
}

export async function exportInvoiceToWord(
  data: InvoiceData,
  customization: InvoiceCustomization,
  includeWatermark: boolean
): Promise<void> {
  const docx = await import("docx");
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    Header,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

  const totals = calculateInvoiceTotals(data, customization);
  const accent = cleanHex(customization.accentColor);
  const tplName =
    INVOICE_TEMPLATES.find((t) => t.id === customization.templateId)?.name ??
    customization.templateId;

  const senderLines = [
    data.sender.company || data.sender.name || "Your Company",
    data.sender.company && data.sender.name ? data.sender.name : "",
    data.sender.address,
    data.sender.cityStateZip,
    data.sender.country,
    data.sender.email,
    data.sender.phone,
    data.sender.taxId ? `Tax ID: ${data.sender.taxId}` : "",
  ].filter(Boolean);

  const clientLines = [
    data.client.company || data.client.name || "Client",
    data.client.company && data.client.name ? data.client.name : "",
    data.client.address,
    data.client.cityStateZip,
    data.client.country,
    data.client.email,
    data.client.phone,
    data.client.taxId ? `Tax ID: ${data.client.taxId}` : "",
  ].filter(Boolean);

  const metaLines: [string, string][] = [
    ["Invoice #", data.invoiceNumber || "—"],
    ["Issue Date", formatDateDisplay(data.issueDate)],
    ["Due Date", formatDateDisplay(data.dueDate)],
  ];
  if (data.paymentTerms) metaLines.push(["Terms", data.paymentTerms]);
  if (customization.showPoNumber && data.poNumber) {
    metaLines.push(["PO Number", data.poNumber]);
  }

  const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const lightBorder = { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" };

  // Header & Parties Table
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: noBorder,
      bottom: { style: BorderStyle.SINGLE, size: 12, color: accent },
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 55, type: WidthType.PERCENTAGE },
            margins: { bottom: 160 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: senderLines[0] || "Your Company",
                    bold: true,
                    size: 28,
                    color: "111827",
                  }),
                ],
              }),
              ...senderLines.slice(1).map(
                (line) =>
                  new Paragraph({
                    spacing: { before: 20 },
                    children: [
                      new TextRun({ text: line, size: 19, color: "4B5563" }),
                    ],
                  })
              ),
            ],
          }),
          new TableCell({
            width: { size: 45, type: WidthType.PERCENTAGE },
            margins: { bottom: 160 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: data.documentTitle || "INVOICE",
                    bold: true,
                    size: 44,
                    color: accent,
                  }),
                ],
              }),
              ...metaLines.map(
                ([k, v]) =>
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 30 },
                    children: [
                      new TextRun({
                        text: `${k}: `,
                        size: 19,
                        color: "6B7280",
                      }),
                      new TextRun({
                        text: v,
                        bold: true,
                        size: 19,
                        color: "111827",
                      }),
                    ],
                  })
              ),
            ],
          }),
        ],
      }),
    ],
  });

  // Bill To block
  const billToParagraphs = [
    new Paragraph({
      spacing: { before: 240, after: 60 },
      children: [
        new TextRun({
          text: "BILL TO",
          bold: true,
          size: 18,
          color: accent,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: clientLines[0] || "Client",
          bold: true,
          size: 23,
          color: "111827",
        }),
      ],
    }),
    ...clientLines.slice(1).map(
      (line) =>
        new Paragraph({
          spacing: { before: 20 },
          children: [new TextRun({ text: line, size: 19, color: "4B5563" })],
        })
    ),
  ];

  // Items table
  const itemRows = [
    new TableRow({
      tableHeader: true,
      children: [
        { text: "DESCRIPTION", width: 50, align: AlignmentType.LEFT },
        { text: "QTY", width: 14, align: AlignmentType.RIGHT },
        { text: "UNIT PRICE", width: 18, align: AlignmentType.RIGHT },
        { text: "AMOUNT", width: 18, align: AlignmentType.RIGHT },
      ].map(
        (col) =>
          new TableCell({
            width: { size: col.width, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: accent, color: "auto" },
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              new Paragraph({
                alignment: col.align,
                children: [
                  new TextRun({
                    text: col.text,
                    bold: true,
                    size: 18,
                    color: "FFFFFF",
                  }),
                ],
              }),
            ],
          })
      ),
    }),
    ...data.items.map((item) => {
      const amount =
        Math.max(0, Number(item.quantity) || 0) *
        Math.max(0, Number(item.unitPrice) || 0);
      const descChildren = [
        new Paragraph({
          children: [
            new TextRun({
              text: item.description || "Untitled Line Item",
              bold: true,
              size: 20,
              color: "111827",
            }),
          ],
        }),
      ];
      if (customization.showItemDetails && item.details) {
        descChildren.push(
          new Paragraph({
            spacing: { before: 30 },
            children: [
              new TextRun({
                text: item.details,
                size: 17,
                color: "6B7280",
              }),
            ],
          })
        );
      }

      return new TableRow({
        children: [
          new TableCell({
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: descChildren,
          }),
          new TableCell({
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${item.quantity}${item.unit ? ` ${item.unit}` : ""}`,
                    size: 19,
                    color: "374151",
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: formatMoney(item.unitPrice, data.currency),
                    size: 19,
                    color: "374151",
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            margins: { top: 90, bottom: 90, left: 120, right: 120 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: formatMoney(amount, data.currency),
                    bold: true,
                    size: 19,
                    color: "111827",
                  }),
                ],
              }),
            ],
          }),
        ],
      });
    }),
  ];

  const itemsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: lightBorder,
      bottom: lightBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: lightBorder,
      insideVertical: noBorder,
    },
    rows: itemRows,
  });

  // Totals summary
  const summaryLines: { label: string; value: string; bold?: boolean; accentColor?: boolean }[] = [
    { label: "Subtotal", value: formatMoney(totals.subtotal, data.currency) },
  ];
  if (customization.showDiscount && totals.discountAmount > 0) {
    summaryLines.push({
      label:
        data.discountType === "percent"
          ? `Discount (${data.discountValue}%)`
          : "Discount",
      value: `-${formatMoney(totals.discountAmount, data.currency)}`,
    });
  }
  if (customization.showTax) {
    summaryLines.push({
      label: `${data.taxLabel || "Tax"} (${data.taxRate || 0}%)`,
      value: formatMoney(totals.taxAmount, data.currency),
    });
  }
  if (customization.showShipping && totals.shippingAmount > 0) {
    summaryLines.push({
      label: "Shipping / Handling",
      value: formatMoney(totals.shippingAmount, data.currency),
    });
  }
  summaryLines.push({
    label: "Total",
    value: formatMoney(totals.total, data.currency),
    bold: true,
    accentColor: true,
  });
  if (customization.showAmountPaid) {
    summaryLines.push({
      label: "Amount Paid",
      value: `-${formatMoney(totals.amountPaid, data.currency)}`,
    });
    summaryLines.push({
      label: "Balance Due",
      value: formatMoney(totals.balanceDue, data.currency),
      bold: true,
      accentColor: true,
    });
  }

  const totalsTable = new Table({
    width: { size: 46, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.RIGHT,
    borders: {
      top: noBorder,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: lightBorder,
      insideVertical: noBorder,
    },
    rows: summaryLines.map(
      (line) =>
        new TableRow({
          children: [
            new TableCell({
              margins: { top: 60, bottom: 60, left: 80, right: 80 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: line.label,
                      bold: Boolean(line.bold),
                      size: line.bold ? 22 : 19,
                      color: line.accentColor ? accent : "374151",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              margins: { top: 60, bottom: 60, left: 80, right: 80 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: line.value,
                      bold: Boolean(line.bold),
                      size: line.bold ? 22 : 19,
                      color: line.accentColor ? accent : "111827",
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
    ),
  });

  // Footer sections
  const footerBlocks: InstanceType<typeof Paragraph>[] = [];
  if (customization.showPaymentDetails && data.paymentDetails.trim()) {
    footerBlocks.push(
      new Paragraph({
        spacing: { before: 280, after: 40 },
        children: [
          new TextRun({
            text: "PAYMENT DETAILS",
            bold: true,
            size: 18,
            color: accent,
          }),
        ],
      }),
      ...data.paymentDetails.split("\n").map(
        (ln) =>
          new Paragraph({
            spacing: { before: 20 },
            children: [new TextRun({ text: ln, size: 19, color: "374151" })],
          })
      )
    );
  }
  if (customization.showNotes && data.notes.trim()) {
    footerBlocks.push(
      new Paragraph({
        spacing: { before: 200, after: 40 },
        children: [
          new TextRun({ text: "NOTES", bold: true, size: 18, color: "374151" }),
        ],
      }),
      new Paragraph({
        children: [new TextRun({ text: data.notes, size: 19, color: "4B5563" })],
      })
    );
  }
  if (customization.showTerms && data.terms.trim()) {
    footerBlocks.push(
      new Paragraph({
        spacing: { before: 180, after: 40 },
        children: [
          new TextRun({
            text: "TERMS & CONDITIONS",
            bold: true,
            size: 18,
            color: "374151",
          }),
        ],
      }),
      new Paragraph({
        children: [new TextRun({ text: data.terms, size: 18, color: "6B7280" })],
      })
    );
  }
  if (
    customization.showSignature &&
    (data.signatureName.trim() || data.signatureTitle.trim())
  ) {
    footerBlocks.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        spacing: { before: 340 },
        children: [
          new TextRun({
            text: "____________________________",
            size: 19,
            color: "4B5563",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children: [
          new TextRun({
            text: data.signatureName || "Authorized Signatory",
            bold: true,
            size: 20,
            color: "111827",
          }),
        ],
      })
    );
    if (data.signatureTitle.trim()) {
      footerBlocks.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [
            new TextRun({
              text: data.signatureTitle,
              size: 17,
              color: "6B7280",
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    title: `${data.documentTitle || "Invoice"} ${data.invoiceNumber}`,
    description: `Template: ${tplName}`,
    sections: [
      {
        headers: includeWatermark
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: `${BRAND_NAME.toUpperCase()} — ${BRAND_TAGLINE} (${tplName})`,
                        size: 15,
                        color: "9CA3AF",
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        footers: includeWatermark
          ? {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: `Generated with ${BRAND_NAME} — ${BRAND_TAGLINE}`,
                        size: 16,
                        color: "9CA3AF",
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        children: [
          headerTable,
          ...billToParagraphs,
          new Paragraph({ spacing: { before: 220 } }),
          itemsTable,
          new Paragraph({ spacing: { before: 200 } }),
          totalsTable,
          ...footerBlocks,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(
    blob,
    `${sanitizeFileBase(data.invoiceNumber || "invoice")}.docx`
  );
}

export async function exportInvoiceToExcel(
  data: InvoiceData,
  customization: InvoiceCustomization,
  includeWatermark: boolean
): Promise<void> {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = BRAND_NAME;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Invoice", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true },
  });

  const totals = calculateInvoiceTotals(data, customization);
  const accent = cleanHex(customization.accentColor);
  const tplName =
    INVOICE_TEMPLATES.find((t) => t.id === customization.templateId)?.name ??
    customization.templateId;

  sheet.columns = [
    { width: 42 },
    { width: 14 },
    { width: 14 },
    { width: 18 },
    { width: 20 },
  ];

  let rowIdx = 1;

  if (includeWatermark) {
    sheet.mergeCells(`A${rowIdx}:E${rowIdx}`);
    const wmCell = sheet.getCell(`A${rowIdx}`);
    wmCell.value = `GENERATED WITH ${BRAND_NAME.toUpperCase()} — ${BRAND_TAGLINE} (${tplName})`;
    wmCell.font = { size: 9, italic: true, color: { argb: "FF6B7280" } };
    wmCell.alignment = { horizontal: "right", vertical: "middle" };
    wmCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF8FAFC" },
    };
    sheet.getRow(rowIdx).height = 20;
    rowIdx += 1;
  }

  // Title Row
  sheet.mergeCells(`A${rowIdx}:C${rowIdx}`);
  const companyCell = sheet.getCell(`A${rowIdx}`);
  companyCell.value = data.sender.company || data.sender.name || "Your Company";
  companyCell.font = { bold: true, size: 16, color: { argb: "FF111827" } };

  sheet.mergeCells(`D${rowIdx}:E${rowIdx}`);
  const titleCell = sheet.getCell(`D${rowIdx}`);
  titleCell.value = data.documentTitle || "INVOICE";
  titleCell.font = { bold: true, size: 18, color: { argb: `FF${accent}` } };
  titleCell.alignment = { horizontal: "right" };
  sheet.getRow(rowIdx).height = 28;
  rowIdx += 1;

  // Sender & Invoice Meta side-by-side
  const senderDetails = [
    data.sender.address,
    data.sender.cityStateZip,
    data.sender.email,
    data.sender.phone,
    data.sender.taxId ? `Tax ID: ${data.sender.taxId}` : "",
  ].filter(Boolean);

  const metaPairs: [string, string][] = [
    ["Invoice #", data.invoiceNumber || "—"],
    ["Issue Date", formatDateDisplay(data.issueDate)],
    ["Due Date", formatDateDisplay(data.dueDate)],
    ["Terms", data.paymentTerms || "—"],
  ];
  if (customization.showPoNumber && data.poNumber) {
    metaPairs.push(["PO Number", data.poNumber]);
  }

  const maxInfoRows = Math.max(senderDetails.length, metaPairs.length);
  for (let i = 0; i < maxInfoRows; i++) {
    if (senderDetails[i]) {
      sheet.mergeCells(`A${rowIdx}:C${rowIdx}`);
      const c = sheet.getCell(`A${rowIdx}`);
      c.value = senderDetails[i];
      c.font = { size: 10, color: { argb: "FF4B5563" } };
    }
    if (metaPairs[i]) {
      const lbl = sheet.getCell(`D${rowIdx}`);
      lbl.value = metaPairs[i][0];
      lbl.font = { size: 10, color: { argb: "FF6B7280" } };
      lbl.alignment = { horizontal: "right" };

      const val = sheet.getCell(`E${rowIdx}`);
      val.value = metaPairs[i][1];
      val.font = { bold: true, size: 10, color: { argb: "FF111827" } };
      val.alignment = { horizontal: "right" };
    }
    rowIdx += 1;
  }

  rowIdx += 1;

  // Bill To
  const billLabel = sheet.getCell(`A${rowIdx}`);
  billLabel.value = "BILL TO";
  billLabel.font = { bold: true, size: 10, color: { argb: `FF${accent}` } };
  rowIdx += 1;

  const clientDetails = [
    data.client.company || data.client.name || "Client",
    data.client.company && data.client.name ? data.client.name : "",
    data.client.address,
    data.client.cityStateZip,
    data.client.email,
    data.client.phone,
  ].filter(Boolean);

  clientDetails.forEach((line, i) => {
    sheet.mergeCells(`A${rowIdx}:C${rowIdx}`);
    const c = sheet.getCell(`A${rowIdx}`);
    c.value = line;
    c.font = {
      bold: i === 0,
      size: i === 0 ? 11 : 10,
      color: { argb: i === 0 ? "FF111827" : "FF4B5563" },
    };
    rowIdx += 1;
  });

  rowIdx += 1;

  // Line items table header
  const headers = ["Description", "Qty", "Unit", "Unit Price", "Amount"];
  const headerRow = sheet.getRow(rowIdx);
  headerRow.height = 24;
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h.toUpperCase();
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${accent}` },
    };
    cell.alignment = {
      horizontal: idx === 0 ? "left" : "right",
      vertical: "middle",
    };
  });
  rowIdx += 1;

  // Line items
  data.items.forEach((item) => {
    const amount =
      Math.max(0, Number(item.quantity) || 0) *
      Math.max(0, Number(item.unitPrice) || 0);
    const r = sheet.getRow(rowIdx);
    const descText =
      customization.showItemDetails && item.details
        ? `${item.description || "Untitled Line Item"} — ${item.details}`
        : item.description || "Untitled Line Item";

    r.getCell(1).value = descText;
    r.getCell(2).value = Number(item.quantity) || 0;
    r.getCell(3).value = item.unit || "";
    r.getCell(4).value = formatMoney(item.unitPrice, data.currency);
    r.getCell(5).value = formatMoney(amount, data.currency);

    for (let c = 1; c <= 5; c++) {
      const cell = r.getCell(c);
      cell.font = {
        size: 10,
        bold: c === 5,
        color: { argb: "FF111827" },
      };
      cell.alignment = {
        horizontal: c === 1 ? "left" : "right",
        vertical: "middle",
        wrapText: c === 1,
      };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    }
    rowIdx += 1;
  });

  rowIdx += 1;

  // Totals
  const summaryRows: [string, string, boolean][] = [
    ["Subtotal", formatMoney(totals.subtotal, data.currency), false],
  ];
  if (customization.showDiscount && totals.discountAmount > 0) {
    summaryRows.push([
      data.discountType === "percent"
        ? `Discount (${data.discountValue}%)`
        : "Discount",
      `-${formatMoney(totals.discountAmount, data.currency)}`,
      false,
    ]);
  }
  if (customization.showTax) {
    summaryRows.push([
      `${data.taxLabel || "Tax"} (${data.taxRate || 0}%)`,
      formatMoney(totals.taxAmount, data.currency),
      false,
    ]);
  }
  if (customization.showShipping && totals.shippingAmount > 0) {
    summaryRows.push([
      "Shipping / Handling",
      formatMoney(totals.shippingAmount, data.currency),
      false,
    ]);
  }
  summaryRows.push(["Total", formatMoney(totals.total, data.currency), true]);
  if (customization.showAmountPaid) {
    summaryRows.push([
      "Amount Paid",
      `-${formatMoney(totals.amountPaid, data.currency)}`,
      false,
    ]);
    summaryRows.push([
      "Balance Due",
      formatMoney(totals.balanceDue, data.currency),
      true,
    ]);
  }

  summaryRows.forEach(([label, val, bold]) => {
    const lblCell = sheet.getCell(`D${rowIdx}`);
    const valCell = sheet.getCell(`E${rowIdx}`);
    lblCell.value = label;
    valCell.value = val;
    lblCell.font = {
      bold,
      size: bold ? 11 : 10,
      color: { argb: bold ? `FF${accent}` : "FF4B5563" },
    };
    valCell.font = {
      bold,
      size: bold ? 11 : 10,
      color: { argb: bold ? `FF${accent}` : "FF111827" },
    };
    lblCell.alignment = { horizontal: "right" };
    valCell.alignment = { horizontal: "right" };
    if (bold) {
      lblCell.border = { top: { style: "medium", color: { argb: `FF${accent}` } } };
      valCell.border = { top: { style: "medium", color: { argb: `FF${accent}` } } };
    }
    rowIdx += 1;
  });

  // Payment details & Notes
  if (customization.showPaymentDetails && data.paymentDetails.trim()) {
    rowIdx += 1;
    const h = sheet.getCell(`A${rowIdx}`);
    h.value = "PAYMENT DETAILS";
    h.font = { bold: true, size: 10, color: { argb: `FF${accent}` } };
    rowIdx += 1;
    data.paymentDetails.split("\n").forEach((ln) => {
      sheet.mergeCells(`A${rowIdx}:E${rowIdx}`);
      const c = sheet.getCell(`A${rowIdx}`);
      c.value = ln;
      c.font = { size: 10, color: { argb: "FF374151" } };
      rowIdx += 1;
    });
  }

  if (customization.showNotes && data.notes.trim()) {
    rowIdx += 1;
    const h = sheet.getCell(`A${rowIdx}`);
    h.value = "NOTES";
    h.font = { bold: true, size: 10, color: { argb: "FF374151" } };
    rowIdx += 1;
    sheet.mergeCells(`A${rowIdx}:E${rowIdx}`);
    const c = sheet.getCell(`A${rowIdx}`);
    c.value = data.notes;
    c.font = { size: 10, color: { argb: "FF4B5563" } };
    rowIdx += 1;
  }

  if (customization.showTerms && data.terms.trim()) {
    rowIdx += 1;
    const h = sheet.getCell(`A${rowIdx}`);
    h.value = "TERMS & CONDITIONS";
    h.font = { bold: true, size: 10, color: { argb: "FF374151" } };
    rowIdx += 1;
    sheet.mergeCells(`A${rowIdx}:E${rowIdx}`);
    const c = sheet.getCell(`A${rowIdx}`);
    c.value = data.terms;
    c.font = { size: 9.5, color: { argb: "FF6B7280" } };
    rowIdx += 1;
  }

  if (includeWatermark) {
    rowIdx += 2;
    sheet.mergeCells(`A${rowIdx}:E${rowIdx}`);
    const foot = sheet.getCell(`A${rowIdx}`);
    foot.value = `Generated with ${BRAND_NAME} — ${BRAND_TAGLINE}`;
    foot.font = { size: 9, italic: true, color: { argb: "FF9CA3AF" } };
    foot.alignment = { horizontal: "center" };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerBlobDownload(
    blob,
    `${sanitizeFileBase(data.invoiceNumber || "invoice")}.xlsx`
  );
}
