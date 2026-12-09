# BillKaro — Billing & Subscription Management SaaS

A full-stack **Billing & Subscription Management SaaS** built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, and **MongoDB (Mongoose)**.

## Features

- **Revenue & Analytics Dashboard (`/`)**:
  - Monthly Recurring Revenue (MRR) & Annualized Run Rate (ARR)
  - Recorded Revenue from settled payments
  - Active subscriptions & open/overdue invoice totals
  - 6-month revenue trend chart, upcoming renewals, and invoices requiring action
- **Customer Management (`/customers`, `/customers/[id]`)**:
  - Create, search, filter, update, and delete customer profiles with structured billing addresses
  - 360° customer detail page showing subscriptions, invoices, and payment history
- **Product & Pricing Management (`/products`)**:
  - Create, edit, enable/disable, and delete products
  - Define `monthly`, `yearly`, and `one_time` pricing plans with feature lists and active toggles
- **Subscription Management (`/subscriptions`)**:
  - Create recurring subscriptions with start & next billing dates
  - Track `Active`, `Paused`, `Past Due`, and `Cancelled` statuses
  - Upgrade or downgrade plans with full audit history timeline
  - Simulate billing cycle renewals (auto-generates an invoice and advances `nextBillingDate`)
- **Invoice Management & PDF Export (`/invoices`)**:
  - Multi-line-item invoice builder with catalog quick-add, discounts, tax rate, and unique `INV-YYYY-XXXX` numbering
  - Track `Draft`, `Pending`, `Paid`, and `Overdue` statuses
  - Download formatted PDF invoices via `jspdf` + `jspdf-autotable`
- **Payment Records (`/payments`)**:
  - Record simulated payments against invoices (`Card (Simulated)`, `Bank Transfer`, `UPI`, `Wire`, `Manual`)
  - Simulate payment status transitions (`Pending` / `Failed` → `Succeeded`) with automatic invoice status synchronization
- **Public Pricing Page (`/pricing`)**:
  - Customer-facing catalog of active products and plans with billing interval filtering

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Next.js API Route Handlers (`/api/*`)
- **Database:** MongoDB with Mongoose ODM
- **PDF Generation:** `jspdf` & `jspdf-autotable`

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables by copying `.env.example` to `.env.local`:
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/billkaro_billing
   AUTH_SECRET=replace-with-a-secure-random-secret
   ```
   For production or Vercel deployment, use your **MongoDB Atlas** connection string.

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000` and click **Load Sample Billing Data** (or **Reset Demo Data** in the sidebar) to populate sample customers, products, subscriptions, invoices, and payments.

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the project in **Vercel**.
3. Add `MONGODB_URI` in **Project Settings → Environment Variables** (pointing to MongoDB Atlas).
4. Deploy.
