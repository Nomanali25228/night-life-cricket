# Night Life Sports Club — Cricket Arena Website & Booking System

Complete production-ready customer website, zero-login slot booking engine, PDF invoice & receipt generator, WhatsApp document handoff, and mobile-first admin dashboard for **Night Life Sports Club (Cricket Arena)**.

## Brand Identity & Palette
All UI components, buttons, navigation, and generated PDF invoices use the exact color palette extracted from the original **Night Life Sports Club** logo (`public/images/night-life-logo.jpg`):
- **Obsidian Charcoal:** `#081818` / `#0E2020`
- **Turf Emerald Green:** `#005820` / `#085828`
- **Championship Gold:** `#E0C040` / `#E8CF68`
- **Night Floodlight Navy:** `#303858`
- **Crisp White:** `#FFFFFF`

## Features Implemented
- **Customer Website Pages:** Home (`/`), About Us (`/about`), Facilities (`/facilities`), Pricing (`/pricing`), Instant Booking (`/booking`), Contact Us (`/contact`), Privacy Policy (`/privacy-policy`), Terms & Conditions (`/terms`).
- **Zero-Login Booking Engine:** Live available/unavailable slot grid, atomic double-booking prevention, unique `NLSC-YYYYMMDD-XXXX` Booking IDs, server-side dynamic hourly pricing, and Coming Soon facility showcase with admin-configured prices.
- **Manual Payment Workflow (No Payment Gateway):**
  1. Customer books a slot without creating an account.
  2. Booking immediately appears in Admin Dashboard (`/admin`).
  3. Admin opens the booking, clicks **CREATE / SEND INVOICE**, enters Advance Payment Required, and generates a vector PDF invoice (`pdf-lib`) containing the original club logo, enabled bank/JazzCash/Easypaisa details, and mandatory verification instruction.
  4. Admin clicks **SEND INVOICE ON WHATSAPP** — uses Web Share API (`navigator.canShare({ files })`) on mobile devices for direct PDF attachment handoff to WhatsApp, or cleanly downloads the PDF and opens `https://wa.me/<customer_whatsapp>?text=...` with an explicit manual attachment checklist on desktop browsers (never pretending a PDF is attached when it is not).
  5. Admin uploads customer payment screenshot (does not auto-verify), verifies payment manually, marks advance received, and later collects remaining venue balance to generate an **Updated Final Payment Receipt PDF**.

## Supabase Production Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Run SQL Migrations** in the Supabase SQL Editor in order:
   - `supabase/migrations/001_schema.sql` (creates all 12 PostgreSQL tables)
   - `supabase/migrations/002_rls_and_rpc.sql` (enables RLS, creates private `invoices` & `payment-screenshots` storage buckets, and installs `create_booking_atomic` / `cancel_booking_atomic` RPCs)
   - `supabase/migrations/003_seed.sql` (seeds initial facilities and club settings — no fake bank details)
3. **Create an Admin User** in **Supabase Authentication → Users** (e.g. `admin@nightlifesportsclub.com`).
4. **Configure Environment Variables**:
   Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never exposed to browser)
   - `ADMIN_EMAILS` (comma-separated allowed admin emails)
   - Optional `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ADMIN_NOTIFICATION_EMAIL` for email confirmations.

> **Local Preview Mode:** When Supabase environment variables are not configured in `.env.local`, the server automatically runs with an atomic local JSON & file storage driver (`.local-data/`) and local admin sign-in (`LOCAL_ADMIN_EMAIL` / `LOCAL_ADMIN_PASSWORD`) so every workflow can be tested out of the box.

## Scripts
```bash
npm install
npm run dev      # Start development server
npm run build    # Build production bundle
npm run start    # Start production server
npm run lint     # Run ESLint
```
