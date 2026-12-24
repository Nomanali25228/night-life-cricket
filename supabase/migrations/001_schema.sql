-- ============================================================================
-- Night Life Sports Club - Complete PostgreSQL / Supabase Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Customers (No login/account required)
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_whatsapp ON public.customers (whatsapp_number);

-- 2. Facilities
CREATE TABLE IF NOT EXISTS public.facilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sport_type TEXT NOT NULL DEFAULT 'Cricket',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  base_hourly_rate NUMERIC(12, 2) NOT NULL CHECK (base_hourly_rate >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_booking_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_coming_soon BOOLEAN NOT NULL DEFAULT FALSE,
  coming_soon_price_label TEXT,
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Dynamic Hourly Pricing Rules (by day of week and/or time window)
CREATE TABLE IF NOT EXISTS public.pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  rule_name TEXT NOT NULL,
  day_of_week INTEGER[] DEFAULT NULL, -- 0=Sun..6=Sat, NULL means all days
  start_hour INTEGER CHECK (start_hour >= 0 AND start_hour <= 23),
  end_hour INTEGER CHECK (end_hour >= 1 AND end_hour <= 24),
  hourly_rate NUMERIC(12, 2) NOT NULL CHECK (hourly_rate >= 0),
  priority INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pricing_facility ON public.pricing (facility_id, is_active);

-- 4. Bookings (Snapshots quoted hourly_rate & total_amount permanently)
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE RESTRICT,
  facility_name_snapshot TEXT NOT NULL,
  booking_date DATE NOT NULL,
  start_hour INTEGER NOT NULL CHECK (start_hour >= 0 AND start_hour <= 23),
  duration_hours INTEGER NOT NULL CHECK (duration_hours >= 1 AND duration_hours <= 12),
  end_hour INTEGER NOT NULL CHECK (end_hour >= 1 AND end_hour <= 35),
  hourly_rate_snapshot NUMERIC(12, 2) NOT NULL CHECK (hourly_rate_snapshot >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  advance_required NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (advance_required >= 0),
  advance_paid NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (advance_paid >= 0),
  venue_paid NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (venue_paid >= 0),
  remaining_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (remaining_amount >= 0),
  status TEXT NOT NULL DEFAULT 'New Booking' CHECK (
    status IN (
      'New Booking',
      'Invoice Created',
      'Invoice Sent',
      'Advance Awaiting',
      'Screenshot Received',
      'Advance Received',
      'Confirmed',
      'Completed',
      'Cancelled'
    )
  ),
  notes TEXT,
  cancelled_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_date ON public.bookings (booking_date DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings (status);
CREATE INDEX IF NOT EXISTS idx_bookings_code ON public.bookings (booking_code);

-- 5. Time Slots (One row per occupied or admin-blocked hour: guarantees zero double-booking)
CREATE TABLE IF NOT EXISTS public.time_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id UUID NOT NULL REFERENCES public.facilities(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  start_hour INTEGER NOT NULL CHECK (start_hour >= 0 AND start_hour <= 23),
  end_hour INTEGER NOT NULL CHECK (end_hour >= 1 AND end_hour <= 24),
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  block_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_facility_date_hour UNIQUE (facility_id, slot_date, start_hour)
);

CREATE INDEX IF NOT EXISTS idx_time_slots_lookup ON public.time_slots (facility_id, slot_date);

-- 6. Payment Methods (No fake defaults; admin adds/enables real details)
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('bank', 'jazzcash', 'easypaisa')),
  label TEXT NOT NULL,
  bank_name TEXT,
  account_title TEXT NOT NULL,
  account_number TEXT,
  iban TEXT,
  mobile_number TEXT,
  instructions TEXT,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Invoices (Supports versioning, advance invoices, and updated final receipts)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  version INTEGER NOT NULL DEFAULT 1,
  invoice_type TEXT NOT NULL DEFAULT 'advance_invoice' CHECK (invoice_type IN ('advance_invoice', 'final_receipt')),
  total_amount NUMERIC(12, 2) NOT NULL,
  advance_required NUMERIC(12, 2) NOT NULL DEFAULT 0,
  advance_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  venue_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  remaining_amount NUMERIC(12, 2) NOT NULL,
  payment_methods_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  pdf_storage_path TEXT,
  pdf_filename TEXT,
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Generated', 'Ready to Share', 'Shared', 'Sent')),
  shared_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_booking ON public.invoices (booking_id, version DESC);

-- 8. Payment Screenshots (Uploaded by admin after customer sends SS on WhatsApp)
CREATE TABLE IF NOT EXISTS public.payment_screenshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  uploaded_by TEXT NOT NULL DEFAULT 'admin',
  claimed_amount NUMERIC(12, 2),
  transaction_reference TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_screenshots_booking ON public.payment_screenshots (booking_id, created_at DESC);

-- 9. Payments (Immutable payment audit trail)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  payment_stage TEXT NOT NULL CHECK (payment_stage IN ('advance', 'venue_final', 'partial')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('Bank Transfer', 'JazzCash', 'Easypaisa', 'Cash')),
  transaction_reference TEXT,
  screenshot_id UUID REFERENCES public.payment_screenshots(id) ON DELETE SET NULL,
  verified_by TEXT,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_booking ON public.payments (booking_id, created_at DESC);

-- 10. Admin Settings (Single-row club configuration)
CREATE TABLE IF NOT EXISTS public.admin_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  club_name TEXT NOT NULL DEFAULT 'Night Life Sports Club',
  tagline TEXT NOT NULL DEFAULT 'Premier Floodlit Cricket Arena & Night Sports Complex',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  opening_hour INTEGER NOT NULL DEFAULT 18 CHECK (opening_hour >= 0 AND opening_hour <= 23),
  closing_hour INTEGER NOT NULL DEFAULT 24 CHECK (closing_hour >= 1 AND closing_hour <= 24),
  default_advance_percentage NUMERIC(5, 2) NOT NULL DEFAULT 25,
  currency_symbol TEXT NOT NULL DEFAULT 'Rs.',
  email_notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Booking Activity Logs
CREATE TABLE IF NOT EXISTS public.booking_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  actor TEXT NOT NULL DEFAULT 'system',
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_booking ON public.booking_activity_logs (booking_id, created_at DESC);

-- 12. Notifications History
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('admin_alert', 'email', 'whatsapp')),
  recipient TEXT NOT NULL,
  subject TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'sent', 'failed', 'skipped')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
