import type { BookingStatus, InquiryStatus, InvoiceStatus } from "@/types/domain";

/**
 * Exact Color Palette extracted from Night Life Sports Club original logo:
 * - Obsidian Charcoal (shield interior & ribbon center): #081818
 * - Elevated Dark Turf Slate: #0E2020 / #142A2A
 * - Turf Emerald Green (wings, ribbon tails, SPORTS text): #005820 / #085828
 * - Championship Gold (shield trim, stars, Club script): #E0C040 / #E0C850
 * - Night Floodlight Navy (outer emblem gradient): #303858
 * - Crisp White: #FFFFFF
 * - Neutral Ash Slate: #707878
 */
export const BRAND_COLORS = {
  obsidian: "#081818",
  obsidianCard: "#0E2020",
  obsidianElevated: "#142A2A",
  turfGreen: "#005820",
  turfGreenMid: "#085828",
  turfGreenLight: "#0C7A36",
  gold: "#E0C040",
  goldLight: "#E8CF68",
  goldDark: "#B89A24",
  floodlightNavy: "#303858",
  white: "#FFFFFF",
  offWhite: "#F8F8F8",
  slate: "#707878",
  slateLight: "#98A0A0",
} as const;

export const MANDATORY_INVOICE_INSTRUCTION =
  "After making your advance payment, please send a screenshot (SS) of your payment receipt on WhatsApp for verification. Your booking will be confirmed after successful payment verification by Cricket Arena administration.";

export function formatCurrency(amount: number, symbol = "Rs."): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${symbol} ${Math.round(safe).toLocaleString("en-PK")}`;
}

export function formatHourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  const period = normalized >= 12 ? "PM" : "AM";
  const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${String(h12).padStart(2, "0")}:00 ${period}`;
}

export function formatTimeRange(startHour: number, durationHours: number): string {
  return `${formatHourLabel(startHour)} – ${formatHourLabel(startHour + durationHours)}`;
}

export function formatBookingDate(dateStr: string): string {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function getTodayDateISO(): string {
  // PKT (+05:00) friendly today date string YYYY-MM-DD
  const now = new Date();
  const offsetMs = now.getTime() + 5 * 60 * 60 * 1000;
  return new Date(offsetMs).toISOString().slice(0, 10);
}

export const STATUS_BADGE_CLASSES: Record<BookingStatus, string> = {
  "New Booking": "bg-[#303858]/70 text-white border-[#525E8A]",
  "Invoice Created": "bg-[#E0C040]/15 text-[#E8CF68] border-[#E0C040]/45",
  "Invoice Sent": "bg-[#E0C040]/25 text-[#E8CF68] border-[#E0C040]/60",
  "Advance Awaiting": "bg-[#E0C040]/20 text-[#E0C040] border-[#E0C040]/60",
  "Screenshot Received": "bg-[#303858] text-[#E8CF68] border-[#E0C040]/60",
  "Advance Received": "bg-[#005820]/60 text-[#A7F3C0] border-[#0C7A36]",
  Confirmed: "bg-[#005820] text-white border-[#E0C040]/70",
  Completed: "bg-[#085828]/80 text-[#E8CF68] border-[#0C7A36]",
  Cancelled: "bg-[#2A1818] text-[#F2A6A6] border-[#7A3535]",
};

export const INVOICE_STATUS_CLASSES: Record<InvoiceStatus, string> = {
  Draft: "bg-[#303858]/50 text-[#C6CEDF] border-[#4A5580]",
  Generated: "bg-[#E0C040]/15 text-[#E8CF68] border-[#E0C040]/45",
  "Ready to Share": "bg-[#E0C040]/25 text-[#E0C040] border-[#E0C040]/70",
  Shared: "bg-[#005820]/70 text-[#B8F5CA] border-[#0C7A36]",
  Sent: "bg-[#005820] text-white border-[#E0C040]/60",
};

export const INQUIRY_STATUS_CLASSES: Record<InquiryStatus, string> = {
  New: "bg-[#E0C040]/20 text-[#E8CF68] border-[#E0C040]/60",
  Reviewed: "bg-[#303858]/75 text-white border-[#525E8A]",
  Replied: "bg-[#005820]/65 text-[#A7F3C0] border-[#0C7A36]",
  Resolved: "bg-[#085828]/80 text-[#E8CF68] border-[#0C7A36]",
};

export interface CourtThemeBadge {
  label: string;
  badgeClass: string;
  dotClass: string;
  cardHoverClass: string;
}

export function getCourtThemeBadge(
  facility: { name?: string; slug?: string }
): CourtThemeBadge | null {
  const key = `${facility.name || ""} ${facility.slug || ""}`.toLowerCase();
  if (key.includes("orange") || key.includes("padel-1")) {
    return {
      label: "Orange Court",
      badgeClass:
        "bg-[#FFF3E6] text-[#D95B00] border border-[#FDBA74]/80 shadow-sm",
      dotClass: "bg-[#EA580C]",
      cardHoverClass: "hover:border-[#FB923C]/70",
    };
  }
  if (key.includes("blue") || key.includes("padel-2")) {
    return {
      label: "Blue Court",
      badgeClass:
        "bg-[#EFF6FF] text-[#1D4ED8] border border-[#93C5FD]/80 shadow-sm",
      dotClass: "bg-[#2563EB]",
      cardHoverClass: "hover:border-[#60A5FA]/70",
    };
  }
  return null;
}
