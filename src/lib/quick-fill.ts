import {
  CurrencyCode,
  DocumentMode,
  InvoiceCustomization,
  InvoiceData,
  InvoiceLineItem,
} from "@/types/invoice";
import { getDueIso, getTodayIso } from "@/lib/templates";

export interface QuickFillResult {
  patchData: Partial<InvoiceData>;
  patchCustomization: Partial<InvoiceCustomization>;
  summary: string[];
}

function detectCurrency(text: string): CurrencyCode | null {
  if (/\bPKR\b|\bRs\.?\b|\brupees?\b/i.test(text)) return "PKR";
  if (/\bINR\b|₹/i.test(text)) return "INR";
  if (/\bEUR\b|€|\beuros?\b/i.test(text)) return "EUR";
  if (/\bGBP\b|£|\bpounds?\b/i.test(text)) return "GBP";
  if (/\bAED\b|\bdirhams?\b/i.test(text)) return "AED";
  if (/\bSAR\b|\briyals?\b/i.test(text)) return "SAR";
  if (/\bCAD\b|CA\$/i.test(text)) return "CAD";
  if (/\bAUD\b|A\$/i.test(text)) return "AUD";
  if (/\bJPY\b|¥/i.test(text)) return "JPY";
  if (/\bUSD\b|\$/i.test(text)) return "USD";
  return null;
}

function parseNumberStr(raw: string): number {
  const cleaned = raw.replace(/,/g, "").trim();
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function parseQuickFillPrompt(
  prompt: string,
  currentData: InvoiceData
): QuickFillResult {
  const text = prompt.trim();
  const summary: string[] = [];
  const patchData: Partial<InvoiceData> = {};
  const patchCustomization: Partial<InvoiceCustomization> = {};

  if (!text) {
    return { patchData, patchCustomization, summary };
  }

  // 1. Document Mode (Quotation / Receipt / Invoice)
  let mode: DocumentMode | undefined;
  if (/\b(quotation|quote|estimate)\b/i.test(text)) {
    mode = "quotation";
    patchData.documentMode = "quotation";
    patchData.documentTitle = "QUOTATION";
    summary.push("Mode: Quotation");
  } else if (/\b(receipt|paid receipt|mark paid)\b/i.test(text)) {
    mode = "receipt";
    patchData.documentMode = "receipt";
    patchData.documentTitle = "PAYMENT RECEIPT";
    patchData.paidDate = getTodayIso();
    summary.push("Mode: Paid Receipt");
  } else if (/\binvoice\b/i.test(text)) {
    mode = "invoice";
    patchData.documentMode = "invoice";
    patchData.documentTitle = "INVOICE";
  }

  // 2. Currency
  const detectedCurrency = detectCurrency(text);
  if (detectedCurrency) {
    patchData.currency = detectedCurrency;
    summary.push(`Currency: ${detectedCurrency}`);
  }

  // 3. Client Name (e.g. "Bill Ali Traders ...", "Invoice to Acme Corp ...", "for client Sara ...")
  const clientMatch = text.match(
    /(?:^|\b)(?:bill|invoice|quote|quotation|receipt)\s+(?:to\s+)?([A-Za-z][A-Za-z0-9&.'\-\s]{1,42}?)(?=\s+(?:\d|\$|€|£|₹|PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?|for\b|on\b|with\b|at\b|,|$))/i
  );
  if (clientMatch && clientMatch[1]) {
    const clientName = clientMatch[1].trim().replace(/[,.:;-]+$/, "");
    if (clientName.length >= 2 && !/^(a|an|the|me|my|our)$/i.test(clientName)) {
      patchData.client = {
        ...currentData.client,
        company: clientName,
      };
      summary.push(`Client: ${clientName}`);
    }
  }

  // 4. Tax / GST / VAT (e.g. "8% GST", "17% tax", "VAT 5%")
  const taxMatch =
    text.match(/(\d+(?:\.\d+)?)\s*%\s*(GST|VAT|Tax|Sales Tax)/i) ||
    text.match(/(GST|VAT|Tax|Sales Tax)\s*(?:of\s*|@\s*)?(\d+(?:\.\d+)?)\s*%/i);
  if (taxMatch) {
    const isLabelFirst = isNaN(Number(taxMatch[1]));
    const rate = parseFloat(isLabelFirst ? taxMatch[2] : taxMatch[1]);
    const label = (isLabelFirst ? taxMatch[1] : taxMatch[2]).toUpperCase();
    if (Number.isFinite(rate)) {
      patchData.taxLabel = label === "TAX" ? "Tax" : label;
      patchData.taxRate = rate;
      patchCustomization.showTax = true;
      summary.push(`${patchData.taxLabel}: ${rate}%`);
    }
  }

  // 5. Discount (e.g. "10% discount", "5% off", "discount 2000")
  const discPctMatch =
    text.match(/(\d+(?:\.\d+)?)\s*%\s*(?:discount|off)/i) ||
    text.match(/discount\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*%/i);
  const discFixedMatch = text.match(
    /discount\s*(?:of\s*)?(?:\$|€|£|₹|PKR|Rs\.?|USD)?\s*(\d[\d,]*(?:\.\d+)?)\b(?!\s*%)/i
  );
  if (discPctMatch) {
    const val = parseFloat(discPctMatch[1]);
    patchData.discountType = "percent";
    patchData.discountValue = val;
    patchCustomization.showDiscount = true;
    summary.push(`Discount: ${val}%`);
  } else if (discFixedMatch) {
    const val = parseNumberStr(discFixedMatch[1]);
    patchData.discountType = "fixed";
    patchData.discountValue = val;
    patchCustomization.showDiscount = true;
    summary.push(`Discount: ${val}`);
  }

  // 6. Shipping (e.g. "500 shipping", "shipping 1,200")
  const shipMatch =
    text.match(/shipping\s*(?:fee\s*|cost\s*)?(?:\$|€|£|₹|PKR|Rs\.?|USD)?\s*(\d[\d,]*(?:\.\d+)?)/i) ||
    text.match(/(?:\$|€|£|₹|PKR|Rs\.?|USD)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?)?\s*shipping/i);
  if (shipMatch) {
    const val = parseNumberStr(shipMatch[1]);
    patchData.shipping = val;
    patchCustomization.showShipping = true;
    summary.push(`Shipping: ${val}`);
  }

  // 7. Due date / Terms (e.g. "due in 7 days", "Net 30", "due on receipt")
  const dueDaysMatch =
    text.match(/due\s+in\s+(\d+)\s+days?/i) ||
    text.match(/\bnet\s+(\d+)\b/i);
  if (dueDaysMatch) {
    const days = Math.min(365, Math.max(0, parseInt(dueDaysMatch[1], 10)));
    patchData.issueDate = getTodayIso();
    patchData.dueDate = getDueIso(days);
    patchData.paymentTerms = `Net ${days}`;
    summary.push(`Due: Net ${days}`);
  } else if (/due\s+on\s+receipt|due\s+today/i.test(text)) {
    const today = getTodayIso();
    patchData.issueDate = today;
    patchData.dueDate = today;
    patchData.paymentTerms = "Due on Receipt";
    summary.push("Due: On Receipt");
  }

  // 8. Extract Line Items
  // Strip already-parsed trailing clauses (tax, discount, shipping, due) so they don't become fake items
  const cleanedForItems = text
    .replace(/(?:^|\b)(?:bill|invoice|quote|quotation|receipt)\s+(?:to\s+)?[A-Za-z][A-Za-z0-9&.'\-\s]{1,42}?(?=\s+(?:\d|\$|€|£|₹|PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?|for\b))/i, "")
    .replace(/,?\s*(\d+(?:\.\d+)?)\s*%\s*(?:GST|VAT|Tax|Sales Tax)/gi, "")
    .replace(/,?\s*(?:GST|VAT|Tax|Sales Tax)\s*(?:of\s*|@\s*)?(\d+(?:\.\d+)?)\s*%/gi, "")
    .replace(/,?\s*(\d+(?:\.\d+)?)\s*%\s*(?:discount|off)/gi, "")
    .replace(/,?\s*discount\s*(?:of\s*)?(?:\$|€|£|₹|PKR|Rs\.?|USD)?\s*\d[\d,]*(?:\.\d+)?%?/gi, "")
    .replace(/,?\s*shipping\s*(?:fee\s*|cost\s*)?(?:\$|€|£|₹|PKR|Rs\.?|USD)?\s*\d[\d,]*(?:\.\d+)?/gi, "")
    .replace(/,?\s*(?:\$|€|£|₹|PKR|Rs\.?|USD)?\s*\d[\d,]*(?:\.\d+)?\s*(?:PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?)?\s*shipping/gi, "")
    .replace(/,?\s*(?:due\s+in\s+\d+\s+days?|net\s+\d+|due\s+on\s+receipt|due\s+today)/gi, "")
    .trim();

  const chunks = cleanedForItems
    .split(/\s*(?:\+|;|\band\b|,)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const items: InvoiceLineItem[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];

    // Pattern A: "5 hrs @ 120 for consulting" or "3 pcs at 500 logo"
    const qtyRateMatch = chunk.match(
      /(\d+(?:\.\d+)?)\s*(hrs?|hours?|pcs?|units?|days?|pages?|items?)\s*(?:@|at|x|\*)\s*(?:\$|€|£|₹|PKR|Rs\.?|USD|EUR|GBP|AED|SAR|INR)?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(?:PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?))?\s*(?:for\s+)?(.*)$/i
    );
    if (qtyRateMatch) {
      const qty = parseFloat(qtyRateMatch[1]) || 1;
      const unit = qtyRateMatch[2].toLowerCase();
      const price = parseNumberStr(qtyRateMatch[3]);
      const desc = (qtyRateMatch[4] || "Professional Services").trim();
      items.push({
        id: `qf-${Date.now()}-${i}`,
        description: capitalizeFirst(desc || "Professional Services"),
        details: "",
        quantity: qty,
        unit,
        unitPrice: price,
      });
      continue;
    }

    // Pattern B: "45,000 PKR for website redesign" or "$1,200 UI design"
    const amtFirstMatch = chunk.match(
      /^(?:for\s+)?(?:\$|€|£|₹|PKR|Rs\.?|USD|EUR|GBP|AED|SAR|INR)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?)?\s+(?:for\s+)?(.+)$/i
    );
    if (amtFirstMatch) {
      const price = parseNumberStr(amtFirstMatch[1]);
      const desc = amtFirstMatch[2].trim();
      if (price > 0 && desc.length >= 2) {
        items.push({
          id: `qf-${Date.now()}-${i}`,
          description: capitalizeFirst(desc),
          details: "",
          quantity: 1,
          unit: "item",
          unitPrice: price,
        });
        continue;
      }
    }

    // Pattern C: "Website redesign 45,000 PKR" or "SEO audit - $300"
    const descFirstMatch = chunk.match(
      /^(?:for\s+)?(.+?)\s*[-:@]?\s*(?:\$|€|£|₹|PKR|Rs\.?|USD|EUR|GBP|AED|SAR|INR)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:PKR|USD|EUR|GBP|AED|SAR|INR|Rs\.?)?$/i
    );
    if (descFirstMatch) {
      const desc = descFirstMatch[1].trim().replace(/[-:,]+$/, "").trim();
      const price = parseNumberStr(descFirstMatch[2]);
      if (price > 0 && desc.length >= 2) {
        items.push({
          id: `qf-${Date.now()}-${i}`,
          description: capitalizeFirst(desc),
          details: "",
          quantity: 1,
          unit: "item",
          unitPrice: price,
        });
      }
    }
  }

  if (items.length > 0) {
    patchData.items = items;
    summary.push(`${items.length} line item${items.length === 1 ? "" : "s"}`);
  }

  if (mode === "receipt" && items.length > 0) {
    patchCustomization.showAmountPaid = false;
  }

  return { patchData, patchCustomization, summary };
}

function capitalizeFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function incrementInvoiceNumber(current: string): string {
  const trimmed = (current || "").trim();
  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (!match) {
    return `${trimmed || "INV"}-001`;
  }
  const prefix = match[1];
  const digits = match[2];
  const nextNum = String(parseInt(digits, 10) + 1).padStart(digits.length, "0");
  return `${prefix}${nextNum}`;
}

export function swapDocumentPrefix(
  currentNumber: string,
  targetMode: DocumentMode
): string {
  const prefixMap: Record<DocumentMode, string> = {
    invoice: "INV",
    quotation: "QT",
    receipt: "RCT",
  };
  const nextPrefix = prefixMap[targetMode];
  if (/^(INV|QT|RCT)-/i.test(currentNumber)) {
    return currentNumber.replace(/^(INV|QT|RCT)-/i, `${nextPrefix}-`);
  }
  return currentNumber;
}
