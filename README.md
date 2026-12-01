# PharmaCookies Cloud — Pharmacy POS & Management SaaS (Frontend)

Modern Next.js 15 (App Router, TypeScript, Tailwind CSS) frontend for the multi-tenant **Pharmacy POS & Management SaaS Platform**.

- **Live Website:** https://pharmacookies.vercel.app/
- **Production API:** https://pharmacookies-backend.vercel.app/api/v1

## Features

- **SaaS Super Admin Console**: MRR/ARR analytics, pharmacy approvals, subscription plans, payments, announcements, platform settings & audit logs.
- **Pharmacy POS Terminal**: Fast barcode scanning, FEFO automatic batch picking, percentage discount, split payments (Cash, bKash, Nagad, Card, Bank), due sales, 80mm thermal receipts & PDF invoices.
- **Purchases & Companies (GRN)**: Company-bound medicine catalog, keyboard-first purchase entry (`F2`/`F4`/`F8`/`Ctrl+Enter`), Pack/Piece conversion, `MM/YY` expiry validation, bonus quantity, Excel/CSV bulk import & printable GRN vouchers.
- **Inventory, Prescriptions, Customers, Finance & Reports**: Real-time multi-branch stock tracking, inter-branch transfers, cash registers, P&L & Excel/PDF exports.

## Getting Started

1. Copy `.env.example` to `.env.local` and point `NEXT_PUBLIC_API_URL` to your backend API:
   ```bash
   cp .env.example .env.local
   ```
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
   ```
2. Install dependencies and run the development server:
   ```bash
   npm install
   npm run dev
   ```
3. Production build:
   ```bash
   npm run build
   npm start
   ```
