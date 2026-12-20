import {
  CURRENCIES,
  CurrencyCode,
  InvoiceCustomization,
  InvoiceData,
  InvoiceTotals,
} from "@/types/invoice";

export function calculateInvoiceTotals(
  data: InvoiceData,
  customization: InvoiceCustomization
): InvoiceTotals {
  const subtotal = data.items.reduce((sum, item) => {
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    const price = Number.isFinite(item.unitPrice)
      ? Math.max(0, item.unitPrice)
      : 0;
    return sum + qty * price;
  }, 0);

  let discountAmount = 0;
  if (customization.showDiscount && data.discountValue > 0) {
    if (data.discountType === "percent") {
      const clampedPct = Math.min(100, Math.max(0, data.discountValue));
      discountAmount = subtotal * (clampedPct / 100);
    } else {
      discountAmount = Math.min(subtotal, Math.max(0, data.discountValue));
    }
  }

  const taxableAmount = Math.max(0, subtotal - discountAmount);

  const taxAmount =
    customization.showTax && data.taxRate > 0
      ? taxableAmount * (Math.max(0, data.taxRate) / 100)
      : 0;

  const shippingAmount =
    customization.showShipping && data.shipping > 0
      ? Math.max(0, data.shipping)
      : 0;

  const total = taxableAmount + taxAmount + shippingAmount;

  const amountPaid =
    customization.showAmountPaid && data.amountPaid > 0
      ? Math.max(0, data.amountPaid)
      : 0;

  const balanceDue = Math.max(0, total - amountPaid);

  return {
    subtotal: roundCurrency(subtotal),
    discountAmount: roundCurrency(discountAmount),
    taxableAmount: roundCurrency(taxableAmount),
    taxAmount: roundCurrency(taxAmount),
    shippingAmount: roundCurrency(shippingAmount),
    total: roundCurrency(total),
    amountPaid: roundCurrency(amountPaid),
    balanceDue: roundCurrency(balanceDue),
  };
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount: number, currencyCode: CurrencyCode): string {
  const currency =
    CURRENCIES.find((c) => c.code === currencyCode) ?? CURRENCIES[0];
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const decimals = currencyCode === "JPY" ? 0 : 2;
  const formattedNumber = safeAmount.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  if (currency.symbol.length > 2) {
    return `${currency.symbol} ${formattedNumber}`;
  }
  return `${currency.symbol}${formattedNumber}`;
}

export function formatDateDisplay(isoDate: string): string {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return isoDate;

  const date = new Date(Date.UTC(year, month - 1, day));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  });
}

export function formatTimeRemaining(resetAtIso: string | null): string {
  if (!resetAtIso) return "24 hours";
  const diffMs = new Date(resetAtIso).getTime() - Date.now();
  if (diffMs <= 0) return "a few moments";

  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${minutes}m`;
}
