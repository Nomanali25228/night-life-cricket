import fs from "fs/promises";
import path from "path";
import { PDFDocument, rgb, StandardFonts, type PDFPage, type PDFFont } from "pdf-lib";
import {
  MANDATORY_INVOICE_INSTRUCTION,
  formatBookingDate,
  formatCurrency,
  formatTimeRange,
} from "@/lib/brand";
import type {
  AdminSettings,
  BookingWithDetails,
  InvoiceRecord,
  PaymentMethodConfig,
} from "@/types/domain";

// Exact RGB equivalents of the Night Life Sports Club logo palette
const C_OBSIDIAN = rgb(8 / 255, 24 / 255, 24 / 255); // #081818
const C_CARD_DARK = rgb(14 / 255, 32 / 255, 32 / 255); // #0E2020
const C_TURF_GREEN = rgb(0 / 255, 88 / 255, 32 / 255); // #005820
const C_TURF_SOFT = rgb(232 / 255, 245 / 255, 237 / 255);
const C_GOLD = rgb(224 / 255, 192 / 255, 64 / 255); // #E0C040
const C_GOLD_SOFT = rgb(253 / 255, 248 / 255, 227 / 255);
const C_NAVY = rgb(48 / 255, 56 / 255, 88 / 255); // #303858
const C_WHITE = rgb(1, 1, 1);
const C_TEXT = rgb(20 / 255, 30 / 255, 30 / 255);
const C_MUTED = rgb(100 / 255, 112 / 255, 112 / 255);
const C_BORDER = rgb(210 / 255, 220 / 255, 215 / 255);

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const words = text.replace(/\r?\n/g, " ").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawWrappedLines(
  page: PDFPage,
  lines: string[],
  x: number,
  startY: number,
  lineHeight: number,
  font: PDFFont,
  fontSize: number,
  color: ReturnType<typeof rgb>
): number {
  let y = startY;
  for (const line of lines) {
    page.drawText(line, { x, y, size: fontSize, font, color });
    y -= lineHeight;
  }
  return y;
}

export async function generateInvoicePdfBuffer(params: {
  booking: BookingWithDetails;
  invoice: InvoiceRecord;
  paymentMethods: PaymentMethodConfig[];
  settings: AdminSettings;
}): Promise<Buffer> {
  const { booking, invoice, paymentMethods, settings } = params;
  const currency = settings.currency_symbol || "Rs.";
  const isFinalReceipt = invoice.invoice_type === "final_receipt";

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4 Portrait
  const { width, height } = page.getSize();

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Header Banner (Obsidian Charcoal + Turf Green + Gold trim)
  const headerHeight = 112;
  page.drawRectangle({
    x: 0,
    y: height - headerHeight,
    width,
    height: headerHeight,
    color: C_OBSIDIAN,
  });
  page.drawRectangle({
    x: 0,
    y: height - headerHeight,
    width,
    height: 4,
    color: C_GOLD,
  });

  // Embed original Night Life Sports Club logo (untouched JPEG)
  try {
    const logoPath = path.join(
      process.cwd(),
      "public",
      "images",
      "night-life-logo.jpg"
    );
    const logoBytes = await fs.readFile(logoPath);
    const logoImage = await pdfDoc.embedJpg(logoBytes);
    const logoSize = 76;
    page.drawRectangle({
      x: 34,
      y: height - 94,
      width: logoSize + 4,
      height: logoSize + 4,
      color: C_WHITE,
      borderColor: C_GOLD,
      borderWidth: 1.5,
    });
    page.drawImage(logoImage, {
      x: 36,
      y: height - 92,
      width: logoSize,
      height: logoSize,
    });
  } catch {
    // Continue gracefully if logo file unavailable in isolated test
  }

  // Club Title & Contact Info
  const clubTitle = settings.club_name || "Night Life Sports Club";
  page.drawText(clubTitle.toUpperCase(), {
    x: 126,
    y: height - 42,
    size: 16,
    font: fontBold,
    color: C_WHITE,
  });
  page.drawText("CRICKET ARENA — OFFICIAL BOOKING & PAYMENT DOCUMENT", {
    x: 126,
    y: height - 58,
    size: 8.5,
    font: fontBold,
    color: C_GOLD,
  });

  const contactBits = [
    settings.address || "Night Life Sports Club Cricket Arena",
    settings.whatsapp_number ? `WhatsApp: ${settings.whatsapp_number}` : null,
    settings.contact_phone ? `Phone: ${settings.contact_phone}` : null,
    settings.contact_email ? `Email: ${settings.contact_email}` : null,
  ]
    .filter(Boolean)
    .join("  |  ");

  const contactLines = wrapText(contactBits, fontRegular, 8, 285);
  drawWrappedLines(
    page,
    contactLines.slice(0, 2),
    126,
    height - 74,
    11,
    fontRegular,
    8,
    rgb(205 / 255, 215 / 255, 212 / 255)
  );

  // Invoice Badge on Top Right
  page.drawRectangle({
    x: width - 178,
    y: height - 88,
    width: 146,
    height: 60,
    color: C_TURF_GREEN,
    borderColor: C_GOLD,
    borderWidth: 1.2,
  });
  page.drawText(
    isFinalReceipt ? "PAYMENT RECEIPT" : "BOOKING INVOICE",
    {
      x: width - 168,
      y: height - 44,
      size: 10,
      font: fontBold,
      color: C_GOLD,
    }
  );
  page.drawText(`No: ${invoice.invoice_number}`, {
    x: width - 168,
    y: height - 59,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });
  page.drawText(
    `Date: ${new Date(invoice.created_at).toISOString().slice(0, 10)} (v${invoice.version})`,
    {
      x: width - 168,
      y: height - 74,
      size: 7.5,
      font: fontRegular,
      color: C_WHITE,
    }
  );

  // Two-column Info Cards: Customer & Booking Info
  let cursorY = height - 134;
  const cardWidth = (width - 72 - 14) / 2;
  const cardHeight = 104;

  // Customer Card
  page.drawRectangle({
    x: 36,
    y: cursorY - cardHeight,
    width: cardWidth,
    height: cardHeight,
    color: C_OFF_WHITE_FILL,
    borderColor: C_BORDER,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: 36,
    y: cursorY - 22,
    width: cardWidth,
    height: 22,
    color: C_CARD_DARK,
  });
  page.drawText("CUSTOMER DETAILS", {
    x: 46,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: C_GOLD,
  });
  page.drawText(`Name: ${booking.customer.full_name}`, {
    x: 46,
    y: cursorY - 40,
    size: 9.5,
    font: fontBold,
    color: C_TEXT,
  });
  page.drawText(`WhatsApp: ${booking.customer.whatsapp_number}`, {
    x: 46,
    y: cursorY - 56,
    size: 9,
    font: fontRegular,
    color: C_TEXT,
  });
  page.drawText(`Email: ${booking.customer.email || "Not provided"}`, {
    x: 46,
    y: cursorY - 72,
    size: 8.5,
    font: fontRegular,
    color: C_MUTED,
  });
  page.drawText(`Booking Status: ${booking.status}`, {
    x: 46,
    y: cursorY - 88,
    size: 8.5,
    font: fontBold,
    color: C_TURF_GREEN,
  });

  // Booking Card
  const rightCardX = 36 + cardWidth + 14;
  page.drawRectangle({
    x: rightCardX,
    y: cursorY - cardHeight,
    width: cardWidth,
    height: cardHeight,
    color: C_OFF_WHITE_FILL,
    borderColor: C_BORDER,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: rightCardX,
    y: cursorY - 22,
    width: cardWidth,
    height: 22,
    color: C_CARD_DARK,
  });
  page.drawText("BOOKING SUMMARY", {
    x: rightCardX + 10,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: C_GOLD,
  });
  page.drawText(`Booking ID: ${booking.booking_code}`, {
    x: rightCardX + 10,
    y: cursorY - 40,
    size: 9.5,
    font: fontBold,
    color: C_TEXT,
  });
  page.drawText(`Facility: ${booking.facility_name_snapshot}`, {
    x: rightCardX + 10,
    y: cursorY - 56,
    size: 8.8,
    font: fontRegular,
    color: C_TEXT,
  });
  page.drawText(`Date: ${formatBookingDate(booking.booking_date)}`, {
    x: rightCardX + 10,
    y: cursorY - 72,
    size: 8.8,
    font: fontRegular,
    color: C_TEXT,
  });
  page.drawText(
    `Time: ${formatTimeRange(booking.start_hour, booking.duration_hours)} (${booking.duration_hours} hr)`,
    {
      x: rightCardX + 10,
      y: cursorY - 88,
      size: 8.5,
      font: fontBold,
      color: C_TEXT,
    }
  );

  // Line Item Table
  cursorY -= cardHeight + 18;
  page.drawRectangle({
    x: 36,
    y: cursorY - 24,
    width: width - 72,
    height: 24,
    color: C_TURF_GREEN,
  });
  page.drawText("FACILITY & SLOT BREAKDOWN", {
    x: 46,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });
  page.drawText("DURATION", {
    x: 315,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });
  page.drawText("HOURLY RATE", {
    x: 390,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });
  page.drawText("TOTAL", {
    x: 492,
    y: cursorY - 15,
    size: 8.5,
    font: fontBold,
    color: C_WHITE,
  });

  cursorY -= 24;
  page.drawRectangle({
    x: 36,
    y: cursorY - 34,
    width: width - 72,
    height: 34,
    color: C_WHITE,
    borderColor: C_BORDER,
    borderWidth: 1,
  });
  page.drawText(
    `${booking.facility_name_snapshot} (${formatTimeRange(booking.start_hour, booking.duration_hours)})`,
    {
      x: 46,
      y: cursorY - 21,
      size: 8.8,
      font: fontBold,
      color: C_TEXT,
    }
  );
  page.drawText(`${booking.duration_hours} Hour(s)`, {
    x: 315,
    y: cursorY - 21,
    size: 8.8,
    font: fontRegular,
    color: C_TEXT,
  });
  page.drawText(formatCurrency(booking.hourly_rate_snapshot, currency), {
    x: 390,
    y: cursorY - 21,
    size: 8.8,
    font: fontRegular,
    color: C_TEXT,
  });
  page.drawText(formatCurrency(invoice.total_amount, currency), {
    x: 485,
    y: cursorY - 21,
    size: 9.2,
    font: fontBold,
    color: C_TEXT,
  });

  // Prominent 3-Box Financial Summary
  cursorY -= 50;
  const boxW = (width - 72 - 20) / 3;
  const boxH = 56;

  if (isFinalReceipt) {
    const remainingBeforeArrival = Math.max(
      0,
      invoice.total_amount - invoice.advance_paid
    );

    const boxes = [
      {
        label: "TOTAL BOOKING AMOUNT",
        value: formatCurrency(invoice.total_amount, currency),
        bg: C_CARD_DARK,
        labelColor: C_GOLD,
        valColor: C_WHITE,
        border: C_CARD_DARK,
      },
      {
        label: "ADVANCE RECEIVED",
        value: formatCurrency(invoice.advance_paid, currency),
        bg: C_TURF_SOFT,
        labelColor: C_TURF_GREEN,
        valColor: C_TURF_GREEN,
        border: C_TURF_GREEN,
      },
      {
        label: "FINAL VENUE PAYMENT",
        value: formatCurrency(invoice.venue_paid, currency),
        bg: C_GOLD_SOFT,
        labelColor: C_NAVY,
        valColor: C_OBSIDIAN,
        border: C_GOLD,
      },
    ];

    boxes.forEach((b, idx) => {
      const bx = 36 + idx * (boxW + 10);
      page.drawRectangle({
        x: bx,
        y: cursorY - boxH,
        width: boxW,
        height: boxH,
        color: b.bg,
        borderColor: b.border,
        borderWidth: 1.5,
      });
      page.drawText(b.label, {
        x: bx + 10,
        y: cursorY - 19,
        size: 7.5,
        font: fontBold,
        color: b.labelColor,
      });
      page.drawText(b.value, {
        x: bx + 10,
        y: cursorY - 40,
        size: 13.5,
        font: fontBold,
        color: b.valColor,
      });
    });

    cursorY -= boxH + 12;
    page.drawRectangle({
      x: 36,
      y: cursorY - 46,
      width: width - 72,
      height: 46,
      color: invoice.remaining_amount <= 0 ? C_TURF_GREEN : C_NAVY,
      borderColor: C_GOLD,
      borderWidth: 1.5,
    });
    page.drawText(
      `Remaining Before Arrival: ${formatCurrency(remainingBeforeArrival, currency)}   |   Outstanding Balance: ${formatCurrency(invoice.remaining_amount, currency)}`,
      {
        x: 48,
        y: cursorY - 19,
        size: 9,
        font: fontBold,
        color: C_WHITE,
      }
    );
    page.drawText(
      `PAYMENT STATUS: ${invoice.remaining_amount <= 0 ? "FULLY PAID — THANK YOU FOR PLAYING!" : "BALANCE PENDING"}`,
      {
        x: 48,
        y: cursorY - 35,
        size: 9.5,
        font: fontBold,
        color: C_GOLD,
      }
    );
    cursorY -= 58;
  } else {
    const boxes = [
      {
        label: "TOTAL AMOUNT",
        value: formatCurrency(invoice.total_amount, currency),
        bg: C_CARD_DARK,
        labelColor: C_GOLD,
        valColor: C_WHITE,
        border: C_GOLD,
      },
      {
        label: "ADVANCE PAYMENT REQUIRED",
        value: formatCurrency(invoice.advance_required, currency),
        bg: C_TURF_GREEN,
        labelColor: C_GOLD,
        valColor: C_WHITE,
        border: C_GOLD,
      },
      {
        label: "REMAINING AMOUNT",
        value: formatCurrency(invoice.remaining_amount, currency),
        bg: C_GOLD_SOFT,
        labelColor: C_NAVY,
        valColor: C_OBSIDIAN,
        border: C_GOLD,
      },
    ];

    boxes.forEach((b, idx) => {
      const bx = 36 + idx * (boxW + 10);
      page.drawRectangle({
        x: bx,
        y: cursorY - boxH,
        width: boxW,
        height: boxH,
        color: b.bg,
        borderColor: b.border,
        borderWidth: 1.5,
      });
      page.drawText(b.label, {
        x: bx + 10,
        y: cursorY - 19,
        size: 7.4,
        font: fontBold,
        color: b.labelColor,
      });
      page.drawText(b.value, {
        x: bx + 10,
        y: cursorY - 41,
        size: 13.5,
        font: fontBold,
        color: b.valColor,
      });
    });

    cursorY -= boxH + 18;
  }

  // Payment History Section (if payments exist)
  if (booking.payments && booking.payments.length > 0) {
    page.drawText("RECORDED PAYMENT HISTORY", {
      x: 36,
      y: cursorY,
      size: 9,
      font: fontBold,
      color: C_TURF_GREEN,
    });
    cursorY -= 14;

    for (const p of booking.payments.slice(0, 4)) {
      const line = `• ${new Date(p.verified_at).toISOString().slice(0, 10)} | ${p.payment_stage.toUpperCase()} | ${p.payment_method} | ${formatCurrency(p.amount, currency)}${p.transaction_reference ? ` (Ref: ${p.transaction_reference})` : ""}`;
      page.drawText(line, {
        x: 42,
        y: cursorY,
        size: 8.3,
        font: fontRegular,
        color: C_TEXT,
      });
      cursorY -= 13;
    }
    cursorY -= 6;
  }

  // Enabled Bank & Mobile Wallet Payment Details (only enabled methods)
  const methodsToRender =
    invoice.payment_methods_snapshot?.length > 0
      ? invoice.payment_methods_snapshot.filter((m) => m.is_enabled)
      : paymentMethods.filter((m) => m.is_enabled);

  if (!isFinalReceipt) {
    page.drawRectangle({
      x: 36,
      y: cursorY - 22,
      width: width - 72,
      height: 22,
      color: C_OBSIDIAN,
    });
    page.drawText("ADVANCE PAYMENT ACCOUNT DETAILS", {
      x: 46,
      y: cursorY - 15,
      size: 8.5,
      font: fontBold,
      color: C_GOLD,
    });
    cursorY -= 32;

    if (methodsToRender.length === 0) {
      page.drawText(
        "No payment methods enabled yet. Contact Night Life Sports Club administration for account details.",
        {
          x: 44,
          y: cursorY,
          size: 8.5,
          font: fontRegular,
          color: C_MUTED,
        }
      );
      cursorY -= 22;
    } else {
      for (const m of methodsToRender.slice(0, 4)) {
        const parts: string[] = [];
        if (m.bank_name) parts.push(`Bank: ${m.bank_name}`);
        parts.push(`Title: ${m.account_title}`);
        if (m.account_number) parts.push(`Acc#: ${m.account_number}`);
        if (m.iban) parts.push(`IBAN: ${m.iban}`);
        if (m.mobile_number) parts.push(`Mobile: ${m.mobile_number}`);

        page.drawText(`${m.label} (${m.type.toUpperCase()})`, {
          x: 44,
          y: cursorY,
          size: 9,
          font: fontBold,
          color: C_TURF_GREEN,
        });
        cursorY -= 12;

        const detailLines = wrapText(parts.join("  |  "), fontRegular, 8.2, width - 96);
        cursorY = drawWrappedLines(
          page,
          detailLines,
          48,
          cursorY,
          11,
          fontRegular,
          8.2,
          C_TEXT
        );

        if (m.instructions) {
          const instrLines = wrapText(
            `Note: ${m.instructions}`,
            fontRegular,
            7.8,
            width - 96
          );
          cursorY = drawWrappedLines(
            page,
            instrLines,
            48,
            cursorY,
            10,
            fontRegular,
            7.8,
            C_MUTED
          );
        }
        cursorY -= 6;
      }
    }
  }

  // Mandatory Instruction Box (Anchored neatly above footer)
  const instructionLines = wrapText(
    MANDATORY_INVOICE_INSTRUCTION,
    fontBold,
    8.5,
    width - 96
  );
  const instrBoxHeight = Math.max(54, instructionLines.length * 12 + 24);
  const instrY = Math.max(80, Math.min(cursorY - 8, 165));

  page.drawRectangle({
    x: 36,
    y: instrY - instrBoxHeight,
    width: width - 72,
    height: instrBoxHeight,
    color: C_GOLD_SOFT,
    borderColor: C_GOLD,
    borderWidth: 1.5,
  });
  page.drawText("PAYMENT VERIFICATION INSTRUCTION:", {
    x: 46,
    y: instrY - 15,
    size: 8.5,
    font: fontBold,
    color: C_OBSIDIAN,
  });
  drawWrappedLines(
    page,
    instructionLines,
    46,
    instrY - 29,
    12,
    fontBold,
    8.3,
    C_TURF_GREEN
  );

  // Footer
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height: 36,
    color: C_OBSIDIAN,
  });
  page.drawText(
    `${clubTitle}  •  Generated for Booking ${booking.booking_code}  •  Remaining amount is payable at the venue.`,
    {
      x: 36,
      y: 14,
      size: 7.8,
      font: fontRegular,
      color: C_GOLD,
    }
  );

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

const C_OFF_WHITE_FILL = rgb(248 / 255, 250 / 255, 249 / 255);
