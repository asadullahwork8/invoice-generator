# InvoiceDesk — Customizable Next.js Invoice Generator

A clean, practical invoice generator built with **Next.js (App Router)**, **Tailwind CSS**, and **MongoDB**, ready for free-tier deployment on **Vercel** + **MongoDB Atlas (M0 Free Tier)**.

## Features

- **12 Built-in Customizable Invoice Templates**:
  1. Classic Ledger
  2. Executive Band
  3. Swiss Grid
  4. Sidebar Stripe
  5. Minimal Monochrome
  6. Corporate Split
  7. Editorial Serif
  8. Technical Spec
  9. Top Accent Bar
  10. Dark Header Prestige
  11. Boxed Statement
  12. Modern Studio
- **Full Customization**: Company logo upload, custom prominent accent colors (presets + hex color picker), typography (`Sans`, `Serif`, `Mono`), spacing density, 10 currencies, dynamic line items, tax/VAT/GST, percentage or fixed discount, shipping, amount paid, payment details, notes, terms, and optional signature line.
- **IP-Based Daily Quota (7 Invoices / 24 Hours)**:
  - Each IP address can generate up to **7 invoices per rolling 24-hour window**.
  - Once the quota is reached, further generation requests return HTTP `429` and display when the next slot unlocks (after 24 hours).
- **MongoDB Storage & Gated Invoice History**:
  - Every generated invoice (full invoice payload, template, customization, calculated totals, client IP, user agent, timestamp) is saved to the `invoices` collection in MongoDB for admin/owner access.
  - Free users do **not** have access to Invoice History. Clicking the **History Invoices** tab opens a modal informing them they are a free user and must purchase a plan before accessing history.
- **Zero-Cost PDF Export**: Client-side high-DPI A4 PDF generation (`html2canvas-pro` + `jsPDF`) and clean `@media print` support — no heavy server-side Chromium needed, keeping Vercel Hobby hosting completely free.

## Local Development

```bash
npm install
cp .env.example .env.local
# Add your MONGODB_URI in .env.local (optional during local dev; falls back to .local-data/invoices.json if omitted)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Free Deployment on Vercel + MongoDB Atlas

1. **Create a Free MongoDB Atlas Database**:
   - Sign up at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create an **M0 Free** cluster.
   - Under **Database Access**, create a database user with read/write permissions.
   - Under **Network Access**, allow access from anywhere (`0.0.0.0/0`) so Vercel serverless functions can connect.
   - Click **Connect -> Drivers** and copy your `MONGODB_URI` connection string.

2. **Deploy to Vercel (Hobby Free Tier)**:
   - Push this repository to GitHub, GitLab, or Bitbucket.
   - Import the repository in [vercel.com](https://vercel.com).
   - Add the following Environment Variables in Vercel Project Settings:
     - `MONGODB_URI` — your MongoDB Atlas connection string (required in production)
     - `MONGODB_DB` — optional database name (defaults to `invoice_generator`)
     - `ADMIN_API_KEY` — optional secret key if you want to query `GET /api/admin/invoices` via header `x-admin-key`
   - Click **Deploy**.

## Accessing Stored Invoices (Owner)

All generated invoices are stored in MongoDB under `<MONGODB_DB>.invoices`. You can inspect them directly in **MongoDB Atlas -> Browse Collections**, or query:

```bash
curl -H "x-admin-key: YOUR_ADMIN_API_KEY" https://your-app.vercel.app/api/admin/invoices
```
