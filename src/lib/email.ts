import fs from "fs/promises";
import path from "path";
import nodemailer from "nodemailer";
import {
  formatBookingDate,
  formatCurrency,
  formatHourLabel,
  formatTimeRange,
} from "@/lib/brand";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export interface EmailSendResult {
  status: "sent" | "skipped" | "failed";
  error?: string;
}

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || "").trim();
  const rawPass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || "";
  const pass = rawPass.replace(/\s+/g, "").trim();
  const host = (process.env.SMTP_HOST || (user ? "smtp.gmail.com" : "")).trim();
  const port = Number(
    process.env.SMTP_PORT || (host === "smtp.gmail.com" ? 465 : 587)
  );
  const from = (
    process.env.SMTP_FROM || (user ? `"Night Life Sports Club" <${user}>` : "")
  ).trim();

  return { host, port, user, pass, from };
}

export function isSmtpConfigured(): boolean {
  const cfg = getSmtpConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function getInlineLogoAttachment() {
  try {
    const logoPath = path.join(
      process.cwd(),
      "public",
      "images",
      "night-life-logo.jpg"
    );
    const content = await fs.readFile(logoPath);
    return {
      filename: "night-life-logo.jpg",
      content,
      cid: "nlsc-logo",
    };
  } catch {
    return null;
  }
}

function buildEmailShell(params: {
  badgeText: string;
  heading: string;
  bodyHtml: string;
  clubName: string;
  footerText: string;
  hasLogo: boolean;
}): string {
  const logoHtml = params.hasLogo
    ? `<img src="cid:nlsc-logo" alt="Night Life Sports Club" width="54" height="54" style="width:54px;height:54px;border-radius:50%;border:2px solid #e0c040;background:#ffffff;object-fit:cover;display:block;" />`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#061212;font-family:Arial,Helvetica,sans-serif;color:#ffffff;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#061212;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background-color:#0e2020;border:1px solid #e0c040;border-radius:18px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#081818;padding:22px 24px;border-bottom:3px solid #e0c040;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td width="68" valign="middle">${logoHtml}</td>
                  <td valign="middle" style="padding-left:6px;">
                    <div style="font-size:18px;font-weight:800;color:#ffffff;letter-spacing:0.6px;text-transform:uppercase;">${escapeHtml(
                      params.clubName
                    )}</div>
                    <div style="font-size:11px;font-weight:700;color:#e0c040;letter-spacing:1.6px;text-transform:uppercase;margin-top:3px;">${escapeHtml(
                      params.badgeText
                    )}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:26px 24px;">
              <h1 style="margin:0 0 14px 0;font-size:21px;line-height:1.3;color:#ffffff;font-weight:800;">${escapeHtml(
                params.heading
              )}</h1>
              ${params.bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#081818;padding:16px 24px;border-top:1px solid rgba(255,255,255,0.1);font-size:11px;line-height:1.6;color:#98a0a0;text-align:center;">
              ${escapeHtml(params.footerText)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildBrandedHtml(subject: string, text: string): string {
  const paragraphs = text
    .split(/\n{2,}/)
    .map(
      (block) =>
        `<p style="margin:0 0 12px 0;line-height:1.6;color:#e5ece9;font-size:14px;">${escapeHtml(
          block
        ).replace(/\n/g, "<br/>")}</p>`
    )
    .join("");

  return buildEmailShell({
    badgeText: "Official Notification",
    heading: subject,
    bodyHtml: paragraphs,
    clubName: "Night Life Sports Club",
    footerText: "Night Life Sports Club • Automated Email Notification",
    hasLogo: true,
  });
}

export function buildCustomerBookingEmail(params: {
  clubName: string;
  customerName: string;
  bookingCode: string;
  facilityName: string;
  sportType: string;
  bookingDate: string;
  startHour: number;
  durationHours: number;
  hourlyRate: number;
  totalAmount: number;
  currencySymbol: string;
  openingHour: number;
  closingHour: number;
  whatsappNumber?: string;
  notes?: string | null;
}) {
  const timeRange = formatTimeRange(params.startHour, params.durationHours);
  const formattedDate = formatBookingDate(params.bookingDate);
  const totalStr = formatCurrency(params.totalAmount, params.currencySymbol);
  const rateStr = formatCurrency(params.hourlyRate, params.currencySymbol);
  const isCricket = params.sportType.toLowerCase() === "cricket";

  const subject = `Slot Reserved: ${params.bookingCode} — ${params.facilityName} (${params.clubName})`;

  const text = [
    `Hello ${params.customerName}!`,
    ``,
    `Thank you for booking with ${params.clubName}. Your time slot has been reserved and locked in our system.`,
    ``,
    `Booking ID: ${params.bookingCode}`,
    `Facility: ${params.facilityName}`,
    `Date: ${formattedDate}`,
    `Time Slot: ${timeRange} (${params.durationHours} Hour(s))`,
    `Hourly Rate: ${rateStr} / hr`,
    `Total Quoted Amount: ${totalStr}`,
    isCricket ? `Complimentary Kit: 2 Bats, 2 Tapes & 2 Balls Free` : null,
    params.notes ? `Notes: ${params.notes}` : null,
    ``,
    `What Happens Next:`,
    `1. Our administration will send your official PDF invoice & advance payment details to your WhatsApp.`,
    `2. After sending your advance payment, share your payment receipt screenshot (SS) on WhatsApp for verification.`,
    `3. Your booking is confirmed upon verification, and the remaining balance is collected at the venue.`,
    ``,
    `Operating Hours: ${formatHourLabel(params.openingHour)} - ${formatHourLabel(params.closingHour)} Daily`,
    `Thank you for choosing ${params.clubName}!`,
  ]
    .filter(Boolean)
    .join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#d6e2de;">
      Hello <strong style="color:#ffffff;">${escapeHtml(params.customerName)}</strong>,<br/>
      Your slot request at <strong style="color:#e8cf68;">${escapeHtml(params.clubName)}</strong> has been received and locked exclusively for your team.
    </p>

    <!-- Booking ID Highlight -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:18px;background-color:#081818;border:1px solid #e0c040;border-radius:12px;">
      <tr>
        <td style="padding:14px 18px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#98a0a0;">Unique Booking ID</div>
          <div style="font-size:20px;font-weight:800;color:#e0c040;font-family:Consolas,monospace;margin-top:3px;">${escapeHtml(params.bookingCode)}</div>
        </td>
        <td align="right" style="padding:14px 18px;">
          <span style="display:inline-block;background-color:#005820;color:#ffffff;border:1px solid #e0c040;border-radius:999px;padding:6px 12px;font-size:11px;font-weight:700;text-transform:uppercase;">Slot Locked</span>
        </td>
      </tr>
    </table>

    <!-- Booking Details Table -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:18px;background-color:#081818;border:1px solid rgba(255,255,255,0.12);border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Facility</td>
        <td align="right" style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#ffffff;">${escapeHtml(params.facilityName)}</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Booking Date</td>
        <td align="right" style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#ffffff;">${escapeHtml(formattedDate)}</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Time Window</td>
        <td align="right" style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#e8cf68;">${escapeHtml(timeRange)} (${params.durationHours} hr)</td>
      </tr>
      <tr>
        <td style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Hourly Rate</td>
        <td align="right" style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#ffffff;">${escapeHtml(rateStr)} / hr</td>
      </tr>
      ${
        isCricket
          ? `<tr>
        <td style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Free Kit Included</td>
        <td align="right" style="padding:12px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;font-weight:700;color:#a7f3c0;">2 Bats, 2 Tapes &amp; 2 Balls Free</td>
      </tr>`
          : ""
      }
      <tr>
        <td style="padding:14px 16px;background-color:#005820;font-size:13px;font-weight:700;color:#ffffff;">Total Quoted Amount</td>
        <td align="right" style="padding:14px 16px;background-color:#005820;font-size:18px;font-weight:800;color:#e0c040;">${escapeHtml(totalStr)}</td>
      </tr>
    </table>

    <!-- Next Steps Box -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#142a2a;border-left:4px solid #e0c040;border-radius:10px;">
      <tr>
        <td style="padding:14px 16px;">
          <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:1px;color:#e0c040;margin-bottom:8px;">What Happens Next</div>
          <div style="font-size:13px;line-height:1.65;color:#e5ece9;">
            <strong>1. PDF Invoice on WhatsApp:</strong> Our admin will share your official PDF invoice &amp; advance payment details on WhatsApp.<br/>
            <strong>2. Advance Verification:</strong> Pay the advance and send a screenshot (SS) of your receipt on WhatsApp.<br/>
            <strong>3. Match Day:</strong> Arrive 10 minutes early — remaining balance is settled at the venue.
          </div>
        </td>
      </tr>
    </table>`;

  return {
    subject,
    text,
    html: buildEmailShell({
      badgeText: "Booking Reservation Confirmation",
      heading: "Your Slot Request Is Locked!",
      bodyHtml,
      clubName: params.clubName,
      footerText: `${params.clubName} • Operating Hours: ${formatHourLabel(
        params.openingHour
      )} – ${formatHourLabel(params.closingHour)} Daily${
        params.whatsappNumber ? ` • WhatsApp: ${params.whatsappNumber}` : ""
      }`,
      hasLogo: true,
    }),
  };
}

export function buildAdminBookingEmail(params: {
  clubName: string;
  bookingCode: string;
  customerName: string;
  customerWhatsapp: string;
  customerEmail?: string | null;
  facilityName: string;
  bookingDate: string;
  startHour: number;
  durationHours: number;
  hourlyRate: number;
  totalAmount: number;
  currencySymbol: string;
  notes?: string | null;
}) {
  const timeRange = formatTimeRange(params.startHour, params.durationHours);
  const formattedDate = formatBookingDate(params.bookingDate);
  const totalStr = formatCurrency(params.totalAmount, params.currencySymbol);
  const rateStr = formatCurrency(params.hourlyRate, params.currencySymbol);
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ).replace(/\/$/, "");
  const waNum = normalizeWhatsAppNumber(params.customerWhatsapp);
  const waLink = waNum ? `https://wa.me/${waNum}` : "";

  const subject = `NEW BOOKING ALERT: ${params.bookingCode} — ${params.facilityName} (${totalStr})`;

  const text = [
    `New booking received on ${params.clubName}!`,
    ``,
    `Booking ID: ${params.bookingCode}`,
    `Customer: ${params.customerName}`,
    `WhatsApp: ${params.customerWhatsapp}`,
    `Email: ${params.customerEmail || "Not provided"}`,
    `Facility: ${params.facilityName}`,
    `Date: ${formattedDate}`,
    `Time: ${timeRange} (${params.durationHours} Hour(s))`,
    `Hourly Rate: ${rateStr}`,
    `Total Amount: ${totalStr}`,
    params.notes ? `Notes: ${params.notes}` : null,
    ``,
    `Open Admin Dashboard to create & send the PDF invoice:`,
    `${siteUrl}/admin`,
  ]
    .filter(Boolean)
    .join("\n");

  const bodyHtml = `
    <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#d6e2de;">
      A customer has just reserved a new slot. Open the Admin Dashboard to generate their PDF invoice and send it on WhatsApp.
    </p>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:18px;background-color:#081818;border:1px solid #e0c040;border-radius:12px;">
      <tr>
        <td style="padding:14px 18px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#98a0a0;">New Booking ID</div>
          <div style="font-size:20px;font-weight:800;color:#e0c040;font-family:Consolas,monospace;margin-top:3px;">${escapeHtml(params.bookingCode)}</div>
        </td>
        <td align="right" style="padding:14px 18px;">
          <div style="font-size:11px;color:#98a0a0;">Total Amount</div>
          <div style="font-size:18px;font-weight:800;color:#a7f3c0;">${escapeHtml(totalStr)}</div>
        </td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;background-color:#081818;border:1px solid rgba(255,255,255,0.12);border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Customer Name</td>
        <td align="right" style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#ffffff;">${escapeHtml(params.customerName)}</td>
      </tr>
      <tr>
        <td style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">WhatsApp / Phone</td>
        <td align="right" style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#e8cf68;">${
          waLink
            ? `<a href="${waLink}" style="color:#e8cf68;text-decoration:none;">${escapeHtml(params.customerWhatsapp)}</a>`
            : escapeHtml(params.customerWhatsapp)
        }</td>
      </tr>
      <tr>
        <td style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Customer Email</td>
        <td align="right" style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;color:#ffffff;">${escapeHtml(params.customerEmail || "Not provided")}</td>
      </tr>
      <tr>
        <td style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Facility</td>
        <td align="right" style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#ffffff;">${escapeHtml(params.facilityName)}</td>
      </tr>
      <tr>
        <td style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:12px;color:#98a0a0;">Date &amp; Time</td>
        <td align="right" style="padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.08);font-size:13px;font-weight:700;color:#e8cf68;">${escapeHtml(formattedDate)} • ${escapeHtml(timeRange)} (${params.durationHours} hr)</td>
      </tr>
      <tr>
        <td style="padding:11px 16px;font-size:12px;color:#98a0a0;">Customer Notes</td>
        <td align="right" style="padding:11px 16px;font-size:12px;color:#d6e2de;">${escapeHtml(params.notes || "None")}</td>
      </tr>
    </table>

    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td align="center">
          <a href="${siteUrl}/admin" style="display:inline-block;background-color:#e0c040;color:#081818;font-size:14px;font-weight:800;text-decoration:none;padding:14px 28px;border-radius:12px;">Open Admin Dashboard &amp; Create Invoice →</a>
        </td>
      </tr>
    </table>`;

  return {
    subject,
    text,
    html: buildEmailShell({
      badgeText: "Admin New Booking Alert",
      heading: `New Booking: ${params.facilityName}`,
      bodyHtml,
      clubName: params.clubName,
      footerText: `${params.clubName} Admin Alert • Manage all bookings, PDF invoices & payments in your dashboard.`,
      hasLogo: true,
    }),
  };
}

export async function sendEmailSafe(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<EmailSendResult> {
  const cfg = getSmtpConfig();
  if (!params.to || !cfg.host || !cfg.user || !cfg.pass) {
    return {
      status: "skipped",
      error:
        "Gmail/SMTP credentials are not configured; notification recorded in admin panel.",
    };
  }

  try {
    const isGmail = cfg.host.toLowerCase() === "smtp.gmail.com";
    const transporter = nodemailer.createTransport(
      isGmail
        ? {
            service: "gmail",
            auth: {
              user: cfg.user,
              pass: cfg.pass,
            },
          }
        : {
            host: cfg.host,
            port: cfg.port,
            secure: cfg.port === 465,
            auth: {
              user: cfg.user,
              pass: cfg.pass,
            },
          }
    );

    const inlineLogo = await getInlineLogoAttachment();
    await transporter.sendMail({
      from: cfg.from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html || buildBrandedHtml(params.subject, params.text),
      attachments: inlineLogo ? [inlineLogo] : [],
    });

    return { status: "sent" };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Email dispatch failed",
    };
  }
}
