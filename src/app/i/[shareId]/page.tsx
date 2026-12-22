import type { Metadata } from "next";
import { Suspense } from "react";
import { SharedInvoiceViewer } from "@/components/SharedInvoiceViewer";

export const metadata: Metadata = {
  title: "Live Invoice — InvoiceDesk",
  description: "View, verify, print, or download this invoice powered by InvoiceDesk.",
};

async function SharedInvoiceContent({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  return <SharedInvoiceViewer shareId={shareId} />;
}

function SharedInvoiceFallback() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-md border border-[#E2E8F0] bg-white rounded-md p-6 text-center shadow-sm">
        <p className="text-sm font-semibold text-[#0F172A]">Loading live invoice...</p>
        <p className="mt-1 text-xs text-[#64748B]">Preparing document preview and payment details.</p>
      </div>
    </div>
  );
}

export default function SharedInvoicePage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  return (
    <Suspense fallback={<SharedInvoiceFallback />}>
      <SharedInvoiceContent params={params} />
    </Suspense>
  );
}
