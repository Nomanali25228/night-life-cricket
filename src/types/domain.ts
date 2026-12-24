export type BookingStatus =
  | "New Booking"
  | "Invoice Created"
  | "Invoice Sent"
  | "Advance Awaiting"
  | "Screenshot Received"
  | "Advance Received"
  | "Confirmed"
  | "Completed"
  | "Cancelled";

export const BOOKING_STATUSES: BookingStatus[] = [
  "New Booking",
  "Invoice Created",
  "Invoice Sent",
  "Advance Awaiting",
  "Screenshot Received",
  "Advance Received",
  "Confirmed",
  "Completed",
  "Cancelled",
];

export type InvoiceStatus =
  | "Draft"
  | "Generated"
  | "Ready to Share"
  | "Shared"
  | "Sent";

export type InvoiceType = "advance_invoice" | "final_receipt";

export type PaymentMethodType = "bank" | "jazzcash" | "easypaisa";

export type RecordedPaymentMethod =
  | "Bank Transfer"
  | "JazzCash"
  | "Easypaisa"
  | "Cash";

export type PaymentStage = "advance" | "venue_final" | "partial";

export interface Customer {
  id: string;
  full_name: string;
  whatsapp_number: string;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Facility {
  id: string;
  name: string;
  slug: string;
  sport_type: string;
  description: string;
  image_url: string | null;
  base_hourly_rate: number;
  is_active: boolean;
  is_booking_enabled: boolean;
  is_coming_soon: boolean;
  coming_soon_price_label: string | null;
  specs: string[];
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PricingRule {
  id: string;
  facility_id: string;
  rule_name: string;
  day_of_week: number[] | null;
  start_hour: number | null;
  end_hour: number | null;
  hourly_rate: number;
  priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TimeSlotRecord {
  id: string;
  facility_id: string;
  booking_id: string | null;
  slot_date: string;
  start_hour: number;
  end_hour: number;
  is_blocked: boolean;
  block_reason: string | null;
  created_at: string;
}

export interface PaymentMethodConfig {
  id: string;
  type: PaymentMethodType;
  label: string;
  bank_name: string | null;
  account_title: string;
  account_number: string | null;
  iban: string | null;
  mobile_number: string | null;
  instructions: string | null;
  is_enabled: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface InvoiceRecord {
  id: string;
  booking_id: string;
  invoice_number: string;
  version: number;
  invoice_type: InvoiceType;
  total_amount: number;
  advance_required: number;
  advance_paid: number;
  venue_paid: number;
  remaining_amount: number;
  payment_methods_snapshot: PaymentMethodConfig[];
  pdf_storage_path: string | null;
  pdf_filename: string | null;
  status: InvoiceStatus;
  shared_at: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface PaymentScreenshotRecord {
  id: string;
  booking_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  uploaded_by: string;
  claimed_amount: number | null;
  transaction_reference: string | null;
  verification_status: "pending" | "verified" | "rejected";
  verified_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  booking_id: string;
  payment_stage: PaymentStage;
  amount: number;
  payment_method: RecordedPaymentMethod;
  transaction_reference: string | null;
  screenshot_id: string | null;
  verified_by: string | null;
  verified_at: string;
  notes: string | null;
  created_at: string;
}

export interface AdminSettings {
  id: number;
  club_name: string;
  tagline: string;
  whatsapp_number: string;
  contact_phone: string;
  contact_email: string;
  address: string;
  opening_hour: number;
  closing_hour: number;
  default_advance_percentage: number;
  currency_symbol: string;
  email_notifications_enabled: boolean;
  updated_at: string;
}

export interface BookingActivityLog {
  id: string;
  booking_id: string;
  actor: string;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  booking_id: string | null;
  channel: "admin_alert" | "email" | "whatsapp";
  recipient: string;
  subject: string | null;
  message: string;
  status: "recorded" | "sent" | "failed" | "skipped";
  error_message: string | null;
  created_at: string;
}

export type InquiryStatus = "New" | "Reviewed" | "Replied" | "Resolved";

export const INQUIRY_STATUSES: InquiryStatus[] = [
  "New",
  "Reviewed",
  "Replied",
  "Resolved",
];

export interface ContactInquiry {
  id: string;
  inquiry_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  message: string;
  status: InquiryStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingRecord {
  id: string;
  booking_code: string;
  customer_id: string;
  facility_id: string;
  facility_name_snapshot: string;
  booking_date: string;
  start_hour: number;
  duration_hours: number;
  end_hour: number;
  hourly_rate_snapshot: number;
  total_amount: number;
  advance_required: number;
  advance_paid: number;
  venue_paid: number;
  remaining_amount: number;
  status: BookingStatus;
  notes: string | null;
  cancelled_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingWithDetails extends BookingRecord {
  customer: Customer;
  facility?: Facility;
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  screenshots: PaymentScreenshotRecord[];
  activity_logs: BookingActivityLog[];
}

export interface DashboardMetrics {
  totalBookings: number;
  todayBookings: number;
  upcomingBookings: number;
  pendingInvoices: number;
  advancePaymentsAwaiting: number;
  advancePaymentsReceived: number;
  remainingPayments: number;
  totalRevenue: number;
}
