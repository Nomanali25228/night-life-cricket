import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createContactInquiry,
  getSettings,
  recordNotification,
} from "@/lib/db/repository";
import { sendEmailSafe } from "@/lib/email";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100),
  phone: z.string().trim().min(7, "Please enter your phone/WhatsApp").max(30),
  email: z.string().trim().email().optional().or(z.literal("")),
  message: z.string().trim().min(5, "Please enter a message").max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inquiry form" },
        { status: 400 }
      );
    }

    const inquiry = await createContactInquiry({
      fullName: parsed.data.name,
      phone: parsed.data.phone,
      email: parsed.data.email || null,
      message: parsed.data.message,
    });

    const settings = await getSettings();
    const adminEmail =
      process.env.ADMIN_NOTIFICATION_EMAIL ||
      settings.contact_email ||
      process.env.SMTP_USER ||
      process.env.GMAIL_USER;

    let emailStatus: "recorded" | "sent" | "failed" | "skipped" = "recorded";
    let emailError: string | null = null;

    if (adminEmail) {
      const mailRes = await sendEmailSafe({
        to: adminEmail,
        subject: `Website Inquiry (${inquiry.inquiry_code}) from ${inquiry.full_name}`,
        text: `Inquiry ID: ${inquiry.inquiry_code}\nName: ${inquiry.full_name}\nPhone / WhatsApp: ${inquiry.phone}\nEmail: ${inquiry.email || "N/A"}\n\nMessage:\n${inquiry.message}`,
      });
      emailStatus = mailRes.status;
      emailError = mailRes.error || null;
    }

    await recordNotification({
      booking_id: null,
      channel: "admin_alert",
      recipient: adminEmail || "admin",
      subject: `Contact Inquiry (${inquiry.inquiry_code}): ${inquiry.full_name}`,
      message: `${inquiry.full_name} (${inquiry.phone}): ${inquiry.message}`,
      status: emailStatus,
      error_message: emailError,
    });

    return NextResponse.json({
      ok: true,
      inquiryCode: inquiry.inquiry_code,
      inquiryId: inquiry.id,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send inquiry" },
      { status: 500 }
    );
  }
}
