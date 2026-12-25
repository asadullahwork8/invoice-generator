export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://invoice-generator-drab-seven-75.vercel.app";

export const SEO_CONFIG = {
  siteName: "InvoiceDesk",
  title:
    "Free Online Invoice Generator — 12 Customizable PDF, Word & Excel Templates | InvoiceDesk",
  titleTemplate: "%s | InvoiceDesk",
  description:
    "Create and download professional invoices, quotations, and paid receipts free in seconds. Choose from 12 customizable templates, edit live on A4, export PDF, Word (.docx), or Excel (.xlsx), embed QR codes, and share live invoice links via WhatsApp.",
  ogTitle:
    "InvoiceDesk — Free Online Invoice Generator (PDF, Word, Excel & WhatsApp)",
  ogDescription:
    "Build polished invoices, quotations & paid receipts in seconds. 12 live-editable templates, Quick-Fill smart parser, QR payment codes, and 1-click WhatsApp live links. Free to start.",
  twitterTitle:
    "InvoiceDesk — Free Online Invoice Generator with 12 Templates",
  twitterDescription:
    "Create customized invoices, quotations & paid receipts online. Export PDF, Word & Excel or send a live tracked link on WhatsApp — free, no signup required.",
  keywords: [
    "free invoice generator",
    "online invoice generator",
    "invoice maker",
    "customizable invoice templates",
    "PDF invoice generator",
    "Word invoice template",
    "Excel invoice generator",
    "WhatsApp invoice generator",
    "live shareable invoice link",
    "quotation generator",
    "paid receipt generator",
    "GST tax invoice maker",
    "freelancer invoice generator",
    "small business invoice software",
    "Pakistan PKR invoice generator",
    "QR code invoice maker",
    "InvoiceDesk",
  ],
};

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export const SEO_FAQS: SeoFaqItem[] = [
  {
    question: "Is InvoiceDesk free to use without creating an account?",
    answer:
      "Yes. Any user can immediately create, customize, and export up to 7 unique invoices per day for free from their IP address with no sign-up required. Paid plans (Basic, Pro, and Premium) are available if you need higher daily limits, saved invoice history, or watermark removal.",
  },
  {
    question:
      "Does re-downloading or sharing the same invoice on WhatsApp use extra daily quota?",
    answer:
      "No. InvoiceDesk automatically detects unchanged invoices. Once an invoice is generated, you can download it again in PDF, Word (.docx), or Excel (.xlsx), print it, copy the live link, or share it multiple times on WhatsApp without using any additional daily quota. A new quota credit is only used when you edit the invoice content (such as price, items, title, client, or dates).",
  },
  {
    question: "What file formats can I export my invoice in?",
    answer:
      "You can export every invoice template as a print-ready A4 PDF, an editable Microsoft Word document (.docx), a structured Microsoft Excel spreadsheet (.xlsx), direct browser Print, or a live shareable web link (/i/...) that clients can open on any phone or desktop.",
  },
  {
    question: "How does 1-click WhatsApp sharing and client view tracking work?",
    answer:
      "When you click the WhatsApp button, InvoiceDesk generates a secure live link for your invoice and opens WhatsApp with a pre-formatted message showing the invoice number, total amount due, and direct link. When your client opens the link, InvoiceDesk records the view count and lets the client submit their payment confirmation reference.",
  },
  {
    question: "Can I create Quotations and Paid Receipts in addition to Invoices?",
    answer:
      "Yes. Use the 1-click Document Mode switcher to toggle between Quotation (QUO-), Invoice (INV-), and Paid Receipt (REC-). Switching to Paid Receipt automatically stamps a clean rotated green PAID ink stamp with the paid date onto your document.",
  },
  {
    question: "How does the Quick Fill bar work?",
    answer:
      "Instead of typing into every field manually, you can type a single sentence such as \"Bill Ali Traders 45,000 PKR for website + 15,000 PKR SEO, 8% GST, due in 7 days\" into the Quick Fill bar. InvoiceDesk instantly parses the client name, line items, currency, tax rate, and due date directly into your live invoice.",
  },
  {
    question: "Can I add my business logo, payment details, and a QR code?",
    answer:
      "Yes. Click directly on the logo area on the live invoice to upload your company logo, type your bank, EasyPaisa, JazzCash, or IBAN details in the payment section, and enable the embedded QR Code to link clients directly to your payment URL or live invoice verification page.",
  },
  {
    question: "How do I remove the InvoiceDesk watermark from my invoices?",
    answer:
      "Free invoices include a subtle InvoiceDesk watermark. Upgrading to Basic (200 PKR), Pro (399 PKR), or Premium (999 PKR) unlocks the Remove Watermark toggle in the Customize panel, increases your daily invoice quota, and unlocks full cloud Invoice History.",
  },
  {
    question: "Which currencies and tax labels are supported?",
    answer:
      "InvoiceDesk supports PKR, USD, EUR, GBP, AED, SAR, CAD, AUD, and INR out of the box, along with editable tax labels (GST, VAT, Sales Tax, Withholding Tax), percentage or flat discounts, shipping charges, and partial amount-paid balance tracking.",
  },
  {
    question: "Will my business details and frequent clients be remembered next time?",
    answer:
      "Yes. You can save your Business Profile (company name, logo, address, currency, and payment instructions) and store repeat clients in your browser's Client Book. Combined with the Next # smart repeat button, you can issue your next numbered invoice in under 10 seconds.",
  },
];
