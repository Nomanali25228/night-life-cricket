-- ============================================================================
-- Night Life Sports Club - Row Level Security, Storage Buckets & Atomic RPCs
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_screenshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Public read-only policies ONLY for catalog/pricing (non-sensitive)
DROP POLICY IF EXISTS "Public can view active facilities" ON public.facilities;
CREATE POLICY "Public can view active facilities"
  ON public.facilities FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public can view active pricing" ON public.pricing;
CREATE POLICY "Public can view active pricing"
  ON public.pricing FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

-- Note: All sensitive tables (customers, bookings, invoices, payments,
-- payment_screenshots, payment_methods, admin_settings, logs, notifications)
-- intentionally have NO anon SELECT/INSERT/UPDATE/DELETE policies.
-- Server-side Next.js API routes use SUPABASE_SERVICE_ROLE_KEY strictly on the server
-- and enforce Zod validation + Supabase Auth admin session verification.

-- Private Storage Buckets for PDFs and Payment Screenshots
INSERT INTO storage.buckets (id, name, public)
VALUES ('invoices', 'invoices', FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-screenshots', 'payment-screenshots', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Atomic Booking Creation RPC (prevents double booking via transaction + UNIQUE constraint)
CREATE OR REPLACE FUNCTION public.create_booking_atomic(
  p_booking_code TEXT,
  p_full_name TEXT,
  p_whatsapp_number TEXT,
  p_email TEXT,
  p_facility_id UUID,
  p_booking_date DATE,
  p_start_hour INTEGER,
  p_duration_hours INTEGER,
  p_hourly_rate NUMERIC,
  p_total_amount NUMERIC,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_facility RECORD;
  v_customer_id UUID;
  v_booking_id UUID;
  v_end_hour INTEGER;
  v_hour_offset INTEGER;
  v_slot_date DATE;
  v_slot_hour INTEGER;
BEGIN
  IF p_duration_hours < 1 OR p_duration_hours > 12 THEN
    RAISE EXCEPTION 'INVALID_DURATION: Duration must be between 1 and 12 hours';
  END IF;

  SELECT id, name, is_active, is_booking_enabled, is_coming_soon
  INTO v_facility
  FROM public.facilities
  WHERE id = p_facility_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FACILITY_NOT_FOUND: Selected facility does not exist';
  END IF;

  IF NOT v_facility.is_active OR v_facility.is_coming_soon OR NOT v_facility.is_booking_enabled THEN
    RAISE EXCEPTION 'FACILITY_UNAVAILABLE: Booking is currently disabled for this facility';
  END IF;

  -- Create or reuse customer record by WhatsApp number
  SELECT id INTO v_customer_id
  FROM public.customers
  WHERE whatsapp_number = p_whatsapp_number
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_customer_id IS NULL THEN
    INSERT INTO public.customers (full_name, whatsapp_number, email)
    VALUES (p_full_name, p_whatsapp_number, NULLIF(TRIM(p_email), ''))
    RETURNING id INTO v_customer_id;
  ELSE
    UPDATE public.customers
    SET full_name = p_full_name,
        email = COALESCE(NULLIF(TRIM(p_email), ''), email),
        updated_at = NOW()
    WHERE id = v_customer_id;
  END IF;

  v_end_hour := p_start_hour + p_duration_hours;

  INSERT INTO public.bookings (
    booking_code,
    customer_id,
    facility_id,
    facility_name_snapshot,
    booking_date,
    start_hour,
    duration_hours,
    end_hour,
    hourly_rate_snapshot,
    total_amount,
    advance_required,
    advance_paid,
    venue_paid,
    remaining_amount,
    status,
    notes
  )
  VALUES (
    p_booking_code,
    v_customer_id,
    p_facility_id,
    v_facility.name,
    p_booking_date,
    p_start_hour,
    p_duration_hours,
    v_end_hour,
    p_hourly_rate,
    p_total_amount,
    0,
    0,
    0,
    p_total_amount,
    'New Booking',
    NULLIF(TRIM(p_notes), '')
  )
  RETURNING id INTO v_booking_id;

  -- Reserve each occupied hour atomically
  FOR v_hour_offset IN 0..(p_duration_hours - 1) LOOP
    v_slot_hour := (p_start_hour + v_hour_offset) % 24;
    v_slot_date := p_booking_date + ((p_start_hour + v_hour_offset) / 24);

    BEGIN
      INSERT INTO public.time_slots (
        facility_id,
        booking_id,
        slot_date,
        start_hour,
        end_hour,
        is_blocked
      )
      VALUES (
        p_facility_id,
        v_booking_id,
        v_slot_date,
        v_slot_hour,
        v_slot_hour + 1,
        FALSE
      );
    EXCEPTION
      WHEN unique_violation THEN
        RAISE EXCEPTION 'SLOT_CONFLICT: One or more selected time slots are already booked or blocked';
    END;
  END LOOP;

  INSERT INTO public.booking_activity_logs (booking_id, actor, action, details)
  VALUES (
    v_booking_id,
    'customer',
    'Booking Created',
    jsonb_build_object(
      'booking_code', p_booking_code,
      'facility', v_facility.name,
      'booking_date', p_booking_date,
      'start_hour', p_start_hour,
      'duration_hours', p_duration_hours,
      'total_amount', p_total_amount
    )
  );

  INSERT INTO public.notifications (booking_id, channel, recipient, subject, message, status)
  VALUES (
    v_booking_id,
    'admin_alert',
    'admin',
    'New Booking: ' || p_booking_code,
    p_full_name || ' booked ' || v_facility.name || ' on ' || p_booking_date::TEXT || ' for ' || p_duration_hours::TEXT || ' hour(s).',
    'recorded'
  );

  RETURN jsonb_build_object(
    'booking_id', v_booking_id,
    'booking_code', p_booking_code,
    'customer_id', v_customer_id,
    'facility_name', v_facility.name
  );
END;
$$;

-- Atomic Booking Cancellation (frees time slots immediately)
CREATE OR REPLACE FUNCTION public.cancel_booking_atomic(
  p_booking_id UUID,
  p_reason TEXT DEFAULT NULL,
  p_actor TEXT DEFAULT 'admin'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.bookings
  SET status = 'Cancelled',
      cancelled_reason = COALESCE(NULLIF(TRIM(p_reason), ''), cancelled_reason),
      updated_at = NOW()
  WHERE id = p_booking_id;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  DELETE FROM public.time_slots
  WHERE booking_id = p_booking_id;

  INSERT INTO public.booking_activity_logs (booking_id, actor, action, details)
  VALUES (
    p_booking_id,
    p_actor,
    'Booking Cancelled',
    jsonb_build_object('reason', COALESCE(p_reason, 'Cancelled by admin'))
  );

  RETURN TRUE;
END;
$$;
