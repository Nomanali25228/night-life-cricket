import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/api-guard";
import { getSettings, recordNotification } from "@/lib/db/repository";
import { isSmtpConfigured, sendEmailSafe } from "@/lib/email";

const testSchema = z.object({
  to: z.string().trim().email().optional().or(z.literal("")),
});

export async function POST(req: NextRequest) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = testSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid recipient email address." },
        { status: 400 }
      );
    }

    if (!isSmtpConfigured()) {
      return NextResponse.json(
        {
          error:
            "Gmail SMTP is not configured yet. Add SMTP_USER (your Gmail) and SMTP_PASS (16-char Gmail App Password) in .env.local and restart the server.",
        },
        { status: 400 }
      );
    }

    const settings = await getSettings();
    const recipient =
      parsed.data.to ||
      process.env.ADMIN_NOTIFICATION_EMAIL ||
      settings.contact_email ||
      process.env.SMTP_USER ||
      process.env.GMAIL_USER ||
      admin.email;

    const result = await sendEmailSafe({
      to: recipient,
      subject: "Test Email — Night Life Sports Club Gmail Integration",
      text: `Hello,\n\nYour Gmail + Nodemailer integration for ${settings.club_name} is working properly!\n\nTested by: ${admin.email}`,
    });

    await recordNotification({
      booking_id: null,
      channel: "email",
      recipient,
      subject: "Gmail Test Email",
      message: `Test email dispatched to ${recipient}`,
      status: result.status,
      error_message: result.error || null,
    });

    if (result.status !== "sent") {
      return NextResponse.json(
        { error: result.error || "Failed to send test email." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      recipient,
      message: `Test email sent successfully to ${recipient}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Test email failed" },
      { status: 500 }
    );
  }
}
