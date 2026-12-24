import {
  formatBookingDate,
  formatCurrency,
  formatTimeRange,
} from "@/lib/brand";
import type {
  BookingWithDetails,
  InvoiceRecord,
  PaymentMethodConfig,
} from "@/types/domain";

/**
 * Normalizes Pakistani / international WhatsApp numbers for wa.me deep links.
 * e.g. "0300-1234567" -> "923001234567", "+92 300 1234567" -> "923001234567"
 */
export function normalizeWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  return digits;
}

export function formatPaymentMethodsForWhatsApp(
  methods: PaymentMethodConfig[]
): string {
  const enabled = methods.filter((m) => m.is_enabled);
  if (enabled.length === 0) {
    return "Payment details will be shared by Night Life Sports Club administration.";
  }

  return enabled
    .map((m) => {
      const lines: string[] = [`• ${m.label}`];
      if (m.bank_name) lines.push(`  Bank: ${m.bank_name}`);
      if (m.account_title) lines.push(`  Account Title: ${m.account_title}`);
      if (m.account_number) lines.push(`  Account Number: ${m.account_number}`);
      if (m.iban) lines.push(`  IBAN: ${m.iban}`);
      if (m.mobile_number) lines.push(`  Mobile Number: ${m.mobile_number}`);
      if (m.instructions) lines.push(`  Note: ${m.instructions}`);
      return lines.join("\n");
    })
    .join("\n\n");
}

export function buildWhatsAppInvoiceMessage(
  booking: BookingWithDetails,
  invoice: InvoiceRecord,
  paymentMethods: PaymentMethodConfig[],
  currencySymbol = "Rs."
): string {
  const methodsToUse =
    invoice.payment_methods_snapshot?.length > 0
      ? invoice.payment_methods_snapshot
      : paymentMethods.filter((m) => m.is_enabled);

  if (invoice.invoice_type === "final_receipt") {
    return [
      `Hello ${booking.customer.full_name}!`,
      ``,
      `Thank you for playing at Night Life Sports Club (Cricket Arena).`,
      ``,
      `Updated Payment Receipt (${invoice.invoice_number}):`,
      `Booking ID: ${booking.booking_code}`,
      `Facility: ${booking.facility_name_snapshot}`,
      `Date: ${formatBookingDate(booking.booking_date)}`,
      `Time: ${formatTimeRange(booking.start_hour, booking.duration_hours)}`,
      `Duration: ${booking.duration_hours} Hour(s)`,
      ``,
      `Total Amount: ${formatCurrency(invoice.total_amount, currencySymbol)}`,
      `Advance Paid: ${formatCurrency(invoice.advance_paid, currencySymbol)}`,
      `Venue Payment Received: ${formatCurrency(invoice.venue_paid, currencySymbol)}`,
      `Outstanding Balance: ${formatCurrency(invoice.remaining_amount, currencySymbol)}`,
      `Status: ${invoice.remaining_amount <= 0 ? "FULLY PAID" : "PARTIAL PAYMENT"}`,
      ``,
      `Thank you!`,
      `Night Life Sports Club`,
    ].join("\n");
  }

  return [
    `Hello ${booking.customer.full_name}!`,
    ``,
    `Thank you for choosing Cricket Arena (Night Life Sports Club).`,
    ``,
    `Your booking details:`,
    ``,
    `Invoice No: ${invoice.invoice_number}`,
    `Booking ID: ${booking.booking_code}`,
    `Facility: ${booking.facility_name_snapshot}`,
    `Date: ${formatBookingDate(booking.booking_date)}`,
    `Time: ${formatTimeRange(booking.start_hour, booking.duration_hours)}`,
    `Duration: ${booking.duration_hours} Hour(s)`,
    ``,
    `Total Amount: ${formatCurrency(invoice.total_amount, currencySymbol)}`,
    `Advance Payment Required: ${formatCurrency(invoice.advance_required, currencySymbol)}`,
    `Remaining Amount: ${formatCurrency(invoice.remaining_amount, currencySymbol)}`,
    ``,
    `Payment Details:`,
    formatPaymentMethodsForWhatsApp(methodsToUse),
    ``,
    `IMPORTANT:`,
    `After making your advance payment, please send a screenshot (SS) of your payment receipt on this WhatsApp number for verification.`,
    ``,
    `Your booking will be confirmed after payment verification.`,
    ``,
    `Thank you!`,
    `Night Life Sports Club - Cricket Arena.`,
  ].join("\n");
}

export function buildWhatsAppChatUrl(
  phoneNumber: string,
  message: string
): string {
  const normalized = normalizeWhatsAppNumber(phoneNumber);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
